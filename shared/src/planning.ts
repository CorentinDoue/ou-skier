import { STATIONS_BY_ID, type Station } from './stations';
import { addDays } from './time';
import {
  PRACTICES,
  type DayForecast,
  type Forecast,
  type Origin,
  type Practice,
  type PracticeScore,
} from './types';

/** Nombre de jours proposés au choix, aujourd'hui compris. */
export const PLANNING_DAYS = 10;

/** Jours proposés au choix : aujourd'hui, demain, puis chaque jour suivant. */
export const planningDates = (today: string): string[] =>
  Array.from({ length: PLANNING_DAYS }, (_, index) => addDays(today, index));

/** Points retirés à la note par minute de route au-delà de la franchise. */
export const DRIVE_PENALTY = { freeMin: 30, pointsPerMin: 0.08 };

/** Note corrigée du temps de route : sert au classement, pas à l'affichage. */
export const rankingScore = (score: number, driveMin: number): number =>
  score -
  Math.max(0, driveMin - DRIVE_PENALTY.freeMin) * DRIVE_PENALTY.pointsPerMin;

export interface RankedStation {
  station: Station;
  practice: Practice;
  day: DayForecast;
  result: PracticeScore;
  driveMin: number;
  rankingScore: number;
}

/** Classe les stations pour un jour et une pratique, depuis un point de départ. */
export const rankStations = (
  forecast: Forecast,
  date: string,
  practice: Practice,
  origin: Origin,
): RankedStation[] =>
  forecast.stations
    .flatMap((stationForecast): RankedStation[] => {
      const station = STATIONS_BY_ID[stationForecast.stationId];
      const day = stationForecast.days.find((item) => item.date === date);
      const result = day?.practices[practice];
      if (!station || !day || !result) return [];
      const driveMin = station.driveMin[origin];
      return [
        {
          station,
          practice,
          day,
          result,
          driveMin,
          rankingScore: rankingScore(result.score, driveMin),
        },
      ];
    })
    .sort((a, b) => b.rankingScore - a.rankingScore);

/**
 * Gain de note exigé pour proposer une station plus lointaine : à note à peu
 * près égale la plus proche l'emporte, et chaque minute de route en plus doit
 * être payée en qualité.
 */
export const WORTH_THE_DRIVE = { minGain: 5, gainPerMin: 0.1 };

/**
 * Choisit parmi des candidats en partant du plus proche : on ne s'éloigne que
 * si la note gagnée justifie la route supplémentaire.
 */
export const pickBest = (
  candidates: RankedStation[],
): RankedStation | undefined => {
  const byDistance = [...candidates].sort(
    (a, b) => a.driveMin - b.driveMin || b.result.score - a.result.score,
  );
  let best = byDistance[0];
  for (const candidate of byDistance.slice(1)) {
    if (!best) break;
    const needed =
      WORTH_THE_DRIVE.minGain +
      WORTH_THE_DRIVE.gainPerMin * (candidate.driveMin - best.driveMin);
    if (candidate.result.score - best.result.score >= needed) best = candidate;
  }
  return best;
};

export interface DayPlan {
  date: string;
  /** Station recommandée par pratique */
  byPractice: Partial<Record<Practice, RankedStation>>;
  /** Pratique la plus adaptée ce jour-là, et où */
  best?: RankedStation;
  /**
   * Meilleure option plus proche que la recommandation, quand celle-ci fait
   * faire de la route : sert à dire ce que la route fait gagner.
   */
  closer?: RankedStation;
}

/** Note en dessous de laquelle aucune pratique n'est recommandée. */
export const WORTH_IT_SCORE = 40;

/**
 * Recommandation d'un jour. `only` restreint à une pratique ; sinon les trois
 * sont comparées entre elles.
 */
export const planDay = (
  forecast: Forecast,
  date: string,
  origin: Origin,
  only?: Practice,
): DayPlan => {
  const byPractice: Partial<Record<Practice, RankedStation>> = {};
  const candidates: RankedStation[] = [];
  for (const practice of only ? [only] : PRACTICES) {
    const ranked = rankStations(forecast, date, practice, origin);
    candidates.push(...ranked);
    const top = pickBest(ranked);
    if (top) byPractice[practice] = top;
  }
  const best = pickBest(candidates);
  const [closer] = candidates
    .filter((item) => best !== undefined && item.driveMin < best.driveMin)
    .sort((a, b) => b.result.score - a.result.score);
  return { date, byPractice, best, closer };
};
