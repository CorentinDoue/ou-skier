import { STATIONS_BY_ID, type Station } from './stations';

/**
 * Massifs qui ont leur page. Un regroupement pour s'y retrouver, plus large
 * que `Station.massif` : deux stations intégrées au moins, sinon la page
 * n'apprendrait rien de plus que la fiche.
 */
export interface Massif {
  id: string;
  name: string;
  /** Nom précédé de sa préposition : « en Chartreuse », « dans le Vercors » */
  at: string;
  stationIds: string[];
}

export const MASSIFS: Massif[] = [
  {
    id: 'chartreuse',
    name: 'Chartreuse',
    at: 'en Chartreuse',
    stationIds: [
      'col-de-porte',
      'saint-pierre-de-chartreuse',
      'desert-d-entremont',
    ],
  },
  {
    id: 'vercors',
    name: 'Vercors',
    at: 'dans le Vercors',
    stationIds: [
      'lans-en-vercors',
      'villard-correncon',
      'autrans-meaudre',
      'gresse-en-vercors',
    ],
  },
  {
    id: 'belledonne',
    name: 'Belledonne',
    at: 'en Belledonne',
    stationIds: ['chamrousse', 'les-7-laux', 'collet-d-allevard', 'le-barioz'],
  },
  {
    id: 'oisans',
    name: 'Oisans',
    at: 'en Oisans',
    stationIds: ['les-2-alpes', 'alpe-d-huez', 'la-grave'],
  },
  {
    id: 'beaufortain',
    name: 'Beaufortain et Val d’Arly',
    at: 'dans le Beaufortain et le Val d’Arly',
    stationIds: ['les-saisies', 'areches-beaufort', 'praz-sur-arly'],
  },
  {
    id: 'aravis',
    name: 'Aravis et Bornes',
    at: 'dans les Aravis et les Bornes',
    stationIds: ['la-clusaz', 'le-grand-bornand', 'plateau-des-glieres'],
  },
  {
    id: 'mont-blanc',
    name: 'Mont-Blanc',
    at: 'au pays du Mont-Blanc',
    stationIds: ['chamonix', 'megeve-saint-gervais', 'les-contamines'],
  },
  {
    id: 'chablais',
    name: 'Chablais et Haut-Giffre',
    at: 'dans le Chablais et le Haut-Giffre',
    stationIds: ['portes-du-soleil', 'grand-massif'],
  },
  {
    id: 'tarentaise',
    name: 'Tarentaise',
    at: 'en Tarentaise',
    stationIds: [
      'val-thorens',
      'courchevel',
      'meribel',
      'arcs-la-plagne',
      'tignes-val-d-isere',
      'la-rosiere',
      'valmorel',
      'pralognan',
      'champagny-le-haut',
    ],
  },
  {
    id: 'maurienne',
    name: 'Maurienne',
    at: 'en Maurienne',
    stationIds: [
      'valloire-valmeinier',
      'les-sybelles',
      'bonneval-val-cenis',
      'bessans',
    ],
  },
  {
    id: 'hautes-alpes',
    name: 'Hautes-Alpes',
    at: 'dans les Hautes-Alpes',
    stationIds: [
      'serre-chevalier',
      'nevache',
      'montgenevre',
      'puy-saint-vincent',
      'vars-risoul',
      'orcieres',
      'superdevoluy',
    ],
  },
];

export const MASSIFS_BY_ID: Record<string, Massif> = Object.fromEntries(
  MASSIFS.map((massif) => [massif.id, massif]),
);

export const massifOf = (stationId: string): Massif | undefined =>
  MASSIFS.find(({ stationIds }) => stationIds.includes(stationId));

/** Stations intégrées d'un massif, dans l'ordre de sa liste. */
export const massifStations = (massif: Massif): Station[] =>
  massif.stationIds
    .map((id) => STATIONS_BY_ID[id])
    .filter((station) => station?.enabled) as Station[];
