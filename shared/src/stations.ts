import type { BandId, Origin, Practice } from './types';

export type StationGroup = 'proche' | 'loin' | 'appartement';

/** Accès routier à un domaine : village ou gare de remontée de vallée. */
export interface StationAccess {
  name: string;
  /** Position approximative, repère pour contrôler celle du parking */
  lat: number;
  lon: number;
  /**
   * Minutes de remontée avant d'être sur les pistes, quand l'accès n'est
   * qu'une remontée sans piste de retour qu'on puisse compter ouverte. Elles
   * s'ajoutent au temps de route. Absent pour un accès skiable.
   */
  liftMin?: number;
  /** Parking où mène la route par cet accès (voir `Station.parking`) */
  parking: { lat: number; lon: number };
}

export interface Station {
  id: string;
  name: string;
  /** Nom précédé de sa préposition : « aux 7 Laux », « à Chamrousse » */
  at: string;
  massif: string;
  group: StationGroup;
  /**
   * Pratiques pour lesquelles la station est reconnue, et seulement celles-là :
   * un petit domaine d'appoint (quelques kilomètres de fond au pied d'une
   * station alpine, deux téléskis sur un site nordique) n'est pas noté.
   */
  practices: Practice[];
  /** Altitudes basse et haute du domaine (m, approximatives) */
  alt: { low: number; high: number };
  /** Altitude représentative des pistes de fond (m, approximative) */
  nordicAlt?: number;
  /**
   * Coordonnées approximatives, servent à choisir la maille météo et à placer
   * la station sur la carte. La route, elle, mène à `parking`.
   */
  coords: { lat: number; lon: number };
  /**
   * Parking de l'accès principal, où mènent le temps de route et le lien
   * « Itinéraire » : relancer `pnpm origins` après l'avoir déplacé. Choisir le
   * parking public que la station indique aux visiteurs à la journée, au pied
   * des pistes ou du départ de fond, et poser le point sur la photo aérienne de
   * l'IGN. Pour un parking couvert, le poser sur la rue, devant l'entrée des
   * voitures.
   */
  parking: { lat: number; lon: number };
  /**
   * Autres accès en voiture, quand le domaine se rejoint aussi par un autre
   * village ou par une remontée de vallée (funiculaire de Bourg-Saint-Maurice
   * pour Les Arcs, télécabine de Venosc pour Les 2 Alpes…). Le temps de route
   * retenu est celui de l'accès le plus rapide depuis le départ : éviter une
   * route de montagne fait souvent toute la différence. Un accès n'est listé
   * que si une remontée y fonctionne l'hiver.
   */
  access?: StationAccess[];
  /**
   * Temps de route en minutes des deux départs proposés d'emblée, repris de
   * la table calculée (`pnpm origins`). Depuis Grenoble, ceux fournis par
   * l'utilisateur sont gardés tels quels.
   */
  driveMin: Record<Origin, number>;
  /** Temps depuis Grenoble non fourni par l'utilisateur : la table le calcule */
  driveEstimated?: boolean;
  /**
   * Postes Météo-France proches (numéro de poste et département), dont les
   * relevés horaires réels remplacent le modèle pour les jours passés.
   */
  weatherPosts?: { id: string; dept: string }[];
  /**
   * Postes de repli de l'historique de saison, un peu plus loin : lus seulement
   * pour les mesures (`reads`) qu'aucun de `weatherPosts` ne fait. Ils ne
   * servent ni aux prévisions, ni aux notes.
   */
  seasonPosts?: {
    id: string;
    dept: string;
    reads: ('depth' | 'precip' | 'gust')[];
  }[];
  /** Massif du bulletin d'avalanche Météo-France (numéro et nom officiels) */
  bera?: { id: number; name: string };
  /** Site officiel, page des webcams, et page montagne de Météo-France */
  links?: { site: string; webcams?: string; meteoFrance?: string };
  /** Identifiant de la station dans le flux skiradar.fr (pistes ouvertes) */
  skiradarId?: string;
  /** Identifiant de la station sur skipass.com (bulletin d'enneigement) */
  skipassSlug?: string;
  /** Date d'ouverture du domaine alpin si connue (YYYY-MM-DD) */
  opensOn?: string;
  note: string;
  /**
   * Les stations sont intégrées une par une : seules celles dont le calcul a
   * été vérifié sont collectées et affichées.
   */
  enabled: boolean;
}

const N: Practice[] = ['nordic'];
const A: Practice[] = ['piste', 'powder'];
const AN: Practice[] = ['nordic', 'piste', 'powder'];

