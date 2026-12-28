# Ce qui est mis à jour, et quand

Rien n'est calculé à la demande : une fonction (`Collect`) se réveille chaque
heure, à la dixième minute, lit les sources dont le créneau est arrivé, refait
les calculs et publie des fichiers statiques. La page ne fait que les charger.

Toutes les heures sont en heure de Paris.

## Lecture des sources

Les créneaux sont déclarés dans `src/functions/collect/sources/registry.ts`
(`refreshAtHours`). Une source est lue à la première exécution qui suit son
créneau, soit dix minutes après l'heure indiquée.

| Source                            | Ce qu'elle apporte                                                                       | Lue à                 | Pourquoi ce rythme                                           |
| --------------------------------- | ---------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------ |
| Open-Meteo, stations              | Prévisions horaires de trois modèles, dix jours passés et seize à venir, par station     | 5 h, 11 h, 17 h, 21 h | Les modèles sont recalculés quelques fois par jour           |
| Open-Meteo, carte                 | Chutes de neige et ciel sur les 2 967 mailles de la carte, sept jours                    | 6 h, 17 h             | Vue d'ensemble ; lecture la plus coûteuse en quota           |
| Postes Météo-France (open data)   | Relevés horaires réels : température, précipitations, hauteur de neige, soleil           | 8 h                   | Fichiers régénérés une fois par jour, tôt le matin           |
| Skipass                           | Bulletin d'enneigement des stations, risque d'avalanche annoncé                          | 8 h, 11 h             | Publié une fois par jour dans la matinée                     |
| SkiRadar                          | Pistes et remontées ouvertes, damage, hauteurs ; fiche de la station (domaine, forfaits) | 9 h, 11 h             | Les bulletins tombent entre 8 h et 10 h                      |
| Bulletin d'avalanche Météo-France | Risque par massif et par altitude                                                        | 17 h                  | Rédigé une fois par jour, publié vers 16 h pour le lendemain |

Règles communes (`src/functions/collect/schedule.ts` et `run.ts`) :

- une source déjà lue avec succès depuis le début de son créneau n'est pas
  relue : la plupart des réveils horaires ne font rien et ne coûtent rien ;
- une lecture en échec est retentée au réveil suivant, une heure plus tard ;
  en attendant, la dernière lecture réussie reste utilisée ;
