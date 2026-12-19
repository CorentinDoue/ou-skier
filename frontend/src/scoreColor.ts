/**
 * Couleur d'une note, en dégradé continu : orange à 40, vert clair à 60, vert
 * à 75, vert sombre à 100. Une note de 76 se distingue ainsi d'un 100.
 * En dessous de 40 (rien de recommandé), un gris uniforme.
 */
const STOPS: [score: number, rgb: [number, number, number]][] = [
  [40, [245, 158, 11]], // orange (amber-500)
  [60, [101, 163, 13]], // vert clair (lime-600)
  [75, [22, 163, 74]], // vert (green-600)
  [100, [6, 78, 59]], // vert sombre (emerald-900)
];

const GREY = { background: '#cbd5e1', color: '#334155' };

const hex = (rgb: number[]): string =>
  `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

/** Fond et texte d'une pastille de note. */
export const scoreFill = (
  score: number,
): { background: string; color: string } => {
  const [first] = STOPS;
  if (!first || score < first[0]) return GREY;
  for (let i = 1; i < STOPS.length; i += 1) {
    const [fromScore, from] = STOPS[i - 1]!;
    const [toScore, to] = STOPS[i]!;
    if (score <= toScore) {
      const t = (score - fromScore) / (toScore - fromScore);
      return {
        background: hex(from.map((value, k) => value + t * (to[k]! - value))),
        color: '#ffffff',
      };
    }
  }
  return { background: hex(STOPS[STOPS.length - 1]![1]), color: '#ffffff' };
};
