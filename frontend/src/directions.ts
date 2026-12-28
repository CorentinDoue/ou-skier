import { STATIONS_BY_ID, type Departure, type Station } from '@ou-skier/shared';

interface Coords {
  lat: number;
  lon: number;
}

/** Station qui sert de départ, le cas échéant. */
const departureStation = (origin: Departure): Station | undefined =>
  origin.id.startsWith('station:')
    ? STATIONS_BY_ID[origin.id.slice('station:'.length)]
    : undefined;

/**
 * Position du départ : la sienne, ou celle de la station qui sert de départ.
 * Absente d'un départ enregistré avant l'ajout des positions.
 */
export const departureCoords = (origin: Departure): Coords | undefined => {
  if (origin.lat !== undefined && origin.lon !== undefined) {
    return { lat: origin.lat, lon: origin.lon };
  }
  return departureStation(origin)?.coords;
};

const point = ({ lat, lon }: Coords): string => `${lat},${lon}`;

/**
 * Lien vers l'itinéraire dans Google Maps, jusqu'au parking de l'accès dont le
 * site annonce le temps de route. Rien quand il n'y a pas de route à faire, ou
 * pas connue. D'une station, on part de son parking, comme le temps annoncé.
 *
 * Un simple lien, sans clé ni appel depuis la page :
 * https://developers.google.com/maps/documentation/urls/get-started
 */
export const directionsUrl = (
  origin: Departure,
  station: Station,
): string | undefined => {
  if (!origin.min[station.id]) return undefined;
  const via = origin.via?.[station.id];
  const access = station.access?.find(({ name }) => name === via);
  const from = departureStation(origin)?.parking ?? departureCoords(origin);
  const params = new URLSearchParams({
    api: '1',
    // Sans position connue, le nom de la ville : Google la retrouve.
    origin: from ? point(from) : origin.name,
    destination: point((access ?? station).parking),
    travelmode: 'driving',
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
};
