import {
  buildForecast,
  enabledStations,
  parisParts,
  type Station,
  type StationBandWeather,
} from '@ski-planner/shared';
import { isDue } from './schedule';
import { SOURCES } from './sources/registry';
import { KEYS, type Storage } from './storage';

interface SourceState {
  lastSuccessAt?: string;
  lastAttemptAt?: string;
  lastError?: string;
}
type State = Record<string, SourceState>;

interface Stored<T> {
  fetchedAt: string;
  /** Stations couvertes par cette lecture */
  stationIds: string[];
  data: T;
}

export interface CollectResult {
  refreshed: string[];
  skipped: string[];
  failed: Record<string, string>;
  published: boolean;
}

const sameStations = (stored: string[], stations: Station[]): boolean =>
  stored.length === stations.length &&
  stations.every((station) => stored.includes(station.id));

/**
 * Lit les sources arrivées à échéance, puis recalcule et publie les
 * prévisions si quelque chose a changé. Ne fait rien (et ne coûte rien)
 * quand aucune source n'est à rafraîchir.
 */
export const runCollect = async (args: {
  storage: Storage;
  now?: Date;
  fetchImpl?: typeof fetch;
  /** Ignore les créneaux et relit toutes les sources */
  force?: boolean;
  stations?: Station[];
}): Promise<CollectResult> => {
  const { storage, fetchImpl, force = false } = args;
  const now = args.now ?? new Date();
  const stations = args.stations ?? enabledStations();
  const state = JSON.parse((await storage.get(KEYS.state)) ?? '{}') as State;
  const result: CollectResult = {
    refreshed: [],
    skipped: [],
    failed: {},
    published: false,
  };

  const source = SOURCES.openMeteo;
  const sourceState = (state[source.id] ??= {});
  const latestRaw = await storage.get(KEYS.latest(source.id));
  let latest = latestRaw
    ? (JSON.parse(latestRaw) as Stored<StationBandWeather[]>)
    : undefined;
  // Une station ajoutée au catalogue doit être lue sans attendre le prochain créneau.
  const catalogChanged = !latest || !sameStations(latest.stationIds, stations);

  if (
    force ||
    catalogChanged ||
    isDue(source.refreshAtHours, now, sourceState.lastSuccessAt)
  ) {
    sourceState.lastAttemptAt = now.toISOString();
    try {
      const data = await source.fetch(stations, fetchImpl);
      latest = {
        fetchedAt: now.toISOString(),
        stationIds: stations.map((station) => station.id),
        data,
      };
      const body = JSON.stringify(latest);
      const { date, hour } = parisParts(now);
      await storage.put(KEYS.raw(source.id, date, hour), body);
      await storage.put(KEYS.latest(source.id), body);
      sourceState.lastSuccessAt = now.toISOString();
      delete sourceState.lastError;
      result.refreshed.push(source.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sourceState.lastError = message;
      result.failed[source.id] = message;
    }
  } else {
    result.skipped.push(source.id);
  }

  if (latest && result.refreshed.length > 0) {
    const forecast = buildForecast({
      stations,
      weather: latest.data,
      weatherFetchedAt: latest.fetchedAt,
      now,
    });
    await storage.put(KEYS.forecast, JSON.stringify(forecast), {
      cacheControl: 'public, max-age=300',
    });
    result.published = true;
  }

  await storage.put(KEYS.state, JSON.stringify(state, null, 2));
  return result;
};
