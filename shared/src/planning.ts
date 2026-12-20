import { DEFAULT_DEPARTURE } from './defaultDeparture';
import { STATIONS_BY_ID, type Station } from './stations';
import { addDays } from './time';
import {
  PRACTICES,
  type DayForecast,
  type Forecast,
  type Practice,
  type PracticeScore,
} from './types';

/** Nombre de jours proposés au choix, aujourd'hui compris. */
export const PLANNING_DAYS = 16;

/** Jours proposés au choix : aujourd'hui, demain, puis chaque jour suivant. */
export const planningDates = (today: string): string[] =>
  Array.from({ length: PLANNING_DAYS }, (_, index) => addDays(today, index));

export interface RankedStation {
  station: Station;
  practice: Practice;
  day: DayForecast;
  result: PracticeScore;
  driveMin: number;
  /** Accès le plus rapide, quand ce n'est pas l'accès principal du domaine */
  via?: string;
}

/**
 * Point de départ choisi par l'utilisateur, avec son temps de route (minutes)
 * vers chaque station. Rien de ce qui est calculé côté serveur n'en dépend :
 * il ne sert qu'à afficher les distances et à départager les recommandations.
 */
export interface Departure {
  id: string;
  name: string;
  /** Position, pour la carte ; absente des départs enregistrés avant son ajout */
  lat?: number;
  lon?: number;
  min: Record<string, number>;
  /** Accès retenu par station, quand ce n'est pas l'accès principal */
  via?: Record<string, string>;
}

/** Table des temps de route, fichier statique produit par `pnpm origins`. */
export interface OriginsTable {
  generatedAt: string;
  /** Stations, dans l'ordre des colonnes de `min` */
  stations: string[];
  origins: {
    id: string;
    name: string;
    kind: 'city' | 'station';
    dept?: string;
    lat: number;
    lon: number;
    /** Minutes vers chaque station ; -1 si aucun itinéraire */
    min: number[];
    /** Accès retenu par station (identifiant), quand ce n'est pas le principal */
    via?: Record<string, string>;
  }[];
}

export const toDeparture = (
  table: OriginsTable,
  origin: OriginsTable['origins'][number],
): Departure => ({
  id: origin.id,
  name: origin.name,
  lat: origin.lat,
  lon: origin.lon,
  min: Object.fromEntries(
    table.stations.flatMap((id, index) => {
      const minutes = origin.min[index];
      return minutes !== undefined && minutes >= 0 ? [[id, minutes]] : [];
    }),
  ),
  ...(origin.via ? { via: origin.via } : {}),
});

/**
 * Départs proposés d'emblée à un nouvel utilisateur, sans charger la table :
 * Grenoble. Les suivants sont ceux qu'il choisit, gardés dans son navigateur.
 */
export const DEFAULT_DEPARTURES: Departure[] = [DEFAULT_DEPARTURE];

/**
 * Classe les stations pour un jour et une pratique, depuis un point de départ,
 * par compromis trajet / conditions (`rankByCompromise`) : la première est la
 * recommandation.
 */
export const rankStations = (
  forecast: Forecast,
  date: string,
  practice: Practice,
  origin: Departure,
): RankedStation[] =>
  rankByCompromise(
    forecast.stations.flatMap((stationForecast): RankedStation[] => {
      const station = STATIONS_BY_ID[stationForecast.stationId];
      const day = stationForecast.days.find((item) => item.date === date);
      const result = day?.practices[practice];
      const driveMin = origin.min[stationForecast.stationId];
      // Sans itinéraire connu depuis ce départ, la station n'est pas proposée.
      if (!station || !day || !result || driveMin === undefined) return [];
      return [
        {
          station,
          practice,
          day,
          result,
          driveMin,
          ...(origin.via?.[stationForecast.stationId]
            ? { via: origin.via[stationForecast.stationId] }
            : {}),
        },
      ];
    }),
  );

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

/**
 * Classement par compromis trajet / conditions : la même règle que la
 * recommandation, appliquée de proche en proche (la meilleure, puis la
 * meilleure des restantes…). La recommandation est toujours en tête.
 */
export const rankByCompromise = (
  candidates: RankedStation[],
): RankedStation[] => {
  const rest = [...candidates];
  const ranked: RankedStation[] = [];
  for (let pick = pickBest(rest); pick; pick = pickBest(rest)) {
    ranked.push(pick);
    rest.splice(rest.indexOf(pick), 1);
  }
  return ranked;
};

export interface DayPlan {
  date: string;
  /** Station recommandée par pratique */
  byPractice: Partial<Record<Practice, RankedStation>>;
  /** Pratique la plus adaptée ce jour-là, et où */
  best?: RankedStation;
  /**
   * Meilleures conditions du jour, quelle que soit la route : la plus haute
   * note (à égalité, la plus proche). `best`, lui, est le meilleur compromis
   * entre trajet et conditions.
   */
  topConditions?: RankedStation;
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
  origin: Departure,
  only?: Practice,
): DayPlan => {
  const byPractice: Partial<Record<Practice, RankedStation>> = {};
  const candidates: RankedStation[] = [];
  for (const practice of only ? [only] : PRACTICES) {
    const ranked = rankStations(forecast, date, practice, origin);
    candidates.push(...ranked);
    // Le classement est fait par compromis : sa tête est la recommandation.
    if (ranked[0]) byPractice[practice] = ranked[0];
  }
  // Toujours l'une des recommandations par discipline : la carte du jour
  // reste cohérente avec ses lignes par discipline.
  const best = pickBest(Object.values(byPractice));
  const [topConditions] = [...candidates].sort(
    (a, b) => b.result.score - a.result.score || a.driveMin - b.driveMin,
  );
  return { date, byPractice, best, topConditions };
};