- une station ajoutée au catalogue fait relire toutes les sources qui
  dépendent des stations au réveil suivant, sans attendre leurs créneaux (la
  carte, qui n'en dépend pas, attend le sien) ;
- le bulletin d'avalanche lu à 17 h vaut pour le lendemain : celui de la
  veille est conservé et sert pour la journée en cours.

## Publication

Dès qu'au moins une source a été relue, tout est recalculé et republié :

| Fichier                           | Contenu                                                   | Republié                                                     |
| --------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------ |
| `data/forecast.json`              | Notes, conditions et créneaux de toutes les stations      | À chaque lecture réussie d'une source                        |
| `data/stations/<id>.json`         | Fiche détaillée : séries horaires, jours écoulés, relevés | En même temps que `forecast.json`                            |
| `data/map.json`                   | Couches de la carte                                       | À chaque lecture réussie, avec la dernière grille lue        |
| `data/seasons/<saison>/<id>.json` | Relevés jour par jour depuis le 1er octobre, par altitude | Après la lecture des postes (8 h), jours manquants seulement |
| `data/archive/`                   | Copie de chaque publication, gardée 14 jours              | À chaque publication                                         |

Soit, sur une journée sans incident, des publications vers 5 h 10, 6 h 10,
8 h 10, 9 h 10, 11 h 10, 17 h 10 et 21 h 10.

Ce que cela donne pour qui consulte le site :

- **Le matin avant de partir** : prévisions de 5 h, carte de 6 h, puis à
  partir de 8 h–9 h les relevés de la nuit et les bulletins du jour.
- **En fin d'après-midi pour le lendemain** : prévisions, carte et bulletin
  d'avalanche de 17 h.
- **Le soir** : dernières prévisions à 21 h.

## Revoir une prévision passée

Pour comprendre après coup pourquoi une sortie ne s'est pas passée comme prévu,
chaque publication est copiée à l'identique dans
`data/archive/<date>T<heure>-<minute>/` (heure de Paris), avec la même
arborescence que `data/` : `forecast.json`, `stations/<id>.json`, `map.json`.
`data/archive/index.json` liste les versions disponibles.

- **Sur grand écran** : « Prévisions passées », en pied de page, ouvre
  une frise en bas de l'écran : un curseur, un cran par version. Elle suit d'une
  page à l'autre, et la page en cours change pendant que le curseur bouge. Une
  version pèse environ 135 Ko compressée, plus 30 Ko avec la carte ; un seul
  chargement à la fois, les crans déjà dépassés sont sautés.
- **Sur téléphone** : le même lien ouvre une page de choix (`/archives`), un jour
  par ligne et une colonne par heure de publication, puis ramène à la page de
  départ.
- **Dans les deux cas**, le site lit les fichiers de la version et l'horloge
  s'arrête à l'heure de sa publication (`frontend/src/replay.ts`). Un bandeau
  d'une ligne le rappelle et ramène au présent ; fermer l'onglet aussi. Le
  planning est désactivé, pour ne pas mêler ses sorties à un moment passé.
- **En local** : `pnpm archives:demo` fabrique cinq jours de versions à partir des
  lectures de `pnpm collect:local`, pour essayer l'interface.
- **Pour comparer à la réalité** : ouvrir la fiche de la station dans la version
  passée, puis « Revenir au présent » : son onglet « Heure par heure » montre les
  mêmes jours rejoués avec les relevés des postes.
- **Durée** : 14 jours, puis S3 efface les fichiers (règle de cycle de vie dans
  `infra/index.ts`, `ARCHIVE_DAYS`). Environ 2,6 Mo par publication, soit
  250 à 300 Mo en tout.
- Les notes sont celles calculées ce jour-là, mais affichées avec l'interface
  actuelle. Les lectures brutes des sources (`raw/`, non public) permettent en
  plus de refaire un calcul.
- Un échec de l'archivage ne bloque pas la publication.

## Historique de saison

L'onglet « Saison » d'une station lit `data/seasons/<saison>/<id>.json` : une
valeur par jour et par altitude, du 1er octobre au 31 mai, d'après les seuls
relevés des postes (`shared/src/engine/season.ts`).

![Historique de saison](diagrams/saison.png)

- **Chaque matin** (`src/functions/collect/seasons.ts`), les relevés déjà lus à
  8 h suffisent : les jours manquants sont ajoutés, et les trois derniers repris
  parce que des relevés arrivent en retard. Les autres ne sont pas recalculés.
- **Les fichiers complets de Météo-France ne sont relus** que si une saison est
  absente, en retard de plus de onze jours, ou périmée (altitudes ou postes de
  la station, `SEASON.version`). Moins d'une minute pour toutes les stations.
- **Une saison terminée** n'est plus réécrite. La première est 2025-2026.
- **Neige tombée** : le pluviomètre, ou la hausse de la neige au sol les jours où
  il a précipité si elle est plus grande. Neige et pluie sont séparées selon la
  température humide à l'altitude choisie.
- **Neige au sol** : la mesure du poste le plus proche en altitude, sans
  correction. La page dit son altitude.
- **Mesure absente** : si aucun des postes d'une station ne relève la neige au
  sol, la pluie ou les rafales, un poste de repli plus lointain comble les jours
  vides (`seasonPosts` dans `shared/src/stations.ts`). La page dit sa distance.
  Les rafales d'un poste à plus de 800 m d'écart d'altitude sont ignorées. Sans
  repli valable, un message remplace le graphique. Ces postes ne servent ni aux
  prévisions, ni aux notes.
- **Frise** : des périodes d'au moins quatre jours (`frontend/src/seasonPeriods.ts`),
  chaudes ou froides selon la température moyenne. Un épisode marquant de pluie
  (10 mm) ou de neige (20 cm) passe devant ; en dessous, il se fond dans le chaud
  ou le froid.
- **Moments marquants** : choisis dans le navigateur (`SEASON_EVENTS`), les mêmes
  pour les trois pratiques. En changer les seuils ne demande aucune collecte.
- Un échec ne bloque pas la publication : le lendemain rattrape.

## Vérification des prévisions

Après la lecture des postes Météo-France (8 h), les trois derniers jours
écoulés sont comparés aux prévisions archivées à 5 h le jour même, la veille et
l'avant-veille (`src/functions/collect/verify.ts`). Rien n'est relu chez
Open-Meteo : tout vient du stockage. Un jour déjà vérifié n'est pas refait.

L'historique (400 jours) est dans `verification/history.json`, non public. Le
résumé des trente derniers jours est à la fin de ce qu'affiche
`pnpm collect:prod` (ou `pnpm collect:local`), sous `verification` :

- `calc` : `actuel` pour les prévisions lues avec le calcul en place, `avant`
  pour les plus anciennes ; la date de bascule est `currentSince`, dans
  `verification.ts`, à avancer quand un changement modifie les prévisions ;
- `leadDays` : 0 pour le jour même, 1 pour le lendemain, 2 pour le surlendemain ;
- `meanError` : l'erreur moyenne ; `bias` : la même avec son signe, positive
  quand on en annonce trop ;
- `count` : le nombre de comparaisons (jours × postes).

À savoir pour lire ces chiffres : un poste n'est pas au même endroit que la
station, surtout pour les rafales ; le soleil n'est mesuré que par quelques
postes, et Le Grand-Bornand n'y compte pas de novembre à janvier, car le relief
lui cache le soleil (les jours d'avant le 27 décembre 2026 le comptent
encore) ; la neige n'est jugée que les jours froids où il en était annoncé ou
mesuré au moins 3 cm. Mieux vaut suivre leur évolution que leur niveau.

## Dans le navigateur

- Les fichiers de `data/` sont servis avec cinq minutes de cache
  (`max-age=300`) : une publication est visible au plus tard cinq minutes
  après.
- Hors connexion, l'application installée montre les dernières données
  chargées.
- Chaque page dit de quand datent les prévisions. Un bandeau prévient quand
  l'appareil est hors connexion, ou quand la météo a plus de douze heures
  (`STALE_HOURS`, dans `frontend/src/freshness.ts`) : elle est lue à 5, 11, 17
  et 21 h, donc une lecture a manqué.
- L'heure de la dernière lecture de chaque source est dans « Comment lire les
  notes », « Notes et sources » en pied de page.
- Le code de la carte n'est pas téléchargé d'avance : hors connexion, elle ne
  s'affiche que si elle a déjà été ouverte une fois.

## Ce qui ne se met pas à jour tout seul

| Élément                                   | Mise à jour                                                                                                                                                                        |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Table des temps de route (`origins.json`) | À la main, `pnpm origins` puis déploiement ; à refaire si une station ou une ville est ajoutée, ou un parking déplacé. Les cols fermés l'hiver y sont exclus une fois pour toutes. |
| Masque de la carte (`mapMask.ts`)         | Écrit en dur ; à refaire si la grille change ou si une station est ajoutée loin des autres                                                                                         |
| Catalogue des stations (`stations.ts`)    | À la main, puis déploiement                                                                                                                                                        |
| Le site lui-même                          | `pnpm deploy`                                                                                                                                                                      |

## Alerte en cas d'échec

Un e-mail part quand aucune collecte n'a réussi depuis 2 h 30, soit deux réveils
d'affilée en échec, puis un autre quand elle repart (`infra/alert.ts`, stage
prod seulement). Une collecte est en échec dès qu'une seule source l'est, même
si le reste a été publié. Un échec isolé, rattrapé au réveil suivant, ne
prévient pas. L'alerte part aussi si la collecte ne se lance plus du tout.

