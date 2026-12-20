import { parisParts, type Forecast } from '@ou-skier/shared';
import { formatDay } from './format';

type Dated = Pick<Forecast, 'sources' | 'generatedAt'>;

/**
 * Âge à partir duquel une prévision est signalée : la météo est lue à 5, 11,
 * 17 et 21 h, donc douze heures veulent dire qu'une lecture a manqué.
 */
export const STALE_HOURS = 12;

/** Dernière lecture de la météo, la source qui change le plus souvent. */
export const readAt = (forecast: Dated): string =>
  forecast.sources['open-meteo']?.fetchedAt ?? forecast.generatedAt;

/**
 * Avertissement à montrer quand les prévisions affichées peuvent ne plus être
 * les bonnes : hors connexion, ou trop anciennes. Rien sinon.
 */
export const staleWarning = (
  forecast: Dated,
  online: boolean,
  now: Date,
): string | undefined => {
  const read = new Date(readAt(forecast));
  const old = now.getTime() - read.getTime() > STALE_HOURS * 3_600_000;
  if (online && !old) return undefined;
  const { date, hour } = parisParts(read);
  const from = `Prévisions du ${formatDay(date).toLowerCase()} à ${hour}\u00a0h`;
  const ending = old ? ' : elles ont pu changer depuis.' : '.';
  return `${online ? '' : 'Vous êtes hors connexion. '}${from}${ending}`;
};
