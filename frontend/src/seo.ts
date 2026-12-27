import {
  MASSIFS,
  MASSIFS_BY_ID,
  PRACTICES,
  STATIONS_BY_ID,
  enabledStations,
  massifStations,
  type Massif,
  type Practice,
  type Station,
} from '@ou-skier/shared';

/**
 * Ce que chaque page dit d'elle aux moteurs de recherche : titre, description,
 * adresse de référence. Sert au navigateur (`usePageMeta`) et aux pages HTML
 * écrites au build (`seo/pages.ts`), pour qu'ils ne se contredisent jamais.
 */
export const SITE_URL = 'https://ou-skier.fr';
export const SITE_NAME = 'Où skier';

export interface PageMeta {
  title: string;
  description: string;
  /** Adresse de référence, sans paramètres ; absente si la page n'est pas à indexer */
  canonical?: string;
}

const HOME: PageMeta = {
  title: 'Où skier ? Neige, météo et conditions dans les Alpes',
  description:
    'Planifiez vos prochaines sorties ski dans les Alpes, près de chez vous, selon les conditions passées et prévues.',
};

const PAGES: Record<string, PageMeta> = {
  '/': HOME,
  '/carte': {
    title: 'Carte de la neige dans les Alpes',
    description:
      'Carte des Alpes : neige au sol, neige fraîche et ciel des prochains jours, avec la note de chaque station de ski.',
  },
  '/stations': {
    title: 'Stations de ski des Alpes : neige et météo',
    description:
      'Conditions de ski dans les stations des Alpes du Nord et du Sud : neige au sol, neige fraîche, météo et note des sept prochains jours.',
  },
  '/mentions-legales': {
    title: 'Mentions légales et confidentialité',
    description:
      'Éditeur, hébergeur, données personnelles, sources et licences du site Où skier.',
  },
};

/** Pages sans intérêt pour une recherche : un état, ou les choix du visiteur. */
const UNLISTED: [RegExp, string][] = [
  [/^\/jour\/\d{4}-\d{2}-\d{2}$/, 'Classement des stations'],
  [/^\/planning$/, 'Planning'],
  [/^\/archives$/, 'Prévisions passées'],
];

const PRACTICE_NAME: Record<Practice, string> = {
  nordic: 'ski nordique',
  piste: 'ski de piste',
  powder: 'poudreuse',
};

/** « a, b et c » */
const listed = (items: string[]): string =>
  items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} et ${items.at(-1)}`;

const altitude = (meters: number): string =>
  `${String(meters).replace(/(\d)(\d{3})$/, '$1\u00a0$2')}\u00a0m`;

const practicesOf = (station: Station): string =>
  listed(station.practices.map((id) => PRACTICE_NAME[id]));

/** Présentation d'une station, qui ne change pas avec les conditions. */
export const stationIntro = (station: Station): string => {
  const nordic = station.practices.includes('nordic');
  const alpine = station.practices.some((id) => id !== 'nordic');
  const heights = [
    ...(alpine
      ? [
          `Le domaine alpin s’étage d’environ ${altitude(station.alt.low)} à ${altitude(station.alt.high)}.`,
        ]
      : []),
    ...(nordic && station.nordicAlt !== undefined
      ? [`Les pistes de fond sont vers ${altitude(station.nordicAlt)}.`]
      : []),
  ];
  return [
    `Où skier note chaque jour les conditions ${station.at} (${station.massif}) en ${practicesOf(station)}.`,
    ...heights,
    station.note,
    'La fiche retrace aussi la saison, depuis le 1er octobre : première neige, chutes, pluie et redoux, d’après les relevés de Météo-France.',
  ].join(' ');
};

export const massifIntro = (massif: Massif): string => {
  const stations = massifStations(massif);
  const practices = PRACTICES.filter((id) =>
    stations.some((station) => station.practices.includes(id)),
  );
  return `${stations.length} stations suivies ${massif.at}, en ${listed(practices.map((id) => PRACTICE_NAME[id]))} : neige au sol, neige fraîche, météo et note des prochains jours pour chacune.`;
};

const stationMeta = (station: Station): PageMeta => ({
  title: `${station.name} : neige, météo et conditions de ski`,
  description: `Conditions de ski ${station.at} : hauteur de neige, neige fraîche, météo, vent et risque d’avalanche, avec une note par jour en ${practicesOf(station)}.`,
});

const massifMeta = (massif: Massif): PageMeta => ({
  title: `Où skier ${massif.at} : neige et météo des stations`,
  description: `Conditions de ski ${massif.at} : neige, météo et note des prochains jours pour ${listed(massifStations(massif).map(({ name }) => name))}.`,
});

/** « /stations/ » et « /stations » sont la même page. */
const normalize = (pathname: string): string =>
  pathname.replace(/\/+$/, '') || '/';

const listedMeta = (path: string): PageMeta | undefined => {
  if (Object.hasOwn(PAGES, path)) return PAGES[path];
  const [, kind, id = ''] = /^\/(station|massif)\/([^/]+)$/.exec(path) ?? [];
  if (kind === 'station' && Object.hasOwn(STATIONS_BY_ID, id)) {
    const station = STATIONS_BY_ID[id];
    return station?.enabled ? stationMeta(station) : undefined;
  }
  return kind === 'massif' && Object.hasOwn(MASSIFS_BY_ID, id)
    ? massifMeta(MASSIFS_BY_ID[id]!)
    : undefined;
};

export const pageMeta = (pathname: string): PageMeta => {
  const path = normalize(pathname);
  const meta = listedMeta(path);
  if (meta) {
    return {
      ...meta,
      title: path === '/' ? meta.title : `${meta.title} | ${SITE_NAME}`,
      canonical: `${SITE_URL}${path}`,
    };
  }
  const name =
    UNLISTED.find(([pattern]) => pattern.test(path))?.[1] ?? 'Page introuvable';
  return {
    title: `${name} | ${SITE_NAME}`,
    description: HOME.description,
  };
};

/** Adresses proposées aux moteurs de recherche : le plan du site. */
export const listedPaths = (): string[] => [
  ...Object.keys(PAGES),
  ...MASSIFS.map(({ id }) => `/massif/${id}`),
  ...enabledStations().map(({ id }) => `/station/${id}`),
];
