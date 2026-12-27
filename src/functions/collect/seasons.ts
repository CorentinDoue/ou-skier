import {
  addDays,
  extendSeason,
  parisDate,
  seasonIsCurrent,
  seasonRange,
  seasonsAt,
  type Station,
  type StationSeason,
  type WeatherPostSeries,
} from '@ou-skier/shared';
import { HISTORY_DAYS, fetchPostsSince } from './sources/meteoFranceObs';
import { KEYS, type Storage } from './storage';

/**
 * Derniers jours repris à chaque fois : des relevés arrivent en retard, et un
 * pic de neige n'est écarté qu'une fois redescendu.
 */
const SETTLE_DAYS = 3;
/** Saisons tenues à jour : celle en cours et la précédente. */
const KEPT_SEASONS = 2;

export interface SeasonsResult {
  /** Fichiers complétés avec les relevés du matin */
  extended: number;
  /** Fichiers reconstitués depuis le début de la saison */
  rebuilt: number;
}

/**
 * Complète les historiques de saison sans refaire les jours déjà publiés.
 * D'ordinaire, les relevés du matin (onze jours) suffisent et rien d'autre
 * n'est lu. Les fichiers complets de Météo-France ne sont relus que pour une
 * saison absente, périmée (station ou calcul modifiés) ou en retard de plus de
 * onze jours. Une saison terminée n'est plus réécrite.
 */
export const completeSeasons = async (args: {
  storage: Storage;
  now: Date;
  stations: Station[];
  /** Relevés du matin, par station */
  posts: Record<string, WeatherPostSeries[]>;
  /** Relevés du matin des postes de repli, par station */
  seasonOnly?: Record<string, WeatherPostSeries[]>;
  fetchImpl?: typeof fetch;
}): Promise<SeasonsResult> => {
  const { storage, now, stations, posts, seasonOnly, fetchImpl } = args;
  const result: SeasonsResult = { extended: 0, rebuilt: 0 };
  const yesterday = addDays(parisDate(now), -1);
  // Le premier jour des relevés du matin peut être entamé : on le laisse.
  const morningFrom = addDays(parisDate(now), 1 - HISTORY_DAYS);

  const save = (season: StationSeason): Promise<void> =>
    storage.put(
      KEYS.season(season.season, season.stationId),
      JSON.stringify(season),
      { cacheControl: 'public, max-age=300' },
    );

  /** À reconstituer d'une seule lecture, toutes saisons confondues */
  const toRebuild: { station: Station; season: string; to: string }[] = [];

  // `yesterday` : le 1er octobre, la saison qui commence n'a encore aucun jour.
  for (const season of seasonsAt(yesterday).slice(0, KEPT_SEASONS)) {
    const { start, end } = seasonRange(season);
    const to = yesterday < end ? yesterday : end;

    for (const station of stations) {
      if (!station.weatherPosts?.length) continue;
      const body = await storage.get(KEYS.season(season, station.id));
      const stored = body ? (JSON.parse(body) as StationSeason) : undefined;
      if (!seasonIsCurrent(station, stored)) {
        toRebuild.push({ station, season, to });
        continue;
      }
      // Terminée et stabilisée : plus rien à compléter.
      if (stored.through === end && yesterday > addDays(end, SETTLE_DAYS))
        continue;
      const next = addDays(stored.through, 1);
      const settling = addDays(yesterday, 1 - SETTLE_DAYS);
      const from = [start, next < settling ? next : settling].sort().at(-1)!;
      if (from < morningFrom) {
        toRebuild.push({ station, season, to });
        continue;
      }
      const recent = posts[station.id];
      // Postes muets ce matin : les jours manquants attendent la lecture suivante.
      if (!recent) continue;
      await save(
        extendSeason({
          station,
          season,
          posts: [...recent, ...(seasonOnly?.[station.id] ?? [])],
          from,
          to,
          stored,
        }),
      );
      result.extended += 1;
    }
  }

  if (toRebuild.length === 0) return result;
  const starts = toRebuild.map(({ season }) => seasonRange(season).start);
  const all = await fetchPostsSince(
    [...new Set(toRebuild.map(({ station }) => station))],
    starts.sort()[0]!,
    fetchImpl,
    now,
  );
  for (const { station, season, to } of toRebuild) {
    const series = [
      ...(station.weatherPosts ?? []),
      ...(station.seasonPosts ?? []),
    ].flatMap(({ id }) => all.get(id) ?? []);
    if (series.length === 0) continue;
    const from = seasonRange(season).start;
    await save(extendSeason({ station, season, posts: series, from, to }));
    result.rebuilt += 1;
  }
  return result;
};
