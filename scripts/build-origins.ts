/**
 * Calcule la table des temps de route : de chaque point de départ proposé
 * (mairies des communes de plus de 5 000 habitants, quelques grandes villes,
 * et les stations elles-mêmes) vers le parking de chaque station du catalogue.
 *
 * À lancer à la main quand on ajoute une station ou un départ — les temps de
 * route ne changent pas d'un jour à l'autre. Le résultat est un fichier
 * statique servi avec le site : la page ne déclenche aucun calcul.
 *
 *   pnpm origins            calcule (reprend là où il s'était arrêté)
 *   pnpm origins --check    vérifie que chaque col fermé est bien contourné
 *
 * Itinéraires : serveur public Valhalla d'OpenStreetMap (sans clé), sollicité
 * lentement. Les cols fermés l'hiver sont exclus : le tronçon de route qui passe
 * au col est interdit.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { STATIONS } from '@ou-skier/shared';

const root = path.resolve(import.meta.dirname, '..');
const OUTPUT = path.join(root, 'frontend/src/origins.json');
const CACHE = path.join(root, '.local-data/origins-cache.json');

const VALHALLA = 'https://valhalla1.openstreetmap.de';
const USER_AGENT = 'matrice-temps-de-route/1.0';
const PAUSE_MS = 1100;
/**
 * Limites du serveur public pour un itinéraire à étapes : nombre de points, et
 * somme des distances à vol d'oiseau (1 500 km, moins une marge).
 */
const MAX_LOCATIONS = 10;
const MAX_TOTAL_KM = 1400;

const DEPARTMENTS = ['01', '05', '26', '38', '69', '73', '74'];
const MIN_POPULATION = 5000;
const EXTRA_CITIES = [
  { id: 'geneve', name: 'Genève', lat: 46.204, lon: 6.143 },
  { id: 'paris', name: 'Paris', lat: 48.857, lon: 2.352 },
  { id: 'marseille', name: 'Marseille', lat: 43.296, lon: 5.37 },
];
/** Temps fournis par l'utilisateur, qui priment sur le calcul. */
const KNOWN_ORIGINS: Record<string, 'grenoble'> = { '38421': 'grenoble' };

interface Pass {
  name: string;
  lat: number;
  lon: number;
  /** Autres points de la route à interdire (tunnel, second versant) */
  also?: [number, number][];
  /** Deux points de part et d'autre, pour vérifier le contournement */
  check: [[number, number], [number, number]];
}

/** Cols routiers fermés tout l'hiver sur le chemin des stations. */
const WINTER_CLOSED: Pass[] = [
  {
    name: 'Galibier',
    lat: 45.06413,
    lon: 6.40785,
    also: [
      [45.1, 6.43],
      [45.045, 6.405],
    ],
    check: [
      [45.165, 6.43],
      [44.975, 6.509],
    ],
  },
  {
    name: 'Croix de Fer',
    lat: 45.22749,
    lon: 6.20333,
    check: [
      [45.221, 6.232],
      [45.131, 6.04],
    ],
  },
  {
    name: 'Glandon',
    lat: 45.2396,
    lon: 6.17553,
    check: [
      [45.293, 6.226],
      [45.131, 6.04],
    ],
  },
  {
    name: 'Iseran',
    lat: 45.417,
    lon: 7.0308,
    also: [
      [45.4405, 7.0095],
      [45.395, 7.045],
    ],
    check: [
      [45.448, 6.98],
      [45.372, 7.047],
    ],
  },
  {
    name: 'Madeleine',
    lat: 45.43495,
    lon: 6.37552,
    check: [
      [45.365, 6.3],
      [45.52, 6.48],
    ],
  },
  {
    name: 'Petit-Saint-Bernard',
    lat: 45.67924,
    lon: 6.88293,
    check: [
      [45.627, 6.85],
      [45.715, 6.95],
    ],
  },
  {
    name: 'Cormet de Roselend',
    lat: 45.69132,
    lon: 6.69062,
    check: [
      [45.72, 6.573],
      [45.618, 6.769],
    ],
  },
  {
    name: 'Izoard',
    lat: 44.82,
    lon: 6.735,
    check: [
      [44.87, 6.72],
      [44.765, 6.737],
    ],
  },
  {
    name: 'Mont-Cenis',
    lat: 45.25982,
    lon: 6.90088,
    check: [
      [45.286, 6.879],
      [45.137, 7.05],
    ],
  },
  {
    name: 'Colombière',
    lat: 45.99222,
    lon: 6.47569,
    check: [
      [45.942, 6.427],
      [46.01, 6.535],
    ],
  },
  {
    name: 'Sarenne',
    lat: 45.08752,
    lon: 6.14905,
    check: [
      [45.092, 6.068],
      [45.05, 6.14],
    ],
  },
  {
    name: 'Coq',
    lat: 45.30246,
    lon: 5.83677,
    check: [
      [45.342, 5.815],
      [45.28, 5.86],
    ],
  },
  {
    name: 'Échelle',
    lat: 45.029,
    lon: 6.6665,
    check: [
      [45.019, 6.605],
      [45.08, 6.7],
    ],
  },
  {
    name: 'Granon',
    lat: 44.96278,
    lon: 6.6109,
    check: [
      [44.935, 6.6],
      [45.019, 6.605],
    ],
  },
];

