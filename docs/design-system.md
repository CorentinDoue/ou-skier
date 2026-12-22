# Design system : la crête

Une page se lit de haut en bas comme un paysage : le ciel d'altitude porte ce
que l'on choisit, la neige au soleil ce que l'on obtient, la neige à l'ombre ce
qui précise. Entre le ciel et la neige, le relief des notes à venir : la crête.

Tout le thème est dans `frontend/src/index.css` : les valeurs y sont, chacune
avec son rôle. Ce document dit comment s'en servir.

## Les rôles

| Matière         | Rôle                                   | Jeton ou classe                           |
| --------------- | -------------------------------------- | ----------------------------------------- |
| Ciel            | Choisir : lieu, discipline, moment     | `masthead`, `masthead-well` pour un creux |
| Neige au soleil | Répondre : cartes, fenêtres            | `card bg-base-100 shadow-card`            |
| Neige à l'ombre | Préciser : fond de page, encarts       | `bg-base-200`, `tile`                     |
| Ombre creusée   | Séparer : filets, pistes des jauges    | `base-300`                                |
| Bleu            | Ce qui se touche, et ce qui est choisi | `primary`                                 |
| Bleu de neige   | Neige fraîche                          | `secondary`                               |
| Orange foncé    | Triangle d'avertissement               | `caution`                                 |
| Graphiques      | Grille, zéro, dates                    | `chart-grid`, `chart-zero`, `chart-text`  |

Pièces : `note` et ses tailles (`note-xs` à `note-xl`, contour choisi par
`data-palier`), `tag`, `card-heading`, `tile-value`, `measures`, `gauge` (dix
crans, un cran = 10 %), `day-band`.

Un contraste posé sur le ciel se juge sur `masthead-low`, son point le plus
clair. `index.css` donne aux pictogrammes de la météo (`--sun`, `--cloud`…) un
jeu de couleurs sur la neige et un autre sur le ciel.

Les couleurs du risque d'avalanche et des pistes sont officielles, les paliers
des notes viennent de `scoreColor.ts` : le thème n'y touche pas.

## À faire

- Un réglage dans le ciel, une réponse sur une carte, une précision dans un
  encart.
- Un seul `btn-primary` par carte.
- Le rond veut dire « note » : ne rien arrondir d'autre en pastille.
- La largeur étroite (`font-stretch-*`) pour les titres et les chiffres, jamais
  pour une phrase.
- Une couleur nouvelle devient un jeton nommé par son rôle, au contraste
  mesuré : 4,5 pour un texte, 3 pour un contour.
- `lineSafe` (`format.ts`) sur un nom de station en grand ou une suite de
  mesures : la ligne ne coupe ni avant « / », ni entre un nombre et son unité.

## À ne pas faire

- Du texte `base-content` sur le ciel, ou du texte blanc sur la crête.
- Une deuxième crête, une montagne décorative, un dégradé sur la neige.
- De l'orange plein hors avalanche et notes ; du bleu sur un texte qui ne se
  touche pas.
- Une bordure et une ombre sur la même carte ; une carte dans une carte.
- Un texte sous 12 px (11 px dans un graphique), une cible de doigt sous 44 px
  pour une action principale, un `z-index` arbitraire, un `#hex` dans un
  composant.

## La crête

`crest.ts` calcule le tracé, sans rien mesurer dans la page ; `MomentStrip.tsx`
le pose derrière les cases. C'est un décor : chaque note reste écrite dessus.

- Un sommet par moment, d'autant plus haut que sa note est bonne. Un moment sans
  note est une vallée ; une période où rien ne dépasse 60 reste une plaine.
- `SLOT_WIDTH` et `DAY_WIDTH` doivent rester égaux aux largeurs de
  `moment-slot` et `moment-day`, et `--page` à `Width` (`Page.tsx`) : sinon les
  sommets ne tombent plus au milieu des cases.
- Le nombre de points ne dépend pas des notes : le relief glisse d'une
  discipline à l'autre. Sans mouvement ou en contraste élevé, il change d'un
  coup ou s'efface.
- Une page sans frise, ou une frise sans notes, se ferme par un relief calme :
  `masthead-horizon`.

## La police

Radio Canada, variable (graisse 300 à 700, largeur 75 à 100 %), licence OFL
(`frontend/src/polices/OFL.txt`). Le fichier est servi par le site, réduit aux
signes du français : 40 ko. Un signe absent s'affiche avec la police de repli ;
pour en ajouter un, refaire le sous-ensemble depuis le fichier variable complet
de Google Fonts, avec [fonttools](https://fonttools.readthedocs.io) et brotli :

```bash
pyftsubset RadioCanada.ttf \
  --unicodes=U+0020-007E,U+00A0-00FF,U+0152,U+0153,U+0178,U+2009,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+202F,U+2032,U+2039,U+203A,U+20AC,U+2190,U+2192,U+2212,U+2248,U+2264,U+2265 \
  --layout-features=kern,liga,ccmp,locl,mark,tnum,pnum,frac,ordn,sups \
  --no-hinting --desubroutinize --flavor=woff2 \
  --output-file=frontend/src/polices/radio-canada-fr.woff2
```

Les espaces fines manquent dans la police : leur donner le dessin des espaces
ordinaires, sinon le navigateur les prend ailleurs.

```python
from fontTools.ttLib import TTFont

chemin = 'frontend/src/polices/radio-canada-fr.woff2'
police = TTFont(chemin)
for table in police['cmap'].tables:
    if table.isUnicode():
        table.cmap[0x202F] = table.cmap[0xA0]
        table.cmap[0x2009] = table.cmap[0x20]
police.save(chemin)
```

`Radio Canada Repli` (`index.css`) est Arial, ajusté à la même largeur et à la
même hauteur de ligne. `size-adjust` est le rapport des largeurs d'un même texte
dans les deux polices ; `ascent-override` et `descent-override` sont ceux de
Radio Canada (94,5 % et 25,5 %) divisés par ce rapport. À remesurer si la
police change.
