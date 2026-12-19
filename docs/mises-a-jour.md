# Ce qui est mis à jour, et quand

Rien n'est calculé à la demande : une fonction (`Collect`) se réveille chaque
heure, à la dixième minute, lit les sources dont le créneau est arrivé, refait
les calculs et publie des fichiers statiques. La page ne fait que les charger.

Toutes les heures sont en heure de Paris.

## Lecture des sources

Les créneaux sont déclarés dans `src/functions/collect/sources/registry.ts`
(`refreshAtHours`). Une source est lue à la première exécution qui suit son
créneau, soit dix minutes après l'heure indiquée.

| Source                            | Ce qu'elle apporte                                                                             | Lue à                 | Pourquoi ce rythme                                           |
| --------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------ |
| Open-Meteo, stations              | Prévisions horaires de trois modèles, dix jours passés et seize à venir, par station           | 5 h, 11 h, 17 h, 21 h | Les modèles sont recalculés quelques fois par jour           |
| Open-Meteo, carte                 | Chutes de neige et ciel sur les 2 967 mailles de la carte, sept jours                          | 6 h, 17 h             | Vue d'ensemble ; lecture la plus coûteuse en quota           |
| Postes Météo-France (open data)   | Relevés horaires réels : température, précipitations, hauteur de neige                         | 8 h                   | Fichiers régénérés une fois par jour, tôt le matin           |
| Skipass                           | Bulletin d'enneigement des stations, risque d'avalanche annoncé                                | 8 h, 11 h             | Publié une fois par jour dans la matinée                     |
| SkiRadar                          | Pistes et remontées ouvertes, damage, hauteurs ; fiche de la station (domaine, fond, forfaits) | 9 h, 11 h             | Les bulletins tombent entre 8 h et 10 h                      |
| Bulletin d'avalanche Météo-France | Risque par massif et par altitude                                                              | 17 h                  | Rédigé une fois par jour, publié vers 16 h pour le lendemain |

Règles communes (`src/functions/collect/schedule.ts` et `run.ts`) :

- une source déjà lue avec succès depuis le début de son créneau n'est pas
  relue : la plupart des réveils horaires ne font rien et ne coûtent rien ;
- une lecture en échec est retentée au réveil suivant, une heure plus tard ;
  en attendant, la dernière lecture réussie reste utilisée ;
- une station ajoutée au catalogue fait relire toutes les sources au réveil
  suivant, sans attendre leurs créneaux ;
- le bulletin d'avalanche lu à 17 h vaut pour le lendemain : celui de la
  veille est conservé et sert pour la journée en cours.

## Publication

Dès qu'au moins une source a été relue, tout est recalculé et republié :

| Fichier                   | Contenu                                                   | Republié                                              |
| ------------------------- | --------------------------------------------------------- | ----------------------------------------------------- |
| `data/forecast.json`      | Notes, conditions et créneaux de toutes les stations      | À chaque lecture réussie d'une source                 |
| `data/stations/<id>.json` | Fiche détaillée : séries horaires, jours écoulés, relevés | En même temps que `forecast.json`                     |
| `data/map.json`           | Couches de la carte                                       | À chaque lecture réussie, avec la dernière grille lue |

Soit, sur une journée sans incident, des publications vers 5 h 10, 6 h 10,
8 h 10, 9 h 10, 11 h 10, 17 h 10 et 21 h 10.

Ce que cela donne pour qui consulte le site :

- **Le matin avant de partir** : prévisions de 5 h, carte de 6 h, puis à
  partir de 8 h–9 h les relevés de la nuit et les bulletins du jour.
- **En fin d'après-midi pour le lendemain** : prévisions, carte et bulletin
  d'avalanche de 17 h.
- **Le soir** : dernières prévisions à 21 h.

## Dans le navigateur

- Les fichiers de `data/` sont servis avec cinq minutes de cache
  (`max-age=300`) : une publication est visible au plus tard cinq minutes
  après.
- Hors connexion, l'application installée montre les dernières données
  chargées.
- Le pied de page indique l'heure de la dernière lecture de chaque source.

## Ce qui ne se met pas à jour tout seul

| Élément                                   | Mise à jour                                                                                                                                                 |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Table des temps de route (`origins.json`) | À la main, `pnpm origins` puis déploiement ; à refaire si une station ou une ville est ajoutée. Les cols fermés l'hiver y sont exclus une fois pour toutes. |
| Masque de la carte (`mapMask.ts`)         | Écrit en dur ; à refaire si la grille change ou si une station est ajoutée loin des autres                                                                  |
| Catalogue des stations (`stations.ts`)    | À la main, puis déploiement                                                                                                                                 |
| Le site lui-même                          | `pnpm deploy`                                                                                                                                               |

## Quota Open-Meteo

L'offre gratuite accorde 10 000 appels par jour, 5 000 par heure et 600 par
minute, comptés par adresse d'origine. Consommation estimée en production :
environ 2 200 appels par jour pour les stations (quatre lectures) et 5 900
pour la carte (deux lectures), soit 8 100. La lecture de la carte est espacée
pour tenir la limite par minute : une collecte complète dure un peu plus de
six minutes, la fonction en a quinze.

Une collecte locale complète (`pnpm collect:local --force`) coûte environ
3 500 appels, sur le quota de la machine qui la lance.
