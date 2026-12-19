# Ski planner

Où skier, quel jour, et pour quelle pratique (nordique, alpin piste, alpin
poudreuse), au départ de Saint-Martin-d'Hères ou de Praz-sur-Arly.

## Principe

Schémas (éditables avec [Épure](https://www.npmjs.com/package/@theodo-group/epure),
`npx -y @theodo-group/epure docs/diagrams/<nom>.epr.d2`) :

- `docs/diagrams/architecture.epr.d2` : l'architecture technique ;
- `docs/diagrams/fonctionnel.epr.d2` : du relevé à la recommandation.

En bref :

- Un réveil horaire lance la Lambda `collect`, qui lit les sources arrivées à
  échéance, calcule les notes et publie `data/forecast.json` sur S3.
- La page ne charge que des fichiers statiques via CloudFront. Il n'y a ni
  API ni URL de fonction : rien de coûteux ne peut être déclenché depuis le
  navigateur.
- Chaque source a ses propres créneaux de lecture
  (`src/functions/collect/sources/registry.ts`) : Open-Meteo quatre fois par
  jour, le bulletin Skipass deux fois le matin, les relevés horaires réels
  de Météo-France (open data) une fois le matin.
- Pour les trois prochains jours, chaque journée est détaillée en trois
  créneaux (8 h–11 h, 11 h–14 h, 14 h–17 h), et le profil vertical des nuages
  de Météo-France dit si l'on skie dans la couche, au-dessus ou en dessous.
- Les jours déjà écoulés sont rejoués avec les relevés réels des postes
  météo proches (`weatherPosts` dans le catalogue), pas avec le modèle.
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
pnpm deploy                 # déploiement (stage prod, profil AWS ski-planner)
```

## Intégrer une station

Les stations sont intégrées une par une. Dans `shared/src/stations.ts`,
passer `enabled: true`, lancer `pnpm collect:local`, puis comparer la fiche
de la station à la réalité avant de passer à la suivante. Les réglages à
ajuster sont dans `SNOW_PARAMS` (neige) et `SCORING` (barèmes).

## Limites actuelles

- La météo est une moyenne de trois modèles (Météo-France, ICON, européen).
  Quand ils divergent, la journée est signalée comme incertaine.
- Le bulletin d'avalanche Météo-France n'est pas intégré : le risque vient du
  bulletin Skipass, valable pour aujourd'hui et demain seulement.
- Les réglages (`SNOW_PARAMS`, `WEATHER`, `SCORING`) sont calés sur une seule
  semaine à Chamrousse ; la « semaine de référence » des tests en garde la trace.
- Les temps de route depuis Praz-sur-Arly et les coordonnées des stations
  sont des estimations.
