import type { BandId, Origin, Practice } from './types';

export type StationGroup = 'proche' | 'loin' | 'appartement';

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
  /** Coordonnées approximatives, servent à choisir la maille météo */
  coords: { lat: number; lon: number };
  /**
   * Temps de route en minutes. Depuis Grenoble : fournis par l'utilisateur.
   * Depuis Praz : estimations grossières, à affiner.
   */
  driveMin: Record<Origin, number>;
  /**
   * Postes Météo-France proches (numéro de poste et département), dont les
   * relevés horaires réels remplacent le modèle pour les jours passés.
   */
  weatherPosts?: { id: string; dept: string }[];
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
    driveMin: { grenoble: 30, praz: 150 },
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
    note: 'Le site de fond le plus proche, mais bas : à garder pour les lendemains de grosse chute.',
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
    driveMin: { grenoble: 40, praz: 150 },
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
    driveMin: { grenoble: 45, praz: 140 },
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
    note: 'La plus proche des grandes stations. Fond sur le plateau de l’Arselle (~1 600 m), souvent le plus fiable des sites proches.',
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
    driveMin: { grenoble: 45, praz: 130 },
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
    driveMin: { grenoble: 50, praz: 160 },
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
    driveMin: { grenoble: 50, praz: 155 },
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
    driveMin: { grenoble: 60, praz: 110 },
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
    note: 'Bon enneigement pour sa distance.',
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
    driveMin: { grenoble: 60, praz: 100 },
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
    driveMin: { grenoble: 60, praz: 165 },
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
    driveMin: { grenoble: 60, praz: 175 },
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
    driveMin: { grenoble: 60, praz: 110 },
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
    driveMin: { grenoble: 60, praz: 115 },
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
    driveMin: { grenoble: 75, praz: 175 },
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
    driveMin: { grenoble: 80, praz: 175 },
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
    note: 'Proche et très enneigée : le meilleur compromis.',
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
    driveMin: { grenoble: 90, praz: 195 },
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
    driveMin: { grenoble: 105, praz: 35 },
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
    driveMin: { grenoble: 105, praz: 0 },
    // Combloux (1 183 m) et le Mont d'Arbois (1 833 m).
    weatherPosts: [
      { id: '74083002', dept: '74' },
      { id: '74236002', dept: '74' },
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
    driveMin: { grenoble: 120, praz: 215 },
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
    driveMin: { grenoble: 120, praz: 110 },
    // Val Thorens (2 277 m).
    weatherPosts: [{ id: '73257005', dept: '73' }],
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
    driveMin: { grenoble: 120, praz: 85 },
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
    note: 'Très grand domaine, neige fiable en altitude.',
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
    driveMin: { grenoble: 120, praz: 215 },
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
    driveMin: { grenoble: 120, praz: 50 },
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
    driveMin: { grenoble: 150, praz: 195 },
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
    driveMin: { grenoble: 150, praz: 120 },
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
    driveMin: { grenoble: 155, praz: 170 },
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
    driveMin: { grenoble: 160, praz: 175 },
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