Tant que la panne dure, il n'y a pas de nouvel e-mail, même si une autre source
tombe à son tour.

![Alerte en cas d'échec de la collecte](diagrams/alerte.png)

- **Trouver la cause** : `pnpm collect:prod` relance la collecte et affiche les
  sources en échec, avec leur message, sous `failed`.
- **Choisir ou changer l'adresse** :
  `pnpm sst secret set AlertEmail <adresse> --stage prod`, puis déployer
  (`pnpm run deploy`, ou relancer le workflow « Déploiement ») et suivre le lien
  de confirmation reçu par e-mail. L'adresse ne doit pas être écrite dans le
  dépôt, qui est public.

## Forcer une mise à jour

Pour ne pas attendre le prochain réveil ou le prochain créneau, la fonction
de production se lance à la main avec des consignes :

```bash
pnpm collect:prod                           # exécution normale, tout de suite
pnpm collect:prod --force skipass,skiradar  # relit ces sources
pnpm collect:prod --republish               # recalcule avec les dernières lectures, sans rien relire
pnpm collect:prod --force all               # relit tout : à éviter (quota)
```

Il faut des identifiants AWS (profil `ou-skier-sst`) : cela ne s'ouvre pas
au site, qui reste en lecture seule. L'appel attend la fin de l'exécution
(jusqu'à quinze minutes) et affiche son résumé : sources relues, ignorées, en
échec, et si les fichiers ont été republiés. Le site les montre au plus tard
cinq minutes après. Les mêmes options existent en local avec
`pnpm collect:local`.

Identifiants des sources : `open-meteo`, `open-meteo-map`, `meteo-france-obs`,
`skipass`, `skiradar`, `bera`. Une faute de frappe fait échouer l'appel sans
rien lancer.

### Quoi lancer selon le changement

| Changement déployé                                                 | Commande après le déploiement                           | Pourquoi                                                                                          |
| ------------------------------------------------------------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Station ajoutée ou retirée                                         | `pnpm collect:prod`                                     | Le catalogue a changé : les sources des stations sont relues d'office, la carte n'en a pas besoin |
| Calcul modifié : moteur, `SNOW_PARAMS`, `WEATHER`, `SCORING`       | `pnpm collect:prod --republish`                         | Les dernières lectures suffisent ; aucun appel aux sources                                        |
| Coordonnées, altitudes ou postes météo d'une station               | `pnpm collect:prod --force open-meteo,meteo-france-obs` | Ce qui est demandé aux sources change                                                             |
| Lecture d'une source modifiée (analyse d'une page, champs ajoutés) | `pnpm collect:prod --force <source>`                    | Seule cette source doit être relue                                                                |
| Modèles météo, variables ou période demandés à Open-Meteo          | `pnpm collect:prod --force open-meteo`                  | Environ 550 appels                                                                                |
| Grille ou masque de la carte                                       | `pnpm collect:prod --force open-meteo-map`              | Environ 2 950 appels : sinon la carte reste vide jusqu'à son créneau (6 h ou 17 h)                |
| Calcul de l'historique de saison (augmenter `SEASON.version`)      | `pnpm collect:prod --force meteo-france-obs`            | Les saisons périmées sont refaites depuis les fichiers de Météo-France                            |
| Interface seule (`frontend/`)                                      | rien                                                    | Le déploiement suffit                                                                             |

### Ajouter une station, de bout en bout

1. Ajouter la fiche dans `shared/src/stations.ts` et ses accès éventuels, avec
   un parking pour chacun (`parking`, arrivée des temps de route et du lien
   « Itinéraire ») ;
   lancer `pnpm collect:local` et comparer ce qui est calculé à la réalité
   avant de la passer à `enabled: true`.
2. `pnpm origins` pour les temps de route (reprend son cache : seuls les
   trajets vers la nouvelle station sont calculés), puis reporter ses temps
   depuis Grenoble dans `driveMin`.
3. Refaire le masque de la carte si la station est loin des autres.
4. `pnpm test:all`, puis `pnpm deploy`.
5. `pnpm collect:prod` : la station a ses prévisions, son bulletin et ses
   relevés tout de suite. Ajouter `--force open-meteo-map` si le masque a
   changé.

### Attention au quota

Une lecture forcée compte dans le quota Open-Meteo du jour, déjà consommé
aux quatre cinquièmes par les lectures prévues. Une lecture forcée de la
carte, plus une de trop dans la journée, peut le dépasser : les lectures
suivantes échouent alors jusqu'au lendemain, et le site garde les dernières
données publiées. D'où `--force` source par source plutôt que `all`, et
`--republish` dès qu'aucune donnée nouvelle n'est nécessaire.

## Quota Open-Meteo

L'offre gratuite accorde 10 000 appels par jour, 5 000 par heure et 600 par
minute, comptés par adresse d'origine. Consommation estimée en production :
environ 2 200 appels par jour pour les stations (quatre lectures) et 5 900
pour la carte (deux lectures), soit 8 100. La lecture de la carte est espacée
pour tenir la limite par minute : une collecte complète dure un peu plus de
six minutes, la fonction en a quinze.

Une collecte locale complète (`pnpm collect:local --force`) coûte environ
3 500 appels, sur le quota de la machine qui la lance.
