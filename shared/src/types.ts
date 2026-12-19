export type Practice = 'nordic' | 'piste' | 'powder';
export const PRACTICES: Practice[] = ['nordic', 'piste', 'powder'];
export const PRACTICE_LABEL: Record<Practice, string> = {
  nordic: 'Nordique',
  piste: 'Alpin piste',
  powder: 'Alpin poudreuse',
};

export type Origin = 'grenoble' | 'praz';
export const ORIGIN_LABEL: Record<Origin, string> = {
  grenoble: 'Saint-Martin-d’Hères',
  praz: 'Praz-sur-Arly',
};

/** Tranche d'altitude sur laquelle la météo est évaluée. */
export type BandId = 'low' | 'high' | 'nordic';

export type Surface =
  | 'powder'
  | 'windPacked'
  | 'freshPacked'
  | 'packed'
  | 'spring'
  | 'hard'
  | 'wet'
  | 'rain';

export const SURFACE_LABEL: Record<Surface, string> = {
  powder: 'Poudreuse',
  windPacked: 'Fraîche ventée',
  freshPacked: 'Fine couche fraîche',
  packed: 'Froide tassée',
  spring: 'Transformée (regel puis dégel)',
  hard: 'Dure, regelée',
  wet: 'Humide, lourde',
  rain: 'Pluie',
};

export type Confidence = 'high' | 'medium' | 'low' | 'trend';
export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  high: 'Fiable',
  medium: 'Assez fiable',
  low: 'Incertain',
  trend: 'Tendance',
};

/** Une heure de météo à une altitude donnée (heure locale Europe/Paris). */
export interface HourlyInput {
  /** `YYYY-MM-DDTHH:00`, heure de Paris */
  time: string;
  tempC: number;
  precipMm: number;
  windKmh: number;
  gustKmh: number;
  cloudPct: number;
  sunshineS: number;
  snowDepthM: number | null;
  freezingLevelM: number | null;
}

/** Résumé d'une journée sur une tranche d'altitude. */
export interface BandDay {
  altM: number;
  surface: Surface;
  /** Neige fraîche sèche encore skiable en poudreuse (cm) */
  powderCm: number;
  windAffected: boolean;
  /** Cumul de neige de 8 h la veille à 8 h le jour même (cm) */
  snow24hCm: number;
  snow72hCm: number;
  /** Neige tombant pendant la journée de ski, 8 h–17 h (cm) */
  snowDayCm: number;
  rainDayMm: number;
  precipDayMm: number;
  tMinNightC: number;
  tMaxDayC: number;
  tMeanDayC: number;
  gustMaxKmh: number;
  windMeanKmh: number;
  /** Part d'ensoleillement entre 9 h et 16 h, de 0 à 1 */
  sunFrac: number;
  /** Hauteur de neige du modèle météo (maille large, peu fiable) */
  modelSnowDepthCm: number | null;
  freezingLevelM: number | null;
}

export interface PracticeScore {
  /** Note finale de 0 à 100 */
  score: number;
  snowScore: number;
  weatherScore: number;
  /** Facteur d'enneigement de base, de 0 à 1 */
  baseFactor: number;
  surface: Surface;
  reasons: string[];
  warnings: string[];
}

export interface DayForecast {
  date: string;
  leadDays: number;
  confidence: Confidence;
  bands: Partial<Record<BandId, BandDay>>;
  practices: Partial<Record<Practice, PracticeScore>>;
}

export interface StationForecast {
  stationId: string;
  days: DayForecast[];
}

export interface Forecast {
  generatedAt: string;
  /** Date du jour à Paris au moment du calcul */
  today: string;
  sources: Record<string, { fetchedAt: string }>;
  stations: StationForecast[];
}
