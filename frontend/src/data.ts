import type {
  ArchivedVersion,
  Forecast,
  OriginsTable,
  SnowMap,
  StationDetail,
  StationSeason,
} from '@ou-skier/shared';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useReplayed } from './hooks';
import { dataPath, replayedVersion } from './replay';
// Table des temps de route : Vite la copie sous un nom qui change avec son
// contenu, servi avec un cache d'un an. Une adresse fixe resterait en cache
// dans le navigateur après une nouvelle table.
import originsUrl from './origins.json?url';

/**
 * Les prévisions sont un simple fichier statique, recalculé côté serveur à
 * heures fixes. La page ne déclenche jamais de calcul.
 */
const fetchJson = async <T>(path: string): Promise<T> => {
  const response = await fetch(path);
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !type.includes('json')) {
    throw new Error('Prévisions indisponibles');
  }
  return (await response.json()) as T;
};

const FRESH_MS = 5 * 60_000;

/** Un fichier du présent se périme, une version archivée ne change plus. */
const dataQuery = <T>(
  key: string[],
  file: string,
  version: ArchivedVersion | undefined,
) =>
  queryOptions({
    queryKey: [...key, version?.id ?? 'présent'],
    queryFn: () => fetchJson<T>(dataPath(file, version)),
    staleTime: version ? Infinity : FRESH_MS,
    // Parcourir la frise en ouvre des dizaines : elles quittent vite la mémoire,
    // le cache du navigateur les garde.
    ...(version ? { gcTime: 60_000 } : {}),
  });
const forecastQuery = (version?: ArchivedVersion) =>
  dataQuery<Forecast>(['forecast'], 'forecast.json', version);
const stationQuery = (id: string, version?: ArchivedVersion) =>
  dataQuery<StationDetail>(['station', id], `stations/${id}.json`, version);
const mapQuery = (version?: ArchivedVersion) =>
  dataQuery<SnowMap>(['map'], 'map.json', version);

export const useForecast = () =>
  useQuery({
    ...forecastQuery(useReplayed()),
    // Un seul nouvel essai : l'erreur, et de quoi réessayer, arrivent vite.
    retry: 1,
  });

/** Fiche détaillée d'une station : séries horaires, jours écoulés, relevés. */
export const useStationDetail = (id: string) =>
  useQuery({ ...stationQuery(id, useReplayed()), retry: false });

/**
 * Historique d'une saison. Pas de copie en archive : en revoyant une version
 * passée, la page coupe elle-même les jours qui n'étaient pas encore connus.
 */
export const useStationSeason = (id: string, season: string) =>
  useQuery({
    ...dataQuery<StationSeason>(
      ['season', season, id],
      `seasons/${season}/${id}.json`,
      undefined,
    ),
    retry: false,
  });

/** Couches de la carte. */
export const useSnowMap = () =>
  useQuery({ ...mapQuery(useReplayed()), retry: false });

/** Ce que devient la version demandée ; dépassée par une demande plus récente. */
type SwitchOutcome = 'affichée' | 'indisponible' | 'dépassée';

/**
 * Passe d'une version du site à une autre, ou au présent, sans quitter la page.
 * Les fichiers qu'elle montre sont chargés d'abord : elle change d'un coup, et
 * reste telle quelle s'ils manquent.
 */
export const useVersionSwitch = () => {
  const client = useQueryClient();
  const latest = useRef(0);
  const [pending, setPending] = useState<string>();
  const [failed, setFailed] = useState(false);
  const switchTo = async (
    version?: ArchivedVersion,
  ): Promise<SwitchOutcome> => {
    const asked = (latest.current += 1);
    setPending(version?.id ?? 'présent');
    setFailed(false);
    const station = /^\/station\/([^/]+)/.exec(window.location.pathname)?.[1];
    const mapShown =
      client.getQueryCache().findAll({ queryKey: ['map'], type: 'active' })
        .length > 0;
    const [forecast] = await Promise.allSettled([
      client.fetchQuery(forecastQuery(version)),
      station && client.fetchQuery(stationQuery(station, version)),
      mapShown && client.fetchQuery(mapQuery(version)),
    ]);
    // Un autre choix a été fait entre-temps.
    if (asked !== latest.current) return 'dépassée';
    setPending(undefined);
    // Le présent reste toujours joignable : la page dit elle-même ce qui manque.
    if (version && forecast.status === 'rejected') {
      setFailed(true);
      return 'indisponible';
    }
    replayedVersion.set(version);
    return 'affichée';
  };
  return { switchTo, pending, failed };
};

/** Versions du site gardées ces deux dernières semaines, la plus récente en tête. */
export const useArchive = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ['archive'],
    queryFn: () => fetchJson<ArchivedVersion[]>('/data/archive/index.json'),
    staleTime: FRESH_MS,
    retry: 1,
  });

/** Version de la table des temps de route : son adresse change avec son contenu. */
export const ORIGINS_VERSION = originsUrl;

/**
 * Table des temps de route depuis les départs proposés. Chargée à l'ouverture
 * du choix du départ, et une fois quand elle a changé : les départs choisis sont
 * gardés dans le navigateur avec leurs temps (voir `prefs.tsx`).
 */
export const useOrigins = (enabled: boolean) =>
  useQuery({
    queryKey: ['origins'],
    queryFn: () => fetchJson<OriginsTable>(originsUrl),
    staleTime: Infinity,
    enabled,
    retry: false,
  });
