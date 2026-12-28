/** Sources des données, à créditer partout où l'on dit d'où elles viennent. */
export interface DataSource {
  /** Clé dans `Forecast.sources`, pour l'heure de la dernière lecture */
  id?: string;
  what: string;
  name: string;
  url: string;
  licence?: { name: string; url: string };
}

const LICENCE_OUVERTE = {
  name: 'Licence Ouverte 2.0',
  url: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/',
};

export const OSM_COPYRIGHT = 'https://www.openstreetmap.org/copyright';

export const SOURCES: DataSource[] = [
  {
    id: 'open-meteo',
    what: 'Météo, moyenne de trois modèles',
    name: 'Open-Meteo',
    url: 'https://open-meteo.com/',
    licence: {
      name: 'CC BY 4.0',
      url: 'https://creativecommons.org/licenses/by/4.0/deed.fr',
    },
  },
  {
    id: 'meteo-france-obs',
    what: 'Relevés des postes et historique de saison',
    name: 'Météo-France',
    url: 'https://meteo.data.gouv.fr/',
    licence: LICENCE_OUVERTE,
  },
  {
    id: 'bera',
    what: 'Bulletins d’avalanche',
    name: 'Météo-France',
    url: 'https://meteofrance.com/meteo-montagne',
  },
  {
    id: 'skiradar',
    what: 'Pistes et remontées',
    name: 'skiradar.fr',
    url: 'https://skiradar.fr/',
  },
  {
    id: 'skipass',
    what: 'Bulletins d’enneigement',
    name: 'Skipass',
    url: 'https://www.skipass.com/',
  },
  {
    what: 'Fond de carte et temps de route',
    name: 'les contributeurs d’OpenStreetMap',
    url: 'https://www.openstreetmap.org/',
    licence: { name: 'ODbL', url: OSM_COPYRIGHT },
  },
  {
    what: 'Parkings des stations',
    name: 'IGN, BD TOPO',
    url: 'https://www.data.gouv.fr/datasets/bd-topo-r',
    licence: LICENCE_OUVERTE,
  },
  {
    what: 'Communes de départ',
    name: 'geo.api.gouv.fr',
    url: 'https://geo.api.gouv.fr/',
    licence: LICENCE_OUVERTE,
  },
];
