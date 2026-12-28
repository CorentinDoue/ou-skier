import type { Station } from '@ou-skier/shared';
import { directionsUrl } from '../directions';
import { usePrefs } from '../prefs';
import { ExternalIcon } from './icons';

/** Ouvre l'itinéraire depuis le départ choisi dans Google Maps. */
export const DirectionsLink = ({
  station,
  className,
}: {
  station: Station;
  className: string;
}) => {
  const { origin } = usePrefs();
  const href = directionsUrl(origin, station);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`Itinéraire de ${origin.name} à ${station.name}, dans Google Maps`}
      className={className}
    >
      Itinéraire <ExternalIcon />
    </a>
  );
};
