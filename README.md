# Ski planner

Où skier, quel jour, et pour quelle pratique (nordique, alpin piste, alpin
poudreuse), au départ de Saint-Martin-d'Hères ou de Praz-sur-Arly.

## Principe

```
EventBridge (réveil horaire)
   └─► Lambda « collect » : lit les sources arrivées à échéance
          ├─► S3 raw/… et latest/…   lectures brutes (privé)
          └─► S3 data/forecast.json  notes par station, jour et pratique
                    └─► CloudFront ──► SPA (PWA mobile)
```

- La page ne charge que des fichiers statiques. Il n'y a ni API ni URL de
  fonction : rien de coûteux ne peut être déclenché depuis le navigateur.
- Chaque source a ses propres créneaux de lecture
  (`src/functions/collect/sources/registry.ts`). Le réveil est horaire, mais
  une source n'est relue qu'une fois par créneau.
- Le calcul est fait de fonctions pures dans `shared/src/engine` :
  1. `snowpack.ts` fait évoluer la surface de neige heure par heure (chutes,
     pluie, dégel, regel, tassement, vent) ;
  2. `daily.ts` résume chaque journée par tranche d'altitude ;
  3. `score.ts` note chaque pratique avec son propre barème (`SCORING`).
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

- Seule source : Open-Meteo. Les bulletins des stations (hauteurs, pistes
  ouvertes) et le bulletin d'avalanche ne sont pas encore intégrés.
- L'enneigement de base vient de la hauteur de neige du modèle météo, peu
  fiable ; il sera remplacé par les bulletins des stations.
- Les temps de route depuis Praz-sur-Arly et les coordonnées des stations
  sont des estimations.
