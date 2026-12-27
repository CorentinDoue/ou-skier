import {
  SURFACE_LABEL,
  skyOf,
  type BandDay,
  type Confidence,
  type DayForecast,
  type ModelDisagreement,
  type Practice,
  type PracticeScore,
  type SkyKind,
} from '@ou-skier/shared';
import { formatDay } from './format';
import {
  formatWindow,
  hoursOf,
  momentSearch,
  type Moment,
  type MomentSearch,
} from './moment';

/** Mot pour le ciel dans l'explication d'une note. */
export const WEATHER_WORD: Record<SkyKind, string> = {
  sun: 'soleil',
  partly: 'éclaircies',
  cloud: 'nuageux',
  snow: 'chutes de neige',
  rain: 'pluie',
  fog: 'jour blanc, dans les nuages',
  above: 'soleil au-dessus des nuages',
};

/**
 * Ce qui fait baisser la note, en plus d'une neige ou d'une météo médiocre :
 * chaque discipline a ses propres règles dans le moteur (`scorePractice`).
 */
export const LOWERS_SCORE: Record<Practice, string> = {
  nordic:
    'Elle baisse si le manteau est mince, si la neige tombe en journée et recouvre le damage, ou si les pistes de fond sont fermées.',
  piste:
    'Elle baisse si le manteau est mince, si le domaine est fermé, même en partie, ou si les rafales risquent d’arrêter les remontées.',
  powder:
    'Elle baisse si le manteau est mince, si le vent a travaillé la neige, si le domaine est fermé ou menacé de l’être par les rafales, ou si le risque d’avalanche est fort (4 sur 5 et plus).',
};

/** Tout ce qu'il faut pour répondre à « Pourquoi cette note ? ». */
export interface WhyDetails {
  station: { id: string; name: string };
  practice: Practice;
  /** « Samedi 26 décembre », suivi du créneau s'il y en a un */
  moment: string;
  /** Le même moment, pour les liens vers la station */
  search: MomentSearch;
  confidence: Confidence;
  result: PracticeScore;
  /** État de la neige et ciel dominant, en quelques mots */
  snow: string;
  weather: string;
  avalancheRisk?: number;
  /** Sur quoi les modèles météo divergent, quand ils divergent */
  disagreements?: ModelDisagreement[];
}

/** Tranche d'altitude qui représente une pratique : le fond, sinon le haut. */
export const bandFor = (
  day: Pick<DayForecast, 'bands'>,
  practice?: Practice,
): BandDay | undefined =>
  practice === 'nordic'
    ? day.bands.nordic
    : (day.bands.high ?? day.bands.low ?? day.bands.nordic);

/**
 * Raisons à montrer à côté des conditions chiffrées, sans ce qu'elles disent
 * déjà : la neige fraîche et la température. Le moteur publie des phrases, pas
 * des codes : reconnues à leur texte (un test les compare à ce qu'il écrit).
 */
export const reasonsBeside = (reasons: string[]): string[] =>
  reasons.filter(
    (reason) =>
      !/ cm de fraîche à /.test(reason) && !/^[+−]?\d+\s°C$/.test(reason),
  );

/** Explication de la note d'une station, pour un jour ou un de ses créneaux. */
export const whyOf = (
  station: { id: string; name: string },
  practice: Practice,
  day: Pick<DayForecast, 'date' | 'confidence' | 'bands' | 'practices'>,
  { slot, window }: Pick<Moment, 'slot' | 'window'> = {},
): WhyDetails | undefined => {
  const result = day.practices[practice];
  if (!result) return undefined;
  const band = bandFor(day, practice);
  const hours = hoursOf(window);
  return {
    station: { id: station.id, name: station.name },
    practice,
    moment: `${formatDay(day.date)}${window ? ` · ${formatWindow(window)}` : ''}`,
    search: momentSearch({ date: day.date, slot }),
    confidence: day.confidence,
    result,
    snow: SURFACE_LABEL[result.surface].toLowerCase(),
    weather: band ? WEATHER_WORD[skyOf(band, hours)] : 'non connue',
    ...(band?.avalancheRisk === undefined
      ? {}
      : { avalancheRisk: band.avalancheRisk }),
    ...(band?.disagreements ? { disagreements: band.disagreements } : {}),
  };
};
