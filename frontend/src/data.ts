import type { Forecast } from '@ski-planner/shared';
import { useQuery } from '@tanstack/react-query';

/**
 * Les prévisions sont un simple fichier statique, recalculé côté serveur à
 * heures fixes. La page ne déclenche jamais de calcul.
 */
const fetchForecast = async (): Promise<Forecast> => {
  const response = await fetch('/data/forecast.json');
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !type.includes('json')) {
    throw new Error('Prévisions indisponibles');
  }
  return (await response.json()) as Forecast;
};

export const useForecast = () =>
  useQuery({
    queryKey: ['forecast'],
    queryFn: fetchForecast,
    staleTime: 5 * 60_000,
  });
