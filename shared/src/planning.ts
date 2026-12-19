import { STATIONS_BY_ID, type Station } from './stations';
import { addDays, weekday } from './time';
import {
  PRACTICES,
  type DayForecast,
  type Forecast,
  type Origin,
  type Practice,
  type PracticeScore,
} from './types';

export type HorizonId =
  'today' | 'tomorrow' | 'week' | 'nextWeekend' | 'weekendAfter';

export const HORIZON_LABEL: Record<HorizonId, string> = {
  today: 'Aujourd’hui',
  tomorrow: 'Demain',
  week: '7 jours',
  nextWeekend: 'Week-end prochain',
  weekendAfter: 'Week-end d’après',
};

export const HORIZONS: HorizonId[] = [
  'today',
  'tomorrow',
  'week',
  'nextWeekend',
  'weekendAfter',
];

/**
 * Dates couvertes par chaque horizon. Le « week-end prochain » est le
 * premier samedi-dimanche qui n'a pas encore commencé : un samedi ou un
 * dimanche, il désigne donc celui de la semaine suivante (le week-end en
 * cours est couvert par « aujourd'hui » et « demain »).
 */
export const horizonDates = (today: string): Record<HorizonId, string[]> => {
  const daysToSaturday = (6 - weekday(today) + 7) % 7 || 7;
  const saturday = addDays(today, daysToSaturday);
  return {
    today: [today],
    tomorrow: [addDays(today, 1)],
    week: Array.from({ length: 7 }, (_, index) => addDays(today, index)),
    nextWeekend: [saturday, addDays(saturday, 1)],
    weekendAfter: [addDays(saturday, 7), addDays(saturday, 8)],
  };
};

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

export interface DayPlan {
  date: string;
  /** Meilleure station par pratique */
  byPractice: Partial<Record<Practice, RankedStation>>;
  /** Pratique la plus adaptée ce jour-là, et où */
  best?: RankedStation;
}

/** Note en dessous de laquelle aucune pratique n'est recommandée. */
export const WORTH_IT_SCORE = 40;

export const planDay = (
  forecast: Forecast,
  date: string,
  origin: Origin,
): DayPlan => {
  const byPractice: Partial<Record<Practice, RankedStation>> = {};
  for (const practice of PRACTICES) {
    const [top] = rankStations(forecast, date, practice, origin);
    if (top) byPractice[practice] = top;
  }
  const [best] = Object.values(byPractice).sort(
    (a, b) => b.rankingScore - a.rankingScore,
  );
  return { date, byPractice, best };
};
