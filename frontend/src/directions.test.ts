import {
  STATIONS,
  STATIONS_BY_ID,
  type Departure,
  type Station,
} from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import { directionsUrl } from './directions';

const station = (id: string): Station => {
  const found = STATIONS_BY_ID[id];
  if (!found) throw new Error(`station ${id} absente`);
  return found;
};
const valThorens = station('val-thorens');
const chamrousse = station('chamrousse');

const grenoble: Departure = {
  id: '38185',
  name: 'Grenoble',
  lat: 45.1842,
  lon: 5.7155,
  min: { chamrousse: 50, 'val-thorens': 100 },
  via: { 'val-thorens': 'Saint-Martin-de-Belleville' },
};

const paramsOf = (origin: Departure, to: Station) => {
  const url = directionsUrl(origin, to);
  return url === undefined ? undefined : new URL(url).searchParams;
};

describe('directionsUrl', () => {
  it('va du départ à la station, en voiture', () => {
    const url = new URL(directionsUrl(grenoble, chamrousse) ?? '');
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      api: '1',
      origin: '45.1842,5.7155',
      destination: `${chamrousse.parking.lat},${chamrousse.parking.lon}`,
      travelmode: 'driving',
    });
  });

  it('mène au parking de l’accès dont le temps de route est affiché', () => {
    const access = valThorens.access?.find(
      ({ name }) => name === 'Saint-Martin-de-Belleville',
    );
    expect(access).toBeDefined();
    expect(paramsOf(grenoble, valThorens)?.get('destination')).toBe(
      `${access?.parking.lat},${access?.parking.lon}`,
    );
  });

  it('part du parking d’une station choisie comme départ', () => {
    const origin: Departure = {
      id: 'station:val-thorens',
      name: 'Val Thorens',
      ...valThorens.coords,
      min: { chamrousse: 140 },
    };
    expect(paramsOf(origin, chamrousse)?.get('origin')).toBe(
      `${valThorens.parking.lat},${valThorens.parking.lon}`,
    );
  });

  it('se rabat sur le nom d’un ancien départ sans position', () => {
    const origin: Departure = {
      id: '38185',
      name: 'Grenoble',
      min: { chamrousse: 50 },
    };
    expect(paramsOf(origin, chamrousse)?.get('origin')).toBe('Grenoble');
  });

  // Une faute de frappe dans une coordonnée enverrait à des kilomètres.
  it('garde chaque parking près de son accès', () => {
    const far = STATIONS.flatMap((to) => [
      { name: to.name, ...to.coords, parking: to.parking },
      ...(to.access ?? []),
    ]).filter(
      ({ lat, lon, parking }) =>
        Math.hypot(
          (parking.lat - lat) * 111,
          (parking.lon - lon) * 111 * Math.cos((lat * Math.PI) / 180),
        ) > 5,
    );
    expect(far.map(({ name }) => name)).toEqual([]);
  });

  it('ne propose rien sur place, ni sans route connue', () => {
    expect(
      directionsUrl({ ...grenoble, min: { chamrousse: 0 } }, chamrousse),
    ).toBeUndefined();
    expect(directionsUrl({ ...grenoble, min: {} }, chamrousse)).toBeUndefined();
  });
});
