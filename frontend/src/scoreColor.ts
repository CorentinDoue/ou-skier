import { WORTH_IT_SCORE } from '@ou-skier/shared';

/** Paliers des notes, du meilleur au moins bon. */
export type ScoreBandId = 'top' | 'good' | 'fair' | 'poor' | 'no';

export interface ScoreBand {
  id: ScoreBandId;
  /** Première note du palier */
  from: number;
  /** Mot qui accompagne la couleur, pour ne jamais dépendre d'elle seule */
  label: string;
  background: string;
  color: string;
}

const DARK_TEXT = '#1f2937';
const LIGHT_TEXT = '#ffffff';

/**
 * Cinq paliers plutôt qu'un dégradé : un vert qui s'éclaircit en continu passe
 * par des teintes où ni le blanc ni le noir ne se lisent. Chaque palier a sa
 * couleur de texte, contrastée d'au moins 4,5:1 (vérifié par les tests).
 */
export const SCORE_BANDS: readonly ScoreBand[] = [
  {
    id: 'top',
    from: 80,
    label: 'Très bon',
    background: '#15803d',
    color: LIGHT_TEXT,
  },
  {
    id: 'good',
    from: 70,
    label: 'Bon',
    background: '#86efac',
    color: DARK_TEXT,
  },
  {
    id: 'fair',
    from: 55,
    label: 'Correct',
    background: '#facc15',
    color: DARK_TEXT,
  },
  {
    id: 'poor',
    from: WORTH_IT_SCORE,
    label: 'Médiocre',
    background: '#fb923c',
    color: DARK_TEXT,
  },
  {
    id: 'no',
    from: 0,
    label: 'Pas conseillé',
    background: '#cbd5e1',
    color: DARK_TEXT,
  },
];

/** Palier d'une note. */
export const scoreBand = (score: number): ScoreBand =>
  SCORE_BANDS.find((band) => score >= band.from) ??
  SCORE_BANDS[SCORE_BANDS.length - 1]!;

/** Fond et texte d'une pastille de note. */
export const scoreFill = (
  score: number,
): { background: string; color: string } => {
  const { background, color } = scoreBand(score);
  return { background, color };
};

/** Note lue à voix haute : « Note 85 sur 100, très bon ». */
export const scoreName = (score: number): string =>
  `Note ${score} sur 100, ${scoreBand(score).label.toLowerCase()}`;

/** Notes couvertes par un palier : « 80 à 100 », « moins de 40 ». */
export const scoreBandRange = (band: ScoreBand): string => {
  const index = SCORE_BANDS.indexOf(band);
  const above = SCORE_BANDS[index - 1];
  if (!above) return `${band.from} à 100`;
  if (index === SCORE_BANDS.length - 1) return `moins de ${above.from}`;
  return `${band.from} à ${above.from - 1}`;
};
