import type {
  Forecast,
  OriginsTable,
  SnowMap,
  StationDetail,
} from '@ski-planner/shared';
import { useQuery } from '@tanstack/react-query';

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
  fetchJson<Forecast>('/data/forecast.json');

export const useForecast = () =>
  useQuery({
    queryKey: ['forecast'],
    queryFn: fetchForecast,
    staleTime: 5 * 60_000,
  });

/** Fiche détaillée d'une station : séries horaires, jours écoulés, relevés. */
export const useStationDetail = (id: string) =>
  useQuery({
    queryKey: ['station', id],
    queryFn: () => fetchJson<StationDetail>(`/data/stations/${id}.json`),
    staleTime: 5 * 60_000,
    retry: false,
  });

/** Couches de la carte. */
export const useSnowMap = () =>
  useQuery({
    queryKey: ['map'],
    queryFn: () => fetchJson<SnowMap>('/data/map.json'),
    staleTime: 5 * 60_000,
    retry: false,
  });

/**
 * Table des temps de route depuis les départs proposés. Chargée seulement à
 * l'ouverture du choix du départ : le départ en cours est gardé avec ses temps.
 */
export const useOrigins = (enabled: boolean) =>
  useQuery({
    queryKey: ['origins'],
    queryFn: () => fetchJson<OriginsTable>('/origins.json'),
    staleTime: Infinity,
    enabled,
    retry: false,
  });