/** Points interdits : le serveur écarte le tronçon de route le plus proche. */
const EXCLUDED = WINTER_CLOSED.flatMap((pass) => [
  { lat: pass.lat, lon: pass.lon },
  ...(pass.also ?? []).map(([lat, lon]) => ({ lat, lon })),
]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Heure de la dernière requête : jamais plus d'une par PAUSE_MS. */
let lastPostAt = 0;

const post = async (endpoint: string, body: unknown): Promise<any> => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await sleep(
      Math.max(0, lastPostAt + PAUSE_MS * (attempt + 1) - Date.now()),
    );
    lastPostAt = Date.now();
    try {
      const response = await fetch(`${VALHALLA}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': USER_AGENT,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120_000),
      });
      if (response.status === 429 || response.status >= 500) continue;
      return await response.json();
    } catch {
      // Coupure passagère : on réessaie plus lentement.
    }
  }
  return undefined;
};

type Point = { lat: number; lon: number };

/** Temps de trajet en secondes par l'itinéraire le plus rapide, cols exclus. */
const routeSeconds = async (
  from: Point,
  to: Point,
  exclude = EXCLUDED,
): Promise<number | undefined> => {
  const answer = await post('route', {
    locations: [from, to],
    costing: 'auto',
    ...(exclude.length > 0 ? { exclude_locations: exclude } : {}),
  });
  const seconds = answer?.trip?.summary?.time;
  return typeof seconds === 'number' ? seconds : undefined;
};

const km = (a: Point, b: Point): number =>
  Math.hypot(
    (a.lat - b.lat) * 111,
    (a.lon - b.lon) * 111 * Math.cos((a.lat * Math.PI) / 180),
  );

/**
 * Regroupe les arrivées en itinéraires départ → A → départ → B…, que le serveur
 * sait calculer en une requête. Une arrivée trop lointaine reste seule.
 */
const batchTargets = <T extends Point>(from: Point, targets: T[]): T[][] => {
  const batches: T[][] = [];
  let total = Infinity;
  for (const target of targets) {
    const roundTrip = 2 * km(from, target);
    const batch = batches.at(-1);
    if (
      !batch ||
      batch.length * 2 >= MAX_LOCATIONS ||
      total + roundTrip > MAX_TOTAL_KM
    ) {
      batches.push([target]);
      total = roundTrip;
    } else {
      batch.push(target);
      total += roundTrip;
    }
  }
  return batches;
};

/**
 * Temps vers plusieurs arrivées en une requête. Chaque étape est un itinéraire
 * complet, au temps identique à une demande séparée. L'API de matrice du même
 * serveur ne convient pas : elle rend parfois un trajet plus lent, ou rien.
 */
const routesSeconds = async (
  from: Point,
  targets: Point[],
): Promise<(number | undefined)[]> => {
  const point = ({ lat, lon }: Point): Point => ({ lat, lon });
  const answer = await post('route', {
    locations: targets.flatMap((target) => [point(from), point(target)]),
    costing: 'auto',
    exclude_locations: EXCLUDED,
    directions_type: 'none',
  });
  const legs: { summary?: { time?: number } }[] = answer?.trip?.legs ?? [];
  // Une étape sur deux est un retour au départ.
  return targets.map((_, index) => legs[index * 2]?.summary?.time);
};

const check = async (): Promise<void> => {
  const only = process.argv[process.argv.indexOf('--check') + 1];
  for (const pass of WINTER_CLOSED) {
    if (only && pass.name !== only) continue;
    const [a, b] = pass.check.map(([lat, lon]) => ({ lat, lon })) as [
      Point,
      Point,
    ];
    const free = await routeSeconds(a, b, []);
    const closed = await routeSeconds(a, b);
    const minutes = (value?: number) =>
      value === undefined
        ? 'aucun itinéraire'
        : `${Math.round(value / 60)} min`;
    console.log(
      `${pass.name.padEnd(20)} ouvert ${minutes(free).padStart(8)}  fermé ${minutes(closed).padStart(8)}  ${
        free !== undefined && closed !== undefined && closed - free < 300
          ? '⚠ pas de détour'
          : ''
      }`,
    );
  }
};

interface OriginPoint extends Point {
  id: string;
  name: string;
  kind: 'city' | 'station';
  dept?: string;
  /** D'où part la route, quand ce n'est pas la position montrée sur la carte */
  parking?: Point;
}

const loadOrigins = async (): Promise<OriginPoint[]> => {
  const origins: OriginPoint[] = [];
  for (const dept of DEPARTMENTS) {
    const response = await fetch(
      `https://geo.api.gouv.fr/departements/${dept}/communes?fields=nom,code,population,mairie`,
    );
    const communes = (await response.json()) as {
      nom: string;
      code: string;
      population?: number;
      mairie: { coordinates: [number, number] };
    }[];
    for (const commune of communes) {
      if ((commune.population ?? 0) < MIN_POPULATION) continue;
      origins.push({
        id: commune.code,
        name: commune.nom,
        kind: 'city',
        dept,
        // La mairie, pas le centre géographique : à Chamonix ou à Passy, il
        // tombe en pleine montagne et fausse les temps de 40 min et plus.
        lat: commune.mairie.coordinates[1],
        lon: commune.mairie.coordinates[0],
      });
    }
  }
  origins.push(
    ...EXTRA_CITIES.map((city) => ({ ...city, kind: 'city' as const })),
  );
  for (const station of STATIONS) {
    origins.push({
      id: `station:${station.id}`,
      name: station.name,
      kind: 'station',
      lat: station.coords.lat,
      lon: station.coords.lon,
      parking: station.parking,
    });
  }
  return origins;
};

