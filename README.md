# Où skier

Où skier, quel jour, et pour quelle pratique (nordique, alpin piste, alpin
poudreuse), au départ de Saint-Martin-d'Hères ou de Praz-sur-Arly.

## Principe

### Architecture technique

![Architecture technique](docs/diagrams/architecture.png)

### Du relevé à la recommandation

![Du relevé à la recommandation](docs/diagrams/fonctionnel.png)

Les schémas sont éditables avec
[Épure](https://www.npmjs.com/package/@theodo-group/epure)
(`npx -y @theodo-group/epure docs/diagrams/<nom>.epr.d2`). Après une
modification, régénérer l'image :
`npx -y @theodo-group/epure export docs/diagrams/<nom>.epr.d2 -o docs/diagrams/<nom>.png`.

En bref :

- Un réveil horaire lance la Lambda `collect`, qui lit les sources arrivées à
  échéance, calcule les notes et publie sur S3 `data/forecast.json` (notes),
  `data/stations/<id>.json` (fiche détaillée : séries horaires, jours écoulés,
  relevés) et `data/map.json` (couches de la carte).
- La page ne charge que des fichiers statiques via CloudFront. Il n'y a ni
  API ni URL de fonction : rien de coûteux ne peut être déclenché depuis le
  navigateur.
- Chaque source a ses propres créneaux de lecture
  (`src/functions/collect/sources/registry.ts`) : Open-Meteo quatre fois par
  jour, les bulletins Skipass et SkiRadar deux fois le matin, les relevés
  horaires réels de Météo-France (open data) une fois le matin.
  Le détail — quelle source est lue à quelle heure, quels fichiers sont
  republiés, ce qui reste manuel — est dans
  [docs/mises-a-jour.md](docs/mises-a-jour.md).
- Le bulletin d'une station réunit SkiRadar (pistes et remontées ouvertes,
  damage, hauteurs — données réutilisées avec la mention « skiradar.fr ») et
  Skipass (risque d'avalanche, pistes de fond). Un domaine déclaré fermé
  plafonne les notes d'alpin. La même lecture SkiRadar donne la fiche de la
  station (km de pistes, fond, forfaits, plan des pistes, jours skiables),
  publiée avec son détail (`data/stations/<id>.json`).
- La hauteur de neige part du bulletin, puis suit les variations réellement
  mesurées par le poste le plus proche en altitude ; le modèle ne prend le
  relais qu'après la dernière mesure.
- Pour les trois prochains jours, chaque journée est détaillée en trois
  créneaux (8 h–11 h, 11 h–14 h, 14 h–17 h), et le profil vertical des nuages
  de Météo-France dit si l'on skie dans la couche, au-dessus ou en dessous.
- Les jours déjà écoulés sont rejoués avec les relevés réels des postes
  météo proches (`weatherPosts` dans le catalogue), pas avec le modèle.
- Le bulletin d'avalanche de Météo-France, rédigé chaque après-midi par un
  prévisionniste pour chaque massif, prime sur les modèles là où il se
  prononce (`bulletin.ts`) : limite pluie-neige (semaine écoulée et
  prévision), mer de nuages, risque d'avalanche par altitude, enneigement.
  Il demande une clé d'API gratuite (voir « Clé Météo-France »).
- La carte (`snowMap.ts`) a trois couches sur une grille d'environ 3 km :
  neige au sol (estimée d'après les hauteurs mesurées par les postes
  Météo-France et les bulletins, selon l'altitude), neige fraîche sur trois
  jours et ciel du jour (modèle Open-Meteo). Le fond de carte vient des tuiles
  OpenStreetMap, chargées directement par le navigateur.
- Quand le bulletin d'une station ne donne pas de hauteur de neige, elle est
  estimée de la même façon d'après les postes voisins.
- Le calcul est fait de fonctions pures dans `shared/src/engine` :
  1. `snowpack.ts` fait évoluer la surface de neige heure par heure par un
     bilan d'énergie simplifié (température humide, soleil absorbé,
     rayonnement vers le ciel clair, inertie du manteau froid) ;
  2. `weather.ts` note la météo heure par heure et retient le meilleur créneau ;
  3. `daily.ts` résume chaque journée par tranche d'altitude, avec une hauteur
     de neige calée sur le bulletin de la station ;
  4. `score.ts` note chaque pratique avec son propre barème (`SCORING`).
- Le classement (`shared/src/planning.ts`) est fait dans le navigateur : il
  dépend du point de départ. Il donne, par jour, la meilleure station de
  chaque pratique et la pratique la plus adaptée.

## Commandes

```bash
pnpm install
pnpm collect:local          # lit les sources échues, écrit frontend/public/data/forecast.json
pnpm collect:local --force  # relit tout
pnpm dev:front              # http://localhost:3000
pnpm test:all               # format, types, tests
pnpm deploy                 # déploiement (stage prod, eu-north-1, profil AWS ski-planner-sst)
```

SST ne sait pas lire une session `aws login`. Le profil `ski-planner-sst`
la lui relaie ; à déclarer dans `~/.aws/config` :

```ini
[profile ski-planner-sst]
credential_process = aws configure export-credentials --profile ski-planner --format process
region = eu-north-1
```

Quand la session expire : `aws login --profile ski-planner`.

## Intégrer une station

Les stations sont intégrées une par une. Dans `shared/src/stations.ts`,
passer `enabled: true`, lancer `pnpm collect:local`, puis comparer la fiche
de la station à la réalité avant de passer à la suivante. Les réglages à
ajuster sont dans `SNOW_PARAMS` (neige) et `SCORING` (barèmes).

## Limites actuelles

- La météo est une moyenne de trois modèles (Météo-France, ICON, européen).
  Quand ils divergent, la journée est signalée comme incertaine.
- Les pluviomètres des postes captent mal la neige : une chute en altitude
  peut manquer dans les jours rejoués alors que la hauteur mesurée monte.
- Les réglages (`SNOW_PARAMS`, `WEATHER`, `SCORING`) sont calés sur une seule
  semaine à Chamrousse ; la « semaine de référence » des tests en garde la trace.
- Les temps de route depuis Praz-sur-Arly et les coordonnées des stations
  sont des estimations.

## Clé Météo-France

Les bulletins d'avalanche passent par l'API publique de Météo-France, gratuite
mais à clé personnelle :

1. créer un compte sur <https://portail-api.meteofrance.fr>, s'abonner à l'API
   « Bulletin Risque Avalanche (BRA) » et générer une clé d'API ;
2. en local : copier `.env.example` en `.env`, y coller la clé, puis lancer
   `pnpm collect:local --force` ;
3. en production : `pnpm sst secret set MeteoFranceApiKey <clé> --stage prod`.

Sans clé, cette source est simplement ignorée et le reste fonctionne.
