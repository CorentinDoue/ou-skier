/**
 * Couleur d'une note, en dégradé continu : vert à 100, de plus en plus clair
 * vers 70, jaune à 60, orange à 50, puis vers le gris en dessous. Le texte
 * passe en sombre sur les fonds clairs pour rester lisible.
 */
const STOPS: [score: number, rgb: [number, number, number]][] = [
  [30, [203, 213, 225]], // gris (slate-300)
  [50, [249, 115, 22]], // orange (orange-500)
  [60, [250, 204, 21]], // jaune (yellow-400)
  [70, [163, 230, 53]], // vert très clair (lime-400)
  [80, [34, 197, 94]], // vert clair (green-500)
  [100, [5, 150, 105]], // vert (emerald-600)
];

const DARK_TEXT = '#1f2937';
const LIGHT_TEXT = '#ffffff';

/** Luminosité perçue, de 0 à 255. */
const lightness = ([r, g, b]: number[]): number =>
  0.299 * (r ?? 0) + 0.587 * (g ?? 0) + 0.114 * (b ?? 0);

const hex = (rgb: number[]): string =>
  `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

const fill = (rgb: number[]): { background: string; color: string } => ({
  background: hex(rgb),
  color: lightness(rgb) > 150 ? DARK_TEXT : LIGHT_TEXT,
});

/** Fond et texte d'une pastille de note. */
export const scoreFill = (
  score: number,
): { background: string; color: string } => {
  const first = STOPS[0]!;
  if (score <= first[0]) return fill(first[1]);
  for (let i = 1; i < STOPS.length; i += 1) {
    const [fromScore, from] = STOPS[i - 1]!;
    const [toScore, to] = STOPS[i]!;
    if (score <= toScore) {
      const t = (score - fromScore) / (toScore - fromScore);
      return fill(from.map((value, k) => value + t * (to[k]! - value)));
    }
  }
  return fill(STOPS[STOPS.length - 1]![1]);
};
