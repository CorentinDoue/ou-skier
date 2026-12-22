/**
 * La crête : le relief des notes à venir, au bas de la frise des moments.
 * Calcul pur, sans rien mesurer dans la page : les cases ont une largeur
 * connue. Unité : le pixel à la taille de texte normale (16 unités = 1 rem) ;
 * `y` va de haut en bas.
 */

/** Moment de la frise, vu par la crête. */
export interface CrestMoment {
  /** Largeur de sa case */
  width: number;
  score: number | undefined;
  past: boolean;
}

/** Tracés à remplir, dans l'ordre où ils se posent. */
export interface CrestPaths {
  /** Largeur de toutes les cases */
  width: number;
  snow: string;
  /** Relief des moments passés, s'il y en a */
  past: string | undefined;
  /** Versants à l'ombre */
  shade: string;
}

interface Point {
  x: number;
  y: number;
}

/** Hauteur du dessin. */
export const CREST_HEIGHT = 56;
/** Sommet le plus haut et le plus bas sous un moment noté. */
const TOP = 3;
const LOW = 19;
/** Fond de vallée : un moment sans note, et la limite des cols. */
const VALLEY = 22;
/** Un col passe à 5 sous le plus bas de ses deux voisins. */
const PASS = 5;
/** La neige de part et d'autre de la frise. */
const GROUND = 51;
/** Prolongement de chaque côté, coupé par la frise : couvre un très grand écran. */
const FAR = 3000;
/** Écart de notes minimal, pour ne pas faire une montagne de deux points. */
const MIN_SPREAD = 24;
/** Une période où rien ne dépasse 60 reste une plaine. */
const MIN_BEST = 60;

const round = (value: number): string => String(Math.round(value * 10) / 10);
const line = (points: Point[]): string =>
  points.map(({ x, y }) => `${round(x)} ${round(y)}`).join('L');

/** Tracés du relief : un sommet par moment, d'autant plus haut qu'il est bien noté. */
export const crestPaths = (moments: CrestMoment[]): CrestPaths | undefined => {
  const scores = moments.flatMap(({ score }) => score ?? []);
  const best = Math.max(MIN_BEST, ...scores);
  const floor = Math.min(best - MIN_SPREAD, ...scores);
  const summit = (score: number | undefined): number =>
    score === undefined
      ? VALLEY
      : LOW - ((score - floor) / (best - floor)) * (LOW - TOP);

  let width = 0;
  const peaks = moments.map((moment) => {
    width += moment.width;
    return {
      x: width - moment.width / 2,
      y: summit(moment.score),
      end: width,
      past: moment.past,
    };
  });
  const first = peaks[0];
  const last = peaks[peaks.length - 1];
  if (!first || !last) return undefined;

  // Une petite épaule de chaque côté, puis la neige plate.
  const points: Point[] = [
    { x: -FAR, y: GROUND },
    { x: -92, y: GROUND },
    { x: -58, y: GROUND - 15 },
    { x: -40, y: GROUND - 9 },
    { x: 0, y: first.y + 9 },
  ];
  let pastEnd = 0;
  peaks.forEach((peak, index) => {
    points.push(peak);
    if (peak.past) pastEnd = peak.end;
    // Le col est à la frontière des deux cases.
    const next = peaks[index + 1];
    if (next) {
      points.push({
        x: peak.end,
        y: Math.min(VALLEY, Math.max(peak.y, next.y) + PASS),
      });
    }
  });
  points.push(
    { x: width, y: Math.min(VALLEY, last.y + 10) },
    { x: width + 22, y: last.y + 8 },
    { x: width + 64, y: GROUND - 8 },
    { x: width + 84, y: GROUND - 13 },
    { x: width + 122, y: GROUND },
    { x: width + FAR, y: GROUND },
  );

  // Le soleil vient de la gauche : chaque pente qui descend vers la droite a
  // son ombre. Une pente qui monte donne un tracé vide : le nombre de points
  // ne dépend jamais des notes, donc le relief s'anime.
  const shade = points
    .slice(1)
    .map((to, index) => {
      const from = points[index]!;
      const w = to.x - from.x;
      const h = to.y - from.y;
      const slope =
        h < 1
          ? [from, from, from, from]
          : [
              from,
              to,
              { x: from.x + w * 0.42, y: to.y + 5 },
              { x: from.x + w * 0.2, y: from.y + h * 0.62 },
            ];
      return `M${line(slope)}Z`;
    })
    .join('');
  const close = `V${CREST_HEIGHT}H${-FAR}Z`;
  return {
    width,
    snow: `M${line(points)}${close}`,
    past:
      pastEnd > 0
        ? `M${line(points.filter(({ x }) => x <= pastEnd))}${close}`
        : undefined,
    shade,
  };
};