const build = async (): Promise<void> => {
  const cache: Record<string, number> = fs.existsSync(CACHE)
    ? (JSON.parse(fs.readFileSync(CACHE, 'utf8')) as Record<string, number>)
    : {};
  const save = () => {
    fs.mkdirSync(path.dirname(CACHE), { recursive: true });
    fs.writeFileSync(CACHE, JSON.stringify(cache));
  };
  const origins = await loadOrigins();
  // Une cible par accès : son parking. Seul l'accès principal n'a pas de nom.
  const accessesOf = (station: (typeof STATIONS)[number]) => [
    { ...station.parking, name: undefined, liftMin: undefined },
    ...(station.access ?? []).map(({ name, liftMin, parking }) => ({
      ...parking,
      name,
      liftMin,
    })),
  ];
  // Un trajet est reconnu par ses deux bouts : déplacer un parking le fait
  // recalculer.
  const tripKey = (origin: OriginPoint, target: Point): string => {
    const from = origin.parking ?? origin;
    return `${from.lat},${from.lon}>${target.lat},${target.lon}`;
  };
  const targets = STATIONS.flatMap((station) =>
    accessesOf(station).map((access) => ({ ...access, station: station.id })),
  );
  console.log(
    `${origins.length} départs × ${STATIONS.length} stations (${targets.length} accès)`,
  );

  let missing = 0;
  for (const [index, origin] of origins.entries()) {
    const todo = targets.filter(
      (target) =>
        cache[tripKey(origin, target)] === undefined &&
        origin.id !== `station:${target.station}`,
    );
    const from = origin.parking ?? origin;
    for (const batch of batchTargets(from, todo)) {
      const row = await routesSeconds(from, batch);
      for (const [at, target] of batch.entries()) {
        // Une seule arrivée hors d'atteinte fait échouer tout le groupe.
        const seconds =
          row[at] ??
          (batch.length > 1 ? await routeSeconds(from, target) : undefined);
        if (seconds === undefined) missing += 1;
        else cache[tripKey(origin, target)] = seconds;
      }
    }
    save();
    if (todo.length > 0) {
      console.log(`${index + 1}/${origins.length} ${origin.name}`);
    }
  }

  const output = {
    generatedAt: new Date().toISOString(),
    stations: STATIONS.map((station) => station.id),
    origins: origins
      .map((origin) => {
        const known = KNOWN_ORIGINS[origin.id];
        const via: Record<string, string> = {};
        // Minutes arrondies à 5 ; -1 quand aucun itinéraire n'a été trouvé.
        const min = STATIONS.map((station) => {
          if (origin.id === `station:${station.id}`) return 0;
          // Accès le plus rapide. Depuis un départ dont l'utilisateur a donné
          // les temps, le sien remplace le calcul pour l'accès principal.
          let best: { seconds: number; name?: string } | undefined;
          for (const access of accessesOf(station)) {
            const drive =
              known && !station.driveEstimated && !access.name
                ? station.driveMin[known] * 60
                : cache[tripKey(origin, access)];
            if (drive === undefined || drive < 0) continue;
            // Ce qui compte est le temps pour être sur les pistes : la
            // remontée d'un accès non skiable s'ajoute à la route.
            const seconds = drive + (access.liftMin ?? 0) * 60;
            if (!best || seconds < best.seconds) {
              best = {
                seconds,
                ...(access.name ? { name: access.name } : {}),
              };
            }
          }
          if (!best) return -1;
          if (best.name) via[station.id] = best.name;
          return Math.round(best.seconds / 300) * 5;
        });
        return {
          id: origin.id,
          name: origin.name,
          kind: origin.kind,
          ...(origin.dept ? { dept: origin.dept } : {}),
          // Position du départ, pour le placer sur la carte (~10 m près).
          lat: Math.round(origin.lat * 1e4) / 1e4,
          lon: Math.round(origin.lon * 1e4) / 1e4,
          min,
          ...(Object.keys(via).length > 0 ? { via } : {}),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
  };
  fs.writeFileSync(OUTPUT, `${JSON.stringify(output)}\n`);

  // Départ proposé à un nouvel utilisateur : embarqué dans l'application pour
  // qu'elle n'ait pas à charger la table au premier affichage.
  const first = output.origins.find((origin) => origin.id === DEFAULT_ORIGIN);
  if (!first) throw new Error(`départ par défaut ${DEFAULT_ORIGIN} absent`);
  const min = Object.fromEntries(
    STATIONS.flatMap((station, index) => {
      const minutes = first.min[index];
      return minutes !== undefined && minutes >= 0
        ? [[station.id, minutes]]
        : [];
    }),
  );
  fs.writeFileSync(
    DEFAULT_OUTPUT,
    [
      '// Fichier écrit par `pnpm origins` : ne pas le modifier à la main.',
      "import type { Departure } from './planning';",
      '',
      '/** Départ proposé à un nouvel utilisateur, avec ses temps de route. */',
      `export const DEFAULT_DEPARTURE: Departure = ${JSON.stringify(
        {
          id: first.id,
          name: first.name,
          lat: first.lat,
          lon: first.lon,
          min,
          ...(first.via ? { via: first.via } : {}),
        },
        null,
        2,
      )};`,
      '',
    ].join('\n'),
  );
  console.log(
    `${output.origins.length} départs écrits, ${missing} trajets sans itinéraire`,
  );
};

/** Commune du départ par défaut : Grenoble. */
const DEFAULT_ORIGIN = '38185';
const DEFAULT_OUTPUT = path.join(root, 'shared/src/defaultDeparture.ts');

await (process.argv.includes('--check') ? check() : build());
