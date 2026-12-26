import type {
  ArchivedVersion,
  Forecast,
  OriginsTable,
  SnowMap,
  StationDetail,
} from '@ou-skier/shared';
import { useQuery } from '@tanstack/react-query';
import { dataPath } from './replay';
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

const fetchForecast = (): Promise<Forecast> =>
  fetchJson<Forecast>(dataPath('forecast.json'));

export const useForecast = () =>
  useQuery({
    queryKey: ['forecast'],
    queryFn: fetchForecast,
    staleTime: 5 * 60_000,
    // Un seul nouvel essai : l'erreur, et de quoi réessayer, arrivent vite.
    retry: 1,
  });

/** Fiche détaillée d'une station : séries horaires, jours écoulés, relevés. */
export const useStationDetail = (id: string) =>
  useQuery({
    queryKey: ['station', id],
    queryFn: () => fetchJson<StationDetail>(dataPath(`stations/${id}.json`)),
    staleTime: 5 * 60_000,
    retry: false,
  });

/** Couches de la carte. */
export const useSnowMap = () =>
  useQuery({
    queryKey: ['map'],
    queryFn: () => fetchJson<SnowMap>(dataPath('map.json')),
    staleTime: 5 * 60_000,
    retry: false,
  });

/** Versions du site gardées ces deux dernières semaines, la plus récente en tête. */
export const useArchive = () =>
  useQuery({
    queryKey: ['archive'],
    queryFn: () => fetchJson<ArchivedVersion[]>('/data/archive/index.json'),
    staleTime: 5 * 60_000,
    retry: 1,
  });

/**
 * Table des temps de route depuis les départs proposés. Chargée seulement à
 * l'ouverture du choix du départ : le départ en cours est gardé avec ses temps.
 */
export const useOrigins = (enabled: boolean) =>
  useQuery({
    queryKey: ['origins'],
    queryFn: () => fetchJson<OriginsTable>(originsUrl),
    staleTime: Infinity,
    enabled,
    retry: false,
  });