export const STATIONS: Station[] = [
  {
    id: 'col-de-porte',
    name: 'Col de Porte',
    at: 'au col de Porte',
    massif: 'Chartreuse',
    group: 'proche',
    practices: N,
    alt: { low: 1300, high: 1400 },
    nordicAlt: 1330,
    coords: { lat: 45.29, lon: 5.767 },
    // Parking du Col de Porte
    parking: { lat: 45.29147, lon: 5.7672 },
    driveMin: { grenoble: 30, praz: 105 },
    // Nivôse du col de Porte (1 325 m) et Saint-Pierre – Les Égaux (950 m).
    weatherPosts: [
      { id: '38472403', dept: '38' },
      { id: '38442008', dept: '38' },
    ],
    bera: { id: 7, name: 'Chartreuse' },
    links: {
      site: 'https://www.coldeporte.fr/',
      webcams:
        'https://www.chartreuse-tourisme.com/toutes-les-webcams/webcams-col-de-porte-sappey-en-chartreuse/',
    },
    skiradarId: 'col-de-porte',
    skipassSlug: 'Col-de-Porte',
    note: 'Le site de fond le plus proche de Grenoble, mais bas : à garder pour les lendemains de grosse chute.',
    enabled: true,
  },
  {
    id: 'lans-en-vercors',
    name: 'Lans-en-Vercors',
    at: 'à Lans-en-Vercors',
    massif: 'Vercors',
    group: 'proche',
    practices: N,
    alt: { low: 1020, high: 1800 },
    nordicAlt: 1250,
    coords: { lat: 45.115, lon: 5.6 },
    // Parking du parc de loisirs de l'Aigle
    parking: { lat: 45.12416, lon: 5.59155 },
    driveMin: { grenoble: 40, praz: 135 },
    // Villard-de-Lans (1 027 m) et la Nivôse du Gua (1 646 m).
    weatherPosts: [
      { id: '38548001', dept: '38' },
      { id: '38187400', dept: '38' },
    ],
    bera: { id: 14, name: 'Vercors' },
    links: {
      site: 'https://www.vercors-experience.com/lans-en-vercors.html',
      webcams:
        'https://www.vercors-experience.com/webcams-live-meteo-ouverture-infos-pistes-enneigement.html',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/lans-en-vercors/382051',
    },
    skiradarId: 'lans-en-vercors',
    skipassSlug: 'lans-en-vercors',
    note: 'Petit domaine alpin ; fond au col de la Croix-Perrin. Enneigement aléatoire.',
    enabled: true,
  },
  {
    id: 'chamrousse',
    name: 'Chamrousse',
    at: 'à Chamrousse',
    massif: 'Belledonne',
    group: 'proche',
    practices: AN,
    alt: { low: 1650, high: 2250 },
    nordicAlt: 1600,
    coords: { lat: 45.125, lon: 5.875 },
    // Parking Henry Duhamel (P7), au Recoin
    parking: { lat: 45.12611, lon: 5.87752 },
    driveMin: { grenoble: 45, praz: 115 },
    // Chamrousse (1 730 m) et la Nivôse de l'Aigleton (2 240 m, Belledonne).
    weatherPosts: [
      { id: '38567002', dept: '38' },
      { id: '38005402', dept: '38' },
    ],
    bera: { id: 8, name: 'Belledonne' },
    links: {
      site: 'https://www.chamrousse.com/',
      webcams: 'https://www.chamrousse.com/webcams.html',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/chamrousse/385671',
    },
    skiradarId: 'chamrousse',
    skipassSlug: 'chamrousse',
    opensOn: '2026-12-05',
    note: 'La grande station la plus proche de Grenoble. Fond sur le plateau de l’Arselle (~1 600 m), souvent le plus fiable des sites de fond proches de Grenoble.',
    enabled: true,
  },
  {
    id: 'saint-pierre-de-chartreuse',
    name: 'Saint-Pierre-de-Chartreuse / Le Planolet / Saint-Hugues',
    at: 'à Saint-Pierre-de-Chartreuse',
    massif: 'Chartreuse',
    group: 'proche',
    practices: N,
    alt: { low: 900, high: 1300 },
    nordicAlt: 1000,
    coords: { lat: 45.342, lon: 5.815 },
    // Saint-Hugues, en face du foyer nordique
    parking: { lat: 45.32358, lon: 5.80665 },
    driveMin: { grenoble: 45, praz: 110 },
    // Saint-Pierre – Les Égaux (950 m) et la Nivôse du col de Porte (1 325 m).
    weatherPosts: [
      { id: '38442008', dept: '38' },
      { id: '38472403', dept: '38' },
    ],
    bera: { id: 7, name: 'Chartreuse' },
    links: {
      site: 'https://ski-alpin-chartreuse.com/',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/saint-pierre-de-chartreuse/384421',
    },
    skiradarId: 'le-planolet',
    skipassSlug: 'Saint-Pierre-de-Chartreuse',
    note: 'Domaine alpin très réduit ; téléskis aux Essarts, au Planolet et aux Égaux. Surtout après une grosse chute.',
    enabled: true,
  },
  {
    id: 'villard-correncon',
    name: 'Villard-de-Lans / Corrençon',
    at: 'à Villard-de-Lans',
    massif: 'Vercors',
    group: 'proche',
    practices: AN,
    alt: { low: 1050, high: 2050 },
    nordicAlt: 1250,
    coords: { lat: 45.045, lon: 5.555 },
    // Parking Cote 2000 P1
    parking: { lat: 45.04591, lon: 5.55854 },
    driveMin: { grenoble: 50, praz: 145 },
    // Villard-de-Lans (1 027 m) et la Nivôse du Gua (1 646 m).
    weatherPosts: [
      { id: '38548001', dept: '38' },
      { id: '38187400', dept: '38' },
    ],
    bera: { id: 14, name: 'Vercors' },
    links: {
      site: 'https://www.villarddelans-correnconenvercors.com/',
      webcams:
        'https://www.villarddelans-correnconenvercors.com/live/webcams-2/',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/villard-de-lans/385481',
    },
    skiradarId: 'villard-de-lans',
    skipassSlug: 'villard-de-lans',
    note: 'Grand domaine familial, versants nord. Fond du Haut-Vercors à Corrençon, avec accès aux Hauts-Plateaux.',
    enabled: true,
  },
  {
    id: 'autrans-meaudre',
    name: 'Autrans-Méaudre',
    at: 'à Autrans-Méaudre',
    massif: 'Vercors',
    group: 'proche',
    practices: N,
    alt: { low: 1000, high: 1700 },
    nordicAlt: 1200,
    coords: { lat: 45.175, lon: 5.542 },
    // Centre nordique d'Autrans
    parking: { lat: 45.17625, lon: 5.5395 },
    driveMin: { grenoble: 50, praz: 140 },
    // Autrans (1 069 m) et Villard-de-Lans (1 027 m, hauteur de neige).
    weatherPosts: [
      { id: '38021001', dept: '38' },
      { id: '38548001', dept: '38' },
    ],
    bera: { id: 14, name: 'Vercors' },
    links: {
      site: 'https://station.autrans-meaudre.fr/fr/',
      webcams: 'https://station.autrans-meaudre.fr/fr/webcams/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/autrans/380211',
    },
    skiradarId: 'autrans-meaudre-en-vercors',
    skipassSlug: 'autrans',
    note: 'L’un des plus grands domaines de fond des Alpes du Nord. Petit domaine alpin, enneigement aléatoire.',
    enabled: true,
  },
  {
    id: 'les-7-laux',
    name: 'Les 7 Laux',
    at: 'aux 7 Laux',
    massif: 'Belledonne',
    group: 'proche',
    practices: A,
    alt: { low: 1350, high: 2400 },
    coords: { lat: 45.257, lon: 5.993 },
    // Parking journée de Prapoutel
    parking: { lat: 45.25731, lon: 5.99604 },
    access: [
      {
        name: 'Pipay',
        lat: 45.2658,
        lon: 6.0158,
        // Parking Pipay
        parking: { lat: 45.26582, lon: 6.01523 },
      },
      {
        name: 'Le Pleynet',
        lat: 45.2723,
        lon: 6.0556,
        // Le Pleynet, au bout de la route du Haut Bréda
        parking: { lat: 45.27108, lon: 6.05531 },
      },
    ],
    driveMin: { grenoble: 60, praz: 90 },
    // Pipay (1 578 m) et la Nivôse de l'Aigleton (2 240 m).
    weatherPosts: [
      { id: '38504002', dept: '38' },
      { id: '38005402', dept: '38' },
    ],
    bera: { id: 8, name: 'Belledonne' },
    links: {
      site: 'https://www.les7laux.com/hiver/',
      webcams: 'https://www.les7laux.com/pratique/webcams/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/les-7-laux/380021',
    },
    skiradarId: 'prapoutel',
    skipassSlug: 'les-sept-laux',
    opensOn: '2026-12-19',
    note: 'Domaine de Belledonne monté jusqu’à 2 400 m, bien enneigé pour une station à une heure de Grenoble.',
    enabled: true,
  },
  {
    id: 'collet-d-allevard',
    name: 'Le Collet d’Allevard',
    at: 'au Collet d’Allevard',
    massif: 'Belledonne',
    group: 'proche',
    practices: A,
    alt: { low: 1450, high: 2100 },
    coords: { lat: 45.393, lon: 6.117 },
    // Parking du Super Collet
    parking: { lat: 45.39395, lon: 6.12825 },
    driveMin: { grenoble: 60, praz: 105 },
    // Pipay (1 578 m, à 16 km) et la Nivôse de l'Aigleton (2 240 m).
    weatherPosts: [
      { id: '38504002', dept: '38' },
      { id: '38005402', dept: '38' },
    ],
    bera: { id: 8, name: 'Belledonne' },
    links: {
      site: 'https://www.lecollet.com/hiver/',
      webcams: 'https://www.lecollet.com/hiver/la-station/webcams/',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/le-collet-d-allevard/380061',
    },
    skiradarId: 'le-collet-d-allevard',
    skipassSlug: 'le-collet-d-allevard',
    note: '35 km de pistes. Grand domaine de ski de nuit, 8 soirées cet hiver.',
    enabled: true,
  },
  {
    id: 'alpe-du-grand-serre',
    name: 'Alpe du Grand Serre',
    at: 'à l’Alpe du Grand Serre',
    massif: 'Matheysine / Taillefer',
    group: 'proche',
    practices: A,
    alt: { low: 1367, high: 2184 },
    nordicAlt: 1400,
    coords: { lat: 45.026, lon: 5.861 },
    // La Blache, au bord de la D114
    parking: { lat: 45.02357, lon: 5.86245 },
    driveMin: { grenoble: 60, praz: 130 },
    // Chamrousse (1 730 m, à 11 km) et Lavaldens (1 070 m).
    weatherPosts: [
      { id: '38567002', dept: '38' },
      { id: '38207001', dept: '38' },
    ],
    bera: { id: 15, name: 'Oisans' },
    links: {
      site: 'https://www.matheysine-tourisme.com/fr/alpedugrandserre/',
      webcams:
        'https://www.matheysine-tourisme.com/fr/alpedugrandserre/webcams/',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/alpe-du-grand-serre/382641',
    },
    skiradarId: 'alpe-du-grand-serre',
    skipassSlug: 'alpe-du-grand-serre',
    note: '~20 km de fond en forêt.',
    enabled: true,
  },
  {
    id: 'gresse-en-vercors',
    name: 'Gresse-en-Vercors',
    at: 'à Gresse-en-Vercors',
    massif: 'Vercors sud',
    group: 'proche',
    practices: A,
    alt: { low: 1250, high: 1750 },
    coords: { lat: 44.895, lon: 5.553 },
    // Parking du Grand Veymont (parking de la station de ski)
    parking: { lat: 44.89299, lon: 5.54926 },
    driveMin: { grenoble: 60, praz: 130 },
    // Gresse (1 220 m) et la Nivôse du Gua (1 646 m).
    weatherPosts: [
      { id: '38186001', dept: '38' },
      { id: '38187400', dept: '38' },
    ],
    bera: { id: 14, name: 'Vercors' },
    links: {
      site: 'https://gresse-en-vercors.fr/',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/gresse-en-vercors/381861',
    },
    skiradarId: 'gresse-en-vercors',
    skipassSlug: 'Gresse-en-Vercors',
    note: 'Petite station tranquille.',
    enabled: true,
  },
  {
    id: 'desert-d-entremont',
    name: 'Le Désert d’Entremont',
    at: 'au Désert d’Entremont',
    massif: 'Chartreuse',
    group: 'proche',
    practices: N,
    alt: { low: 1000, high: 1300 },
    nordicAlt: 1150,
    coords: { lat: 45.432, lon: 5.853 },
    // Parking du Foyer de fond, Le Désert d'Entremont
    parking: { lat: 45.46622, lon: 5.86294 },
    driveMin: { grenoble: 60, praz: 115 },
    // Entremont-le-Vieux (1 059 m) et la Nivôse du col de Porte (1 325 m).
    weatherPosts: [
      { id: '73107001', dept: '73' },
      { id: '38472403', dept: '38' },
    ],
    bera: { id: 7, name: 'Chartreuse' },
    links: {
      site: 'https://www.entremonts.fr/',
      webcams:
        'https://www.chartreuse-tourisme.com/toutes-les-webcams/webcams-desert-entremont/',
    },
    skiradarId: 'le-desert-d-entremont',
    skipassSlug: 'Le-Desert-d-Entremont',
    note: 'Joli site de fond, mais bas.',
    enabled: true,
  },
  {
    id: 'le-barioz',
    name: 'Le Barioz',
    at: 'au Barioz',
    massif: 'Belledonne',
    group: 'proche',
    practices: N,
    alt: { low: 1050, high: 1400 },
    nordicAlt: 1300,
    coords: { lat: 45.325, lon: 6.04 },
    // Parking du Foyer de Fond du Barioz
    parking: { lat: 45.32495, lon: 6.04712 },
    driveMin: { grenoble: 60, praz: 120 },
    // Pipay (1 578 m) et la Nivôse de l'Aigleton (2 240 m).
    weatherPosts: [
      { id: '38504002', dept: '38' },
      { id: '38005402', dept: '38' },
    ],
    bera: { id: 8, name: 'Belledonne' },
    links: {
      site: 'https://www.barioz.fr/',
    },
    skiradarId: 'barioz',
    note: 'Petit site de fond en balcon sur le Grésivaudan.',
    enabled: true,
  },
  {
    id: 'les-2-alpes',
    name: 'Les 2 Alpes',
    at: 'aux 2 Alpes',
    massif: 'Oisans',
    group: 'proche',
    practices: A,
    alt: { low: 1300, high: 3600 },
    coords: { lat: 45.007, lon: 6.122 },
    // Parking des Glaciers
    parking: { lat: 45.02089, lon: 6.12397 },
    access: [
      {
        name: 'Venosc (télécabine)',
        lat: 44.9902,
        lon: 6.116,
        liftMin: 20,
        // Parking de la télécabine de Venosc
        parking: { lat: 44.98684, lon: 6.11608 },
      },
    ],
    driveMin: { grenoble: 75, praz: 160 },
    // Alpe d'Huez (1 860 m, à 9 km) et la Nivôse des Écrins (2 970 m).
    weatherPosts: [
      { id: '38191002', dept: '38' },
      { id: '38375402', dept: '38' },
    ],
    bera: { id: 15, name: 'Oisans' },
    links: {
      site: 'https://www.les2alpes.com/hiver/',
      webcams: 'https://www.les2alpes.com/hiver/live/webcams/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/les-2-alpes/382531',
    },
    skiradarId: 'les-deux-alpes',
    skipassSlug: 'les-deux-alpes',
    note: 'Glacier : neige assurée.',
    enabled: true,
  },
  {
    id: 'alpe-d-huez',
    name: 'Alpe d’Huez / Oz-Vaujany',
    at: 'à l’Alpe d’Huez',
    massif: 'Oisans',
    group: 'proche',
    practices: A,
    alt: { low: 1100, high: 3330 },
    coords: { lat: 45.092, lon: 6.068 },
    // Parking extérieur des Bergers
    parking: { lat: 45.08893, lon: 6.07607 },
    access: [
      {
        name: 'Oz-en-Oisans',
        lat: 45.1406,
        lon: 6.0516,
        // Parking Poutran
        parking: { lat: 45.12785, lon: 6.0702 },
      },
      {
        name: 'Vaujany',
        lat: 45.1576,
        lon: 6.0784,
        // Route de la Drayre, sous l'ascenseur incliné
        parking: { lat: 45.15668, lon: 6.07855 },
      },
    ],
    driveMin: { grenoble: 80, praz: 155 },
    // Alpe d'Huez (1 860 m) et la Nivôse des Écrins (2 970 m, à 25 km).
    weatherPosts: [
      { id: '38191002', dept: '38' },
      { id: '38375402', dept: '38' },
    ],
    bera: { id: 12, name: 'Grandes-Rousses' },
    links: {
      site: 'https://www.alpedhuez.com/fr/',
      webcams: 'https://www.alpedhuez.com/fr/webcams/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/alpe-d-huez/381911',
    },
    skiradarId: 'alpe-d-huez',
    skipassSlug: 'alpe-d-huez',
    note: 'Très grand domaine qui monte à 3 330 m, neige fiable en altitude, à environ 1 h 20 de Grenoble.',
    enabled: true,
  },
  {
    id: 'la-grave',
    name: 'La Grave',
    at: 'à La Grave',
    massif: 'Écrins',
    group: 'loin',
    practices: ['powder'],
    alt: { low: 1450, high: 3550 },
    coords: { lat: 45.045, lon: 6.306 },
    // Parking du téléphérique des Glaciers de la Meije
    parking: { lat: 45.04472, lon: 6.30346 },
    driveMin: { grenoble: 90, praz: 165 },
    // Villar-d'Arène (1 665 m) et la Nivôse de la Meije (3 093 m).
    weatherPosts: [
      { id: '05181002', dept: '05' },
      { id: '05063402', dept: '05' },
    ],
    bera: { id: 16, name: 'Pelvoux' },
    links: {
      site: 'https://la-grave.com/',
    },
    skiradarId: 'la-grave',
    skipassSlug: 'la-grave',
    note: 'Haute montagne et hors-piste, pour skieurs confirmés. Route du Lautaret (fermetures possibles).',
    enabled: true,
  },
  {
    id: 'les-saisies',
    name: 'Les Saisies',
    at: 'aux Saisies',
    massif: 'Beaufortain (Espace Diamant)',
    group: 'loin',
    practices: AN,
    alt: { low: 1150, high: 2070 },
    nordicAlt: 1650,
    coords: { lat: 45.758, lon: 6.537 },
    // Parking du Signal
    parking: { lat: 45.76157, lon: 6.53304 },
    driveMin: { grenoble: 105, praz: 25 },
    // Col des Saisies (1 614 m) et la Nivôse de la Grande Parei (2 260 m).
    weatherPosts: [
      { id: '73132003', dept: '73' },
      { id: '73093001', dept: '73' },
    ],
    bera: { id: 5, name: 'Beaufortain' },
    links: {
      site: 'https://www.lessaisies.com/',
      webcams: 'https://www.lessaisies.com/webcams/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/les-saisies/731321',
    },
    skiradarId: 'les-saisies',
    skipassSlug: 'les-saisies',
    note: 'Très enneigé, grand domaine de fond. Relié à Praz-sur-Arly par l’Espace Diamant.',
    enabled: true,
  },
  {
    id: 'praz-sur-arly',
    name: 'Praz-sur-Arly',
    at: 'à Praz-sur-Arly',
    massif: 'Val d’Arly (Espace Diamant)',
    group: 'appartement',
    practices: A,
    alt: { low: 1036, high: 2070 },
    nordicAlt: 1040,
    coords: { lat: 45.837, lon: 6.572 },
    // Parking du front de neige
    parking: { lat: 45.83412, lon: 6.57015 },
    driveMin: { grenoble: 105, praz: 0 },
    // Combloux (1 183 m) et le Mont d'Arbois (1 833 m).
    weatherPosts: [
      { id: '74083002', dept: '74' },
      { id: '74236002', dept: '74' },
    ],
    seasonPosts: [
      { id: '74173402', dept: '74', reads: ['depth'] },
      { id: '73132003', dept: '73', reads: ['depth', 'precip'] },
    ],
    bera: { id: 5, name: 'Beaufortain' },
    links: {
      site: 'https://www.prazsurarly.com/fr',
      webcams: 'https://www.prazsurarly.com/fr/webcams',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/praz-sur-arly/742151',
    },
    skiradarId: 'domaine-de-praz-sur-arly',
    skipassSlug: 'praz-sur-arly',
    note: 'Village bas, mais forfait Espace Diamant dont les hauts sont bien enneigés. Pour le fond, aller aux Saisies.',
    enabled: true,
  },
  {
    id: 'serre-chevalier',
    name: 'Serre Chevalier',
    at: 'à Serre Chevalier',
    massif: 'Hautes-Alpes (Briançonnais)',
    group: 'loin',
    practices: A,
    alt: { low: 1200, high: 2800 },
    coords: { lat: 44.933, lon: 6.585 },
    // Parking du Pontillas, à Villeneuve
    parking: { lat: 44.94767, lon: 6.55509 },
    access: [
      {
        name: 'Briançon (Prorel)',
        lat: 44.896,
        lon: 6.6314,
        // Parking Prorel 1
        parking: { lat: 44.89636, lon: 6.62976 },
      },
      {
        name: 'Le Monêtier-les-Bains',
        lat: 44.9761,
        lon: 6.5099,
        // Parking des Charmettes
        parking: { lat: 44.97183, lon: 6.51046 },
      },
    ],
    driveMin: { grenoble: 120, praz: 165 },
    // Villar-Saint-Pancrace (1 310 m) et la Nivôse du Galibier (2 559 m).
    weatherPosts: [
      { id: '05183001', dept: '05' },
      { id: '05079402', dept: '05' },
    ],
    bera: { id: 16, name: 'Pelvoux' },
    links: {
      site: 'https://www.serre-chevalier.com/',
      webcams:
        'https://www.serre-chevalier.com/fr/domaine-skiable/webcam-live-serre-chevalier-briancon',
    },
    skiradarId: 'serre-chevalier',
    skipassSlug: 'serre-chevalier',
    note: 'Grand domaine, par le Lautaret (fermetures possibles).',
    enabled: true,
  },
  {
    id: 'val-thorens',
    name: 'Val Thorens / Les Menuires',
    at: 'à Val Thorens',
    massif: 'Vanoise (3 Vallées)',
    group: 'loin',
    practices: A,
    alt: { low: 1450, high: 3230 },
    coords: { lat: 45.298, lon: 6.58 },
    // Parking P4
    parking: { lat: 45.29735, lon: 6.56405 },
    access: [
      {
        name: 'Les Menuires',
        lat: 45.3243,
        lon: 6.5389,
        // La Croisette, au rond-point
        parking: { lat: 45.32433, lon: 6.53697 },
      },
      {
        name: 'Saint-Martin-de-Belleville',
        lat: 45.3798,
        lon: 6.5046,
        // Parking du Cochet
        parking: { lat: 45.37528, lon: 6.50437 },
      },
    ],
    driveMin: { grenoble: 120, praz: 100 },
    // Val Thorens (2 277 m).
    weatherPosts: [{ id: '73257005', dept: '73' }],
    seasonPosts: [{ id: '73257003', dept: '73', reads: ['gust'] }],
    bera: { id: 10, name: 'Vanoise' },
    links: {
      site: 'https://www.valthorens.com/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/les-menuires/732571',
    },
    skiradarId: 'val-thorens',
    skipassSlug: 'val-thorens',
    note: 'Station la plus haute d’Europe.',
    enabled: true,
  },
  {
    id: 'arcs-la-plagne',
    name: 'Les Arcs / La Plagne',
    at: 'aux Arcs',
    massif: 'Vanoise (Paradiski)',
    group: 'loin',
    practices: A,
    alt: { low: 1200, high: 3250 },
    coords: { lat: 45.572, lon: 6.79 },
    // Arc 1600, extérieur : celui des Villards (1800) est fermé cette saison
    parking: { lat: 45.59675, lon: 6.7937 },
    access: [
      {
        name: 'Bourg-Saint-Maurice (funiculaire)',
        lat: 45.6138,
        lon: 6.7731,
        liftMin: 10,
        // Bourg Saint Maurice - Funiculaire (P4)
        parking: { lat: 45.61398, lon: 6.77455 },
      },
      {
        name: 'Montchavin',
        lat: 45.5599,
        lon: 6.7366,
        // Entrée de Montchavin, rue Pierra Menta
        parking: { lat: 45.56076, lon: 6.73396 },
      },
      {
        name: 'Plagne Centre',
        lat: 45.5059,
        lon: 6.6744,
        // Parking couvert Le Boulevard
        parking: { lat: 45.50711, lon: 6.67836 },
      },
      {
        name: 'Champagny (télécabine)',
        lat: 45.4552,
        lon: 6.6942,
        // Parking de la télécabine (couvert, 3 niveaux)
        parking: { lat: 45.45547, lon: 6.69258 },
      },
    ],
    driveMin: { grenoble: 120, praz: 110 },
    // La Plagne (2 120 m) et la Nivôse de la Grande Parei (2 260 m).
    weatherPosts: [
      { id: '73150004', dept: '73' },
      { id: '73093001', dept: '73' },
    ],
    bera: { id: 6, name: 'Haute-Tarentaise' },
    links: {
      site: 'https://www.lesarcs.com/fr',
      webcams: 'https://www.lesarcs.com/fr/webcams',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/la-plagne/731501',
    },
    skiradarId: 'les-arcs',
    skipassSlug: 'les-arcs',
    note: 'Très grand domaine, neige fiable en altitude. Champagny, dans la vallée voisine, y donne accès par télécabine.',
    enabled: true,
  },
  {
    id: 'nevache',
    name: 'Névache / vallée de la Clarée',
    at: 'à Névache',
    massif: 'Hautes-Alpes (Briançonnais)',
    group: 'loin',
    practices: N,
    alt: { low: 1600, high: 1800 },
    nordicAlt: 1650,
    coords: { lat: 45.019, lon: 6.605 },
    // Parking de Greissan (Roubion)
    parking: { lat: 45.01723, lon: 6.63215 },
    driveMin: { grenoble: 120, praz: 180 },
    // Cervières (1 614 m, à 19 km) et la Nivôse du Galibier (2 559 m).
    weatherPosts: [
      { id: '05027001', dept: '05' },
      { id: '05079402', dept: '05' },
    ],
    bera: { id: 13, name: 'Thabor' },
    note: 'Magnifique, neige qui tient bien.',
    enabled: true,
  },
  {
    id: 'le-grand-bornand',
    name: 'Le Grand-Bornand / Chinaillon',
    at: 'au Grand-Bornand',
    massif: 'Aravis',
    group: 'loin',
    practices: AN,
    alt: { low: 1000, high: 2100 },
    nordicAlt: 1100,
    coords: { lat: 45.972, lon: 6.455 },
    // Parking de la Floria, au Chinaillon
    parking: { lat: 45.97371, lon: 6.45698 },
    driveMin: { grenoble: 120, praz: 55 },
    // Le Grand-Bornand (1 430 m) et Flaine (1 611 m).
    weatherPosts: [
      { id: '74136005', dept: '74' },
      { id: '74014004', dept: '74' },
    ],
    bera: { id: 2, name: 'Aravis' },
    links: {
      site: 'https://www.legrandbornand.com/',
      webcams: 'https://www.legrandbornand.com/webcams/',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/le-grand-bornand/741361',
    },
    skiradarId: 'le-grand-bornand',
    skipassSlug: 'le-grand-bornand',
    note: 'Région très arrosée.',
    enabled: true,
  },
  {
    id: 'montgenevre',
    name: 'Montgenèvre',
    at: 'à Montgenèvre',
    massif: 'Hautes-Alpes (Voie Lactée)',
    group: 'loin',
    practices: A,
    alt: { low: 1860, high: 2700 },
    nordicAlt: 1860,
    coords: { lat: 44.931, lon: 6.724 },
    // Parking du Chalvet
    parking: { lat: 44.93203, lon: 6.72659 },
    driveMin: { grenoble: 150, praz: 145 },
    // Cervières (1 614 m) et Arvieux (1 825 m).
    weatherPosts: [
      { id: '05027001', dept: '05' },
      { id: '05007003', dept: '05' },
    ],
    bera: { id: 13, name: 'Thabor' },
    links: {
      site: 'https://montgenevre.com/',
      webcams: 'https://montgenevre.com/hiver/en-direct/webcams-montgenevre',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/montgenevre/050851',
    },
    skiradarId: 'montgenevre',
    skipassSlug: 'montgenevre',
    note: 'Profite des retours d’est venus d’Italie : souvent excellent quand le nord manque de neige.',
    enabled: true,
  },
  {
    id: 'tignes-val-d-isere',
    name: 'Tignes / Val d’Isère',
    at: 'à Tignes',
    massif: 'Vanoise (Haute-Tarentaise)',
    group: 'loin',
    practices: A,
    alt: { low: 1550, high: 3450 },
    coords: { lat: 45.468, lon: 6.906 },
    // Parking Lac 3
    parking: { lat: 45.46941, lon: 6.90745 },
    access: [
      {
        name: 'Tignes-les-Brévières',
        lat: 45.5106,
        lon: 6.9191,
        // Parking sud des Brévières (allée du Géant)
        parking: { lat: 45.50644, lon: 6.92248 },
      },
      {
        name: 'Val d’Isère',
        lat: 45.4496,
        lon: 6.9787,
        // P1 - Parking de la Face de Bellevarde
        parking: { lat: 45.44654, lon: 6.97581 },
      },
    ],
    driveMin: { grenoble: 150, praz: 110 },
    // Tignes (2 084 m) et la Nivôse du Chevril (2 559 m).
    weatherPosts: [
      { id: '73296005', dept: '73' },
      { id: '73296406', dept: '73' },
    ],
    bera: { id: 6, name: 'Haute-Tarentaise' },
    links: {
      site: 'https://www.tignes.net/',
      webcams: 'https://www.tignes.net/webcams',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/tignes/732961',
    },
    skiradarId: 'tignes',
    skipassSlug: 'tignes',
    note: 'La neige la plus sûre de toutes.',
    enabled: true,
  },
  {
    id: 'bessans',
    name: 'Bessans',
    at: 'à Bessans',
    massif: 'Haute-Maurienne',
    group: 'loin',
    practices: N,
    alt: { low: 1750, high: 1800 },
    nordicAlt: 1750,
    coords: { lat: 45.32, lon: 6.994 },
    // Parking du Carreley
    parking: { lat: 45.32292, lon: 7.00144 },
    driveMin: { grenoble: 155, praz: 130 },
    // Bessans (1 731 m) et Val-d'Isère (1 850 m).
    weatherPosts: [
      { id: '73040005', dept: '73' },
      { id: '73304005', dept: '73' },
    ],
    bera: { id: 11, name: 'Haute-Maurienne' },
    links: {
      site: 'https://www.bessans.com/',
    },
    skiradarId: 'bessans',
    skipassSlug: 'bessans',
    note: 'Fond de vallée froid : la référence pour la neige de fond.',
    enabled: true,
  },
  {
    id: 'bonneval-val-cenis',
    name: 'Bonneval-sur-Arc / Val Cenis',
    at: 'à Val Cenis',
    massif: 'Haute-Maurienne',
    group: 'loin',
    practices: A,
    alt: { low: 1300, high: 3000 },
    coords: { lat: 45.372, lon: 7.047 },
    // Parking Pierre Fendue
    parking: { lat: 45.37356, lon: 7.05539 },
    access: [
      {
        name: 'Lanslebourg',
        lat: 45.2853,
        lon: 6.8766,
        // Parking de la gendarmerie
        parking: { lat: 45.28571, lon: 6.88354 },
      },
      {
        name: 'Termignon',
        lat: 45.2769,
        lon: 6.8169,
        // Parking Pied de piste (Termignon)
        parking: { lat: 45.27447, lon: 6.81879 },
      },
    ],
    driveMin: { grenoble: 160, praz: 140 },
    // Bessans (1 731 m) et la Nivôse de Bonneval (2 741 m).
    weatherPosts: [
      { id: '73040005', dept: '73' },
      { id: '73040402', dept: '73' },
    ],
    bera: { id: 11, name: 'Haute-Maurienne' },
    links: {
      site: 'https://www.valcenis.com/',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/bonneval-sur-arc/730471',
    },
    skiradarId: 'val-cenis',
    skipassSlug: 'val-cenis',
    note: 'Très enneigées, peu de monde. Route parfois coupée par les avalanches.',
    enabled: true,
  },
  {
    id: 'la-clusaz',
    name: 'La Clusaz',
    at: 'à La Clusaz',
    massif: 'Aravis',
    group: 'loin',
    practices: AN,
    alt: { low: 1100, high: 2600 },
    nordicAlt: 1450,
    coords: { lat: 45.904, lon: 6.424 },
    // Parking des Chenons, télécabines de Balme et du Fernuy
    parking: { lat: 45.91083, lon: 6.46625 },
    driveMin: { grenoble: 105, praz: 35 },
    driveEstimated: true,
    // Le Grand-Bornand (1 430 m, à 9 km) et Flaine (1 611 m).
    weatherPosts: [
      { id: '74136005', dept: '74' },
      { id: '74014004', dept: '74' },
    ],
    bera: { id: 2, name: 'Aravis' },
    links: {
      site: 'https://www.laclusaz.com/',
      webcams: 'https://www.laclusaz.com/webcams/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/la-clusaz/740801',
    },
    skiradarId: 'la-clusaz',
    skipassSlug: 'la-clusaz',
    note: 'Grand domaine des Aravis sur cinq massifs ; fond réputé au plateau des Confins.',
    enabled: true,
  },
  {
    id: 'megeve-saint-gervais',
    name: 'Megève / Saint-Gervais / Combloux',
    at: 'à Megève',
    massif: 'Mont-Blanc (Évasion Mont-Blanc)',
    group: 'loin',
    practices: A,
    alt: { low: 1100, high: 2350 },
    coords: { lat: 45.857, lon: 6.617 },
    // Parking de la Princesse, à Demi-Quartier
    parking: { lat: 45.88132, lon: 6.64148 },
    access: [
      {
        name: 'Saint-Gervais (télécabine)',
        lat: 45.8929,
        lon: 6.7113,
        liftMin: 15,
        // Parking aérien du Châtelet - Télécabine Saint-Gervais
        parking: { lat: 45.89081, lon: 6.70674 },
      },
      {
        name: 'Combloux',
        lat: 45.8949,
        lon: 6.6448,
        // Parking des Brons
        parking: { lat: 45.89357, lon: 6.62381 },
      },
    ],
    driveMin: { grenoble: 90, praz: 10 },
    driveEstimated: true,
    // Combloux (1 183 m) et le Mont d'Arbois (1 833 m).
    weatherPosts: [
      { id: '74083002', dept: '74' },
      { id: '74236002', dept: '74' },
    ],
    seasonPosts: [
      { id: '74173402', dept: '74', reads: ['depth'] },
      { id: '73132003', dept: '73', reads: ['depth', 'precip'] },
    ],
    bera: { id: 3, name: 'Mont-Blanc' },
    links: {
      site: 'https://www.megeve-tourisme.fr/',
      webcams:
        'https://www.megeve-tourisme.fr/informations-pratiques/infos-live/webcams/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/megeve/741731',
    },
    skiradarId: 'megeve',
    skipassSlug: 'megeve',
    note: 'Domaine Évasion Mont-Blanc, skis en forêt face au mont Blanc. Altitude modeste.',
    enabled: true,
  },
  {
    id: 'chamonix',
    name: 'Chamonix (Brévent-Flégère, Grands Montets, Balme)',
    at: 'à Chamonix',
    massif: 'Mont-Blanc',
    group: 'loin',
    practices: A,
    alt: { low: 1035, high: 3275 },
    coords: { lat: 45.924, lon: 6.87 },
    // Parking du Brévent
    parking: { lat: 45.92422, lon: 6.86266 },
    access: [
      {
        name: 'Les Houches',
        lat: 45.8915,
        lon: 6.7991,
        // Parking de Bellevue
        parking: { lat: 45.88939, lon: 6.78918 },
      },
      {
        name: 'Argentière',
        lat: 45.9838,
        lon: 6.9299,
        // Parking des Grands Montets
        parking: { lat: 45.97852, lon: 6.92516 },
      },
    ],
    driveMin: { grenoble: 125, praz: 45 },
    driveEstimated: true,
    // Chamonix (1 042 m) et la Nivôse des Aiguilles Rouges (2 365 m).
    weatherPosts: [
      { id: '74056001', dept: '74' },
      { id: '74056405', dept: '74' },
    ],
    bera: { id: 3, name: 'Mont-Blanc' },
    links: {
      site: 'https://www.chamonix.com/',
      webcams: 'https://www.chamonix.com/webcams',
    },
    skiradarId: 'chamonix',
    skipassSlug: 'chamonix',
    note: 'Plusieurs domaines séparés dans la vallée ; haute montagne et hors-piste aux Grands Montets.',
    enabled: true,
  },
  {
    id: 'les-contamines',
    name: 'Les Contamines-Montjoie',
    at: 'aux Contamines',
    massif: 'Mont-Blanc',
    group: 'loin',
    practices: AN,
    alt: { low: 1164, high: 2487 },
    nordicAlt: 1200,
    coords: { lat: 45.822, lon: 6.727 },
    // Parking de la télécabine de la Gorge
    parking: { lat: 45.80066, lon: 6.72098 },
    driveMin: { grenoble: 110, praz: 30 },
    driveEstimated: true,
    // Combloux (1 183 m) et le Mont d'Arbois (1 833 m).
    weatherPosts: [
      { id: '74083002', dept: '74' },
      { id: '74236002', dept: '74' },
    ],
    seasonPosts: [
      { id: '74173402', dept: '74', reads: ['depth'] },
      { id: '74085406', dept: '74', reads: ['depth'] },
      { id: '73132003', dept: '73', reads: ['depth', 'precip'] },
    ],
    bera: { id: 3, name: 'Mont-Blanc' },
    links: {
      site: 'https://www.lescontamines.com/hiver',
      webcams:
        'https://www.lescontamines.com/hiver/decouvrir/la-station/webcams',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/les-contamines-montjoie/740851',
    },
    skiradarId: 'les-contamines',
    skipassSlug: 'les-contamines-montjoie',
    note: 'Réputée pour son enneigement. Domaine nordique en fond de vallée, avec stade de biathlon.',
    enabled: true,
  },
  {
    id: 'grand-massif',
    name: 'Grand Massif (Flaine / Les Carroz / Samoëns)',
    at: 'à Flaine',
    massif: 'Haut-Giffre (Grand Massif)',
    group: 'loin',
    practices: A,
    alt: { low: 1100, high: 2480 },
    coords: { lat: 46.006, lon: 6.69 },
    // Parking P1 (Flaine Front de Neige)
    parking: { lat: 46.00439, lon: 6.69025 },
    access: [
      {
        name: 'Les Carroz',
        lat: 46.0255,
        lon: 6.6384,
        // Parking jour Télécabine (Kédeuze)
        parking: { lat: 46.02522, lon: 6.64564 },
      },
      {
        name: 'Samoëns',
        lat: 46.0834,
        lon: 6.7269,
        liftMin: 15,
        // Parking du Grand Massif Express
        parking: { lat: 46.07687, lon: 6.72265 },
      },
      {
        name: 'Morillon',
        lat: 46.0838,
        lon: 6.6773,
        liftMin: 10,
        // Parking de la Télécabine Morillon village
        parking: { lat: 46.08284, lon: 6.68138 },
      },
    ],
    driveMin: { grenoble: 145, praz: 70 },
    driveEstimated: true,
    // Flaine (1 611 m) et Les Carroz (1 151 m).
    weatherPosts: [
      { id: '74014004', dept: '74' },
      { id: '74014002', dept: '74' },
    ],
    seasonPosts: [
      { id: '74136005', dept: '74', reads: ['gust'] },
      { id: '74056405', dept: '74', reads: ['gust'] },
    ],
    bera: { id: 1, name: 'Chablais' },
    links: {
      site: 'https://www.grand-massif.com/',
      webcams: 'https://www.grand-massif.com/webcams/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/flaine/740141',
    },
    skiradarId: 'flaine',
    skipassSlug: 'flaine',
    note: 'Grand domaine relié ; la cuvette de Flaine garde bien la neige.',
    enabled: true,
  },
  {
    id: 'portes-du-soleil',
    name: 'Portes du Soleil (Avoriaz / Morzine / Les Gets)',
    at: 'à Avoriaz',
    massif: 'Chablais (Portes du Soleil)',
    group: 'loin',
    practices: A,
    alt: { low: 1000, high: 2275 },
    coords: { lat: 46.19, lon: 6.775 },
    // Parking extérieur d'Avoriaz (la Carrière)
    parking: { lat: 46.19675, lon: 6.76805 },
    access: [
      {
        name: 'Morzine',
        lat: 46.18,
        lon: 6.7091,
        // Parking du Pleney, devant l'entrée des voitures
        parking: { lat: 46.18066, lon: 6.7006 },
      },
      {
        name: 'Les Gets',
        lat: 46.1551,
        lon: 6.6633,
        // Parking des Perrières
        parking: { lat: 46.1496, lon: 6.65775 },
      },
    ],
    driveMin: { grenoble: 170, praz: 100 },
    driveEstimated: true,
    // Châtel (1 155 m) et Samoëns (785 m).
    weatherPosts: [
      { id: '74063002', dept: '74' },
      { id: '74258002', dept: '74' },
    ],
    seasonPosts: [
      { id: '74063405', dept: '74', reads: ['depth'] },
      { id: '74191406', dept: '74', reads: ['depth'] },
      { id: '74191003', dept: '74', reads: ['gust'] },
    ],
    bera: { id: 1, name: 'Chablais' },
    links: {
      site: 'https://www.avoriaz.com/',
      webcams: 'https://www.avoriaz.com/webcam/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/avoriaz/741911',
    },
    skiradarId: 'avoriaz',
    skipassSlug: 'avoriaz',
    note: 'Très grand domaine franco-suisse, très arrosé mais peu élevé hors Avoriaz.',
    enabled: true,
  },
  {
    id: 'courchevel',
    name: 'Courchevel',
    at: 'à Courchevel',
    massif: 'Vanoise (3 Vallées)',
    group: 'loin',
    practices: A,
    alt: { low: 1300, high: 2738 },
    coords: { lat: 45.415, lon: 6.634 },
    // Parking de la Croisette, côté rue
    parking: { lat: 45.4152, lon: 6.63385 },
    access: [
      {
        name: 'Le Praz',
        lat: 45.4316,
        lon: 6.6192,
        // Parking de l'Alpinium
        parking: { lat: 45.43218, lon: 6.61967 },
      },
    ],
    driveMin: { grenoble: 100, praz: 80 },
    driveEstimated: true,
    // La Plagne (2 120 m, à 10 km) et Val Thorens (2 277 m).
    weatherPosts: [
      { id: '73150004', dept: '73' },
      { id: '73257005', dept: '73' },
    ],
    seasonPosts: [{ id: '73257003', dept: '73', reads: ['gust'] }],
    bera: { id: 10, name: 'Vanoise' },
    links: {
      site: 'https://courchevel.com/fr/',
      webcams: 'https://courchevel.com/fr/livecams/webcam/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/courchevel/732271',
    },
    skiradarId: 'courchevel',
    skipassSlug: 'courchevel',
    note: 'Vallée est des 3 Vallées, versants nord qui gardent une neige froide.',
    enabled: true,
  },
  {
    id: 'meribel',
    name: 'Méribel',
    at: 'à Méribel',
    massif: 'Vanoise (3 Vallées)',
    group: 'loin',
    practices: A,
    alt: { low: 1400, high: 2950 },
    coords: { lat: 45.397, lon: 6.566 },
    // Parking des Rhodos (couvert, la Chaudanne)
    parking: { lat: 45.39286, lon: 6.56777 },
    access: [
      {
        name: 'Brides-les-Bains (télécabine)',
        lat: 45.4525,
        lon: 6.5668,
        liftMin: 25,
        // Parking de la promenade des Dorons, près des Thermes
        parking: { lat: 45.45374, lon: 6.56671 },
      },
    ],
    driveMin: { grenoble: 95, praz: 75 },
    driveEstimated: true,
    // Saint-Martin-de-Belleville (1 443 m) et Val Thorens (2 277 m).
    weatherPosts: [
      { id: '73257001', dept: '73' },
      { id: '73257005', dept: '73' },
    ],
    seasonPosts: [{ id: '73257003', dept: '73', reads: ['gust'] }],
    bera: { id: 10, name: 'Vanoise' },
    links: {
      site: 'https://www.meribel.net/',
      webcams: 'https://www.meribel.net/informations-pratiques/webcams/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/meribel/730151',
    },
    skiradarId: 'meribel',
    skipassSlug: 'meribel',
    note: 'Vallée centrale des 3 Vallées.',
    enabled: true,
  },
  {
    id: 'la-rosiere',
    name: 'La Rosière',
    at: 'à La Rosière',
    massif: 'Haute-Tarentaise (Espace San Bernardo)',
    group: 'loin',
    practices: A,
    alt: { low: 1175, high: 2800 },
    coords: { lat: 45.627, lon: 6.85 },
    // Parking du front de neige - Centre station
    parking: { lat: 45.62885, lon: 6.84781 },
    driveMin: { grenoble: 125, praz: 105 },
    driveEstimated: true,
    // Peisey-Nancroix (1 557 m) et la Nivôse de la Grande Parei (2 260 m).
    weatherPosts: [
      { id: '73197002', dept: '73' },
      { id: '73093001', dept: '73' },
    ],
    bera: { id: 6, name: 'Haute-Tarentaise' },
    links: {
      site: 'https://www.larosiere.net/',
    },
    skiradarId: 'la-rosiere',
    skipassSlug: 'la-rosiere',
    note: 'Plein sud mais très enneigée par les retours d’est ; reliée à La Thuile (Italie).',
    enabled: true,
  },
  {
    id: 'valloire-valmeinier',
    name: 'Valloire / Valmeinier',
    at: 'à Valloire',
    massif: 'Maurienne (Galibier-Thabor)',
    group: 'loin',
    practices: A,
    alt: { low: 1430, high: 2600 },
    coords: { lat: 45.165, lon: 6.43 },
    // Parking des Verneys
    parking: { lat: 45.14459, lon: 6.42016 },
    driveMin: { grenoble: 100, praz: 105 },
    driveEstimated: true,
    // Albiez-Montrond (1 633 m) et la Nivôse des Rochilles (2 444 m).
    weatherPosts: [
      { id: '73013002', dept: '73' },
      { id: '73306401', dept: '73' },
    ],
    bera: { id: 13, name: 'Thabor' },
    links: {
      site: 'https://www.valloire.net/',
      webcams: 'https://www.valloire.net/webcams-valloire/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/valloire/733061',
    },
    skiradarId: 'valloire',
    skipassSlug: 'valloire',
    note: 'Domaine Galibier-Thabor. Accès par la Maurienne : le Galibier est fermé l’hiver.',
    enabled: true,
  },
  {
    id: 'les-sybelles',
    name: 'Les Sybelles (La Toussuire / Le Corbier / Saint-Sorlin)',
    at: 'aux Sybelles',
    massif: 'Maurienne (Arves)',
    group: 'loin',
    practices: A,
    alt: { low: 1100, high: 2620 },
    coords: { lat: 45.25, lon: 6.26 },
    // P6 - Parking des Ravières
    parking: { lat: 45.25558, lon: 6.25891 },
    access: [
      {
        name: 'Le Corbier',
        lat: 45.239,
        lon: 6.268,
        // Rond-point des Orgières
        parking: { lat: 45.24255, lon: 6.26707 },
      },
      {
        name: 'Saint-Colomban-des-Villards',
        lat: 45.2938,
        lon: 6.2259,
        // Parking du front de neige, hameau de la Pierre
        parking: { lat: 45.29381, lon: 6.23118 },
      },
    ],
    driveMin: { grenoble: 95, praz: 95 },
    driveEstimated: true,
    // Saint-Sorlin-d'Arves (1 694 m) et Saint-Jean-d'Arves (1 573 m).
    weatherPosts: [
      { id: '73280001', dept: '73' },
      { id: '73242003', dept: '73' },
    ],
    seasonPosts: [{ id: '38005402', dept: '38', reads: ['gust'] }],
    bera: { id: 9, name: 'Maurienne' },
    links: {
      site: 'https://www.sybelles.ski/',
      webcams: 'https://www.sybelles.ski/webcams/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/la-toussuire/731161',
    },
    skiradarId: 'la-toussuire',
    skipassSlug: 'le-corbier',
    note: 'Grand domaine relié de Maurienne, pentes douces et ensoleillées.',
    enabled: true,
  },
  {
    id: 'valmorel',
    name: 'Valmorel',
    at: 'à Valmorel',
    massif: 'Lauzière (Grand Domaine)',
    group: 'loin',
    practices: A,
    alt: { low: 1250, high: 2550 },
    coords: { lat: 45.461, lon: 6.442 },
    // Parking extérieur Lanchettes
    parking: { lat: 45.46335, lon: 6.44165 },
    access: [
      {
        name: 'Saint-François-Longchamp',
        lat: 45.4173,
        lon: 6.3621,
        // Parking extérieur La Lauzière
        parking: { lat: 45.41959, lon: 6.36528 },
      },
    ],
    driveMin: { grenoble: 90, praz: 70 },
    driveEstimated: true,
    // Saint-Jean-de-Belleville (1 150 m) et Saint-Martin-de-Belleville (1 443 m).
    weatherPosts: [
      { id: '73244001', dept: '73' },
      { id: '73257001', dept: '73' },
    ],
    seasonPosts: [{ id: '73257003', dept: '73', reads: ['gust'] }],
    bera: { id: 10, name: 'Vanoise' },
    links: {
      site: 'https://www.valmorel.com/',
      webcams: 'https://www.valmorel.com/webcams/',
    },
    skiradarId: 'valmorel',
    skipassSlug: 'valmorel',
    note: 'Première grande station de Tarentaise en venant de Chambéry.',
    enabled: true,
  },
  {
    id: 'areches-beaufort',
    name: 'Arêches-Beaufort',
    at: 'à Arêches-Beaufort',
    massif: 'Beaufortain',
    group: 'loin',
    practices: A,
    alt: { low: 1080, high: 2300 },
    coords: { lat: 45.687, lon: 6.568 },
    // Parking de la Serraz
    parking: { lat: 45.6841, lon: 6.56299 },
    driveMin: { grenoble: 90, praz: 60 },
    driveEstimated: true,
    // Beaufort (1 036 m) et le col des Saisies (1 614 m).
    weatherPosts: [
      { id: '73034002', dept: '73' },
      { id: '73132003', dept: '73' },
    ],
    bera: { id: 5, name: 'Beaufortain' },
    links: {
      site: 'https://www.areches-beaufort.com/',
      webcams: 'https://www.areches-beaufort.com/pratique/webcams/',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/areches-beaufort/730341',
    },
    skiradarId: 'areches-beaufort',
    skipassSlug: 'areches-beaufort',
    note: 'Petite station très enneigée, réputée pour le hors-piste et le ski de randonnée.',
    enabled: true,
  },
  {
    id: 'vars-risoul',
    name: 'Vars / Risoul (Forêt Blanche)',
    at: 'à Vars',
    massif: 'Hautes-Alpes (Embrunais)',
    group: 'loin',
    practices: A,
    alt: { low: 1650, high: 2750 },
    coords: { lat: 44.575, lon: 6.68 },
    // P1 Le Chagne et La Mayt
    parking: { lat: 44.57881, lon: 6.68387 },
    access: [
      {
        name: 'Risoul 1850',
        lat: 44.6229,
        lon: 6.6358,
        // Parking gratuit Pélinche
        parking: { lat: 44.62366, lon: 6.63048 },
      },
    ],
    driveMin: { grenoble: 200, praz: 225 },
    driveEstimated: true,
    // Les Orres (1 457 m) et la Nivôse du Parpaillon (2 545 m).
    weatherPosts: [
      { id: '05098001', dept: '05' },
      { id: '05044400', dept: '05' },
    ],
    bera: { id: 20, name: 'Embrunais-Parpaillon' },
    links: {
      site: 'https://www.vars.com/fr/',
      webcams: 'https://www.vars.com/fr/a-faire-sur-place/infolive/webcam/',
      meteoFrance: 'https://meteofrance.com/meteo-montagne/vars/051771',
    },
    skiradarId: 'vars',
    skipassSlug: 'vars',
    note: 'Domaine d’altitude des Alpes du Sud, soleil fréquent et neige froide.',
    enabled: true,
  },
  {
    id: 'orcieres',
    name: 'Orcières Merlette',
    at: 'à Orcières',
    massif: 'Champsaur',
    group: 'loin',
    practices: A,
    alt: { low: 1850, high: 2725 },
    coords: { lat: 44.695, lon: 6.325 },
    // Parking de la Place des Drapeaux (P4)
    parking: { lat: 44.69702, lon: 6.32245 },
    driveMin: { grenoble: 145, praz: 220 },
    driveEstimated: true,
    // Saint-Jean-Saint-Nicolas (1 210 m) et la Nivôse d'Orcières (2 280 m).
    weatherPosts: [
      { id: '05145002', dept: '05' },
      { id: '05096404', dept: '05' },
    ],
    bera: { id: 19, name: 'Champsaur' },
    links: {
      site: 'https://www.orcieres.com/',
      webcams: 'https://www.orcieres.com/live/webcams/',
    },
    skiradarId: 'orcieres-merlette-1850',
    skipassSlug: 'orcieres-merlette',
    note: 'Station haute du Champsaur, plein sud.',
    enabled: true,
  },
  {
    id: 'puy-saint-vincent',
    name: 'Puy-Saint-Vincent',
    at: 'à Puy-Saint-Vincent',
    massif: 'Écrins (Pelvoux)',
    group: 'loin',
    practices: A,
    alt: { low: 1400, high: 2750 },
    coords: { lat: 44.82, lon: 6.485 },
    // Parking des Sagnes, à 1400
    parking: { lat: 44.82482, lon: 6.49821 },
    driveMin: { grenoble: 170, praz: 195 },
    driveEstimated: true,
    // Puy-Saint-Vincent (1 388 m) et la Nivôse d'Orcières (2 280 m, à 16 km).
    weatherPosts: [
      { id: '05110001', dept: '05' },
      { id: '05096404', dept: '05' },
    ],
    bera: { id: 16, name: 'Pelvoux' },
    links: {
      site: 'https://www.puysaintvincent.com/',
      webcams: 'https://www.puysaintvincent.com/webcams/',
    },
    skiradarId: 'puy-saint-vincent',
    skipassSlug: 'puy-saint-vincent',
    note: 'Versant nord à l’ombre des Écrins : neige de bonne tenue.',
    enabled: true,
  },
  {
    id: 'superdevoluy',
    name: 'Superdévoluy / La Joue du Loup',
    at: 'à Superdévoluy',
    massif: 'Dévoluy',
    group: 'loin',
    practices: A,
    alt: { low: 1500, high: 2500 },
    coords: { lat: 44.675, lon: 5.93 },
    // Parking du Pelou
    parking: { lat: 44.6751, lon: 5.93068 },
    driveMin: { grenoble: 110, praz: 185 },
    driveEstimated: true,
    // Agnières-en-Dévoluy (1 244 m) et La Motte – Molines (1 250 m).
    weatherPosts: [
      { id: '05139006', dept: '05' },
      { id: '05090002', dept: '05' },
    ],
    bera: { id: 18, name: 'Dévoluy' },
    links: {
      site: 'https://www.ledevoluy.com/hiver/',
      webcams: 'https://www.ledevoluy.com/hiver/en-live/webcams/',
    },
    skiradarId: 'superdevoluy',
    note: 'Grande station la plus proche de Grenoble vers le sud.',
    enabled: true,
  },
  {
    id: 'la-feclaz',
    name: 'La Féclaz / Le Revard (Savoie Grand Revard)',
    at: 'à La Féclaz',
    massif: 'Bauges',
    group: 'loin',
    practices: N,
    alt: { low: 1300, high: 1550 },
    nordicAlt: 1350,
    coords: { lat: 45.643, lon: 5.985 },
    // Parking de La Forêt
    parking: { lat: 45.64817, lon: 5.98299 },
    driveMin: { grenoble: 70, praz: 95 },
    driveEstimated: true,
    // La Féclaz (1 328 m) et la Nivôse d'Allant (1 684 m).
    weatherPosts: [
      { id: '73098003', dept: '73' },
      { id: '73139401', dept: '73' },
    ],
    bera: { id: 4, name: 'Bauges' },
    links: {
      site: 'https://www.chamberymontagnes.com/savoiegrandrevard/',
      webcams: 'https://www.chamberymontagnes.com/savoiegrandrevard/webcams/',
    },
    skiradarId: 'la-feclaz',
    skipassSlug: 'savoie-grand-revard',
    note: 'Le plus grand domaine de fond de France, sur un plateau à 1 350 m.',
    enabled: true,
  },
  {
    id: 'plateau-des-glieres',
    name: 'Plateau des Glières',
    at: 'au plateau des Glières',
    massif: 'Bornes',
    group: 'loin',
    practices: N,
    alt: { low: 1400, high: 1500 },
    nordicAlt: 1430,
    coords: { lat: 45.965, lon: 6.33 },
    // Parkings Maison du Plateau (centre nordique)
    parking: { lat: 45.96348, lon: 6.32705 },
    driveMin: { grenoble: 115, praz: 100 },
    driveEstimated: true,
    // Le Grand-Bornand (1 430 m, à 11 km) et Le Reposoir (975 m).
    weatherPosts: [
      { id: '74136005', dept: '74' },
      { id: '74221001', dept: '74' },
    ],
    bera: { id: 2, name: 'Aravis' },
    links: {
      site: 'https://www.plateaudesglieres.fr/',
      webcams: 'https://www.plateaudesglieres.fr/webcam',
    },
    note: 'Plateau de fond à 1 430 m, froid et bien enneigé.',
    enabled: true,
  },
  {
    id: 'plateau-de-retord',
    name: 'Plateau de Retord (Les Plans d’Hotonnes)',
    at: 'au plateau de Retord',
    massif: 'Jura sud (Bugey)',
    group: 'loin',
    practices: N,
    alt: { low: 1000, high: 1300 },
    nordicAlt: 1150,
    coords: { lat: 46.039, lon: 5.701 },
    // Parking du stade de biathlon
    parking: { lat: 46.04028, lon: 5.70387 },
    driveMin: { grenoble: 135, praz: 125 },
    driveEstimated: true,
    // Sutrieu (878 m) et La Balme-sur-Cerdon (596 m) : postes bas, à défaut de mieux.
    weatherPosts: [
      { id: '01414001', dept: '01' },
      { id: '01200002', dept: '01' },
    ],
    links: {
      site: 'https://www.plateauderetord.fr/',
    },
    skiradarId: 'les-plans-d-hotonnes',
    skipassSlug: 'Les-Plans-d-Hotonnes',
    note: 'Grand plateau nordique de l’Ain, le plus proche de Lyon. Bas : enneigement irrégulier.',
    enabled: true,
  },
  {
    id: 'pralognan',
    name: 'Pralognan-la-Vanoise',
    at: 'à Pralognan',
    massif: 'Vanoise',
    group: 'loin',
    practices: AN,
    alt: { low: 1410, high: 2355 },
    nordicAlt: 1420,
    coords: { lat: 45.3818, lon: 6.7213 },
    // Parking du Bouquetin
    parking: { lat: 45.38291, lon: 6.71914 },
    driveMin: { grenoble: 110, praz: 80 },
    driveEstimated: true,
    // Saint-Martin-de-Belleville (1 443 m, hauteur de neige) et La Plagne
    // (2 120 m) : pas de poste dans la vallée de Pralognan.
    weatherPosts: [
      { id: '73257001', dept: '73' },
      { id: '73150004', dept: '73' },
    ],
    bera: { id: 10, name: 'Vanoise' },
    links: {
      site: 'https://www.pralognan.com/',
      webcams: 'https://www.pralognan.com/webcams/',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/pralognan-la-vanoise/732061',
    },
    skiradarId: 'pralognan-la-vanoise',
    skipassSlug: 'pralognan-la-vanoise',
    note: 'Village au pied de la Vanoise : petit domaine alpin, fond au fond de la vallée.',
    enabled: true,
  },
  {
    id: 'champagny-le-haut',
    name: 'Champagny-le-Haut',
    at: 'à Champagny-le-Haut',
    massif: 'Vanoise',
    group: 'loin',
    practices: N,
    alt: { low: 1400, high: 1550 },
    nordicAlt: 1450,
    // Fond de la vallée de Champagny, au-dessus du village. L'alpin de
    // Champagny est un accès au domaine des Arcs / La Plagne.
    coords: { lat: 45.4607, lon: 6.7437 },
    // Parking du Bois
    parking: { lat: 45.45879, lon: 6.74398 },
    driveMin: { grenoble: 105, praz: 80 },
    driveEstimated: true,
    // La Plagne (2 120 m, hauteur de neige) et Peisey-Nancroix (1 557 m).
    weatherPosts: [
      { id: '73150004', dept: '73' },
      { id: '73197002', dept: '73' },
    ],
    bera: { id: 10, name: 'Vanoise' },
    links: {
      site: 'https://www.la-plagne.com/champagny-en-vanoise',
      meteoFrance:
        'https://meteofrance.com/meteo-montagne/champagny-en-vanoise/730711',
    },
    skipassSlug: 'champagny-en-vanoise',
    note: 'Domaine de fond au calme, au fond de la vallée de Champagny (1 450 m).',
    enabled: true,
  },
];

export const STATIONS_BY_ID: Record<string, Station> = Object.fromEntries(
  STATIONS.map((station) => [station.id, station]),
);

export const enabledStations = (): Station[] =>
  STATIONS.filter((station) => station.enabled);

const round25 = (value: number): number => Math.round(value / 25) * 25;

/**
 * Altitudes auxquelles la météo est évaluée pour une station. Pour l'alpin,
 * on prend le quart bas et le quart haut du dénivelé plutôt que les extrêmes
 * (le pied de station et le sommet sont peu représentatifs des pistes).
 */
export const stationBands = (
  station: Station,
): Partial<Record<BandId, number>> => {
  const bands: Partial<Record<BandId, number>> = {};
  const isAlpine =
    station.practices.includes('piste') || station.practices.includes('powder');
  if (isAlpine) {
    const range = station.alt.high - station.alt.low;
    bands.low = round25(station.alt.low + 0.25 * range);
    bands.high = round25(station.alt.low + 0.75 * range);
  }
  if (station.practices.includes('nordic')) {
    bands.nordic = station.nordicAlt ?? station.alt.low;
  }
  return bands;
};
