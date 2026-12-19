import {
  parisDate,
  type SlopeLevel,
  type Station,
  type StationFacts,
  type StationObservation,
} from '@ski-planner/shared';

/**
 * Flux ouvert de skiradar.fr : pour chaque station, le bulletin du jour
 * qu'elle déclare (pistes et remontées ouvertes, hauteurs, damage). Sans clé ;
 * réutilisable avec la mention « skiradar.fr » et un lien vers la fiche.
 */
const ENDPOINT = 'https://api.skiradar.fr/api/v1/geo-feed?niche=montagne';
const MAX_PAGES = 5;

interface Count {
  ouvertes?: number | null;
  total?: number | null;
}

interface SkiradarStation {
  id: string;
  url?: string;
  altitudes?: { bas?: number | null; sommet?: number | null };
  pistes?: {
    km?: number | null;
    kmDomaineRelie?: number | null;
    domaineRelie?: string | null;
    remontees?: number | null;
  } | null;
  nordique?: {
    km?: number | null;
    itineraires?: number | null;
    plusLongs?: { nom?: string | null; km?: number | null }[] | null;
  } | null;
  forfaits?: {
    jourAdulte?: number | null;
    sixJoursAdulte?: number | null;
    jourEnfant?: number | null;
    nomForfait?: string | null;
    saison?: string | null;
    sourceUrl?: string | null;
  } | null;
  planPistes?: { url?: string | null } | null;
  neigeObservee?: {
    joursSkiablesMoyen?: number | null;
    periode?: string | null;
    poste?: string | null;
  } | null;
  ecoleDeSki?: { nom?: string | null; site?: string | null } | null;
  neige?: {
    statut?: string;
    basCm?: number | null;
    hautCm?: number | null;
    pistesOuvertes?: number | null;
    pistesTotal?: number | null;
    remonteesOuvertes?: number | null;
    remonteesTotal?: number | null;
    pistesParNiveau?: Record<string, Count>;
    damage?: { declarees?: number | null; damees?: number | null };
    derniereChute?: string | null;
    releveLe?: string | null;
  } | null;
}

interface SkiradarPage {
  totalPages?: number;
  stations?: SkiradarStation[];
}

const LEVELS: Record<string, SlopeLevel> = {
  vertes: 'green',
  bleues: 'blue',
  rouges: 'red',
  noires: 'black',
};

const STATUS: Record<string, StationObservation['status']> = {
  ouvert: 'open',
  partiel: 'partial',
  ferme: 'closed',
};

const count = (
  open: number | null | undefined,
  total: number | null | undefined,
): { open: number; total: number } | undefined =>
  typeof open === 'number' && typeof total === 'number' && total > 0
    ? { open, total }
    : undefined;

/** Traduit une fiche SkiRadar en bulletin, ou rien si elle est vide ou périmée. */
export const toObservation = (
  entry: SkiradarStation,
  now: Date,
): StationObservation | undefined => {
  const snow = entry.neige;
  const today = parisDate(now);
  if (!snow?.releveLe || parisDate(new Date(snow.releveLe)) !== today) {
    return undefined;
  }
  const observation: StationObservation = {
    source: 'skiradar.fr',
    fetchedAt: now.toISOString(),
    date: today,
  };
  if (entry.url) observation.sourceUrl = entry.url;
  const top = entry.altitudes?.sommet;
  const bottom = entry.altitudes?.bas;
  if (
    typeof snow.hautCm === 'number' &&
    typeof snow.basCm === 'number' &&
    typeof top === 'number' &&
    typeof bottom === 'number'
  ) {
    observation.depthTopCm = snow.hautCm;
    observation.depthBottomCm = snow.basCm;
    observation.altTopM = top;
    observation.altBottomM = bottom;
  }
  const slopes = count(snow.pistesOuvertes, snow.pistesTotal);
  const lifts = count(snow.remonteesOuvertes, snow.remonteesTotal);
  if (slopes) {
    observation.slopes = slopes;
    observation.openPct = Math.round((slopes.open / slopes.total) * 100);
  }
  if (lifts) observation.lifts = lifts;
  // Fermé, ou annoncé ouvert sans aucune piste : rien à skier.
  if (snow.statut === 'ferme' || slopes?.open === 0) {
    observation.closed = true;
    observation.openPct = 0;
  }
  const status = STATUS[snow.statut ?? ''];
  if (status) observation.status = observation.closed ? 'closed' : status;
  const byLevel: NonNullable<StationObservation['slopesByLevel']> = {};
  for (const [name, level] of Object.entries(LEVELS)) {
    const value = snow.pistesParNiveau?.[name];
    const counted = count(value?.ouvertes, value?.total);
    if (counted) byLevel[level] = counted;
  }
  if (Object.keys(byLevel).length > 0) observation.slopesByLevel = byLevel;
  const grooming = count(snow.damage?.damees, snow.damage?.declarees);
  if (grooming) {
    observation.grooming = { groomed: grooming.open, declared: grooming.total };
  }
  if (snow.derniereChute) {
    observation.lastSnowfall = snow.derniereChute.slice(0, 10);
  }
  return observation;
};

const positive = (value: number | null | undefined): number | undefined =>
  typeof value === 'number' && value > 0 ? value : undefined;

/** Fiche descriptive : domaine, fond, forfaits, plan, repères. */
export const toFacts = (entry: SkiradarStation): StationFacts | undefined => {
  const facts: StationFacts = { source: 'skiradar.fr' };
  if (entry.url) facts.sourceUrl = entry.url;
  const slopesKm = positive(entry.pistes?.km);
  if (slopesKm) facts.slopesKm = slopesKm;
  const linkedKm = positive(entry.pistes?.kmDomaineRelie);
  const linkedName = entry.pistes?.domaineRelie;
  if (linkedKm && linkedName && linkedKm !== slopesKm) {
    facts.linked = { name: linkedName, km: linkedKm };
  }
  const lifts = positive(entry.pistes?.remontees);
  if (lifts) facts.lifts = lifts;
  const nordicKm = positive(entry.nordique?.km);
  const trails = positive(entry.nordique?.itineraires);
  const longest = (entry.nordique?.plusLongs ?? []).flatMap((trail) =>
    trail.nom && positive(trail.km)
      ? [{ name: trail.nom, km: trail.km as number }]
      : [],
  );
  if (nordicKm || trails || longest.length > 0) {
    facts.nordic = {
      ...(nordicKm ? { km: Math.round(nordicKm) } : {}),
      ...(trails ? { trails } : {}),
      ...(longest.length > 0 ? { longest } : {}),
    };
  }
  const pass = entry.forfaits;
  const dayAdult = positive(pass?.jourAdulte);
  if (pass && dayAdult) {
    facts.pass = {
      dayAdult,
      ...(positive(pass.jourEnfant)
        ? { dayChild: pass.jourEnfant as number }
        : {}),
      ...(positive(pass.sixJoursAdulte)
        ? { sixDaysAdult: pass.sixJoursAdulte as number }
        : {}),
      ...(pass.nomForfait ? { name: pass.nomForfait } : {}),
      ...(pass.saison ? { season: pass.saison } : {}),
      ...(pass.sourceUrl ? { url: pass.sourceUrl } : {}),
    };
  }
  if (entry.planPistes?.url) facts.trailMapUrl = entry.planPistes.url;
  const skiable = positive(entry.neigeObservee?.joursSkiablesMoyen);
  if (skiable) {
    facts.skiableDays = {
      mean: skiable,
      ...(entry.neigeObservee?.periode
        ? { period: entry.neigeObservee.periode }
        : {}),
      ...(entry.neigeObservee?.poste
        ? { post: entry.neigeObservee.poste }
        : {}),
    };
  }
  if (entry.ecoleDeSki?.nom) {
    facts.skiSchool = {
      name: entry.ecoleDeSki.nom,
      ...(entry.ecoleDeSki.site ? { url: entry.ecoleDeSki.site } : {}),
    };
  }
  // Rien d'autre que la source : pas de fiche.
  return Object.keys(facts).some(
    (key) => key !== 'source' && key !== 'sourceUrl',
  )
    ? facts
    : undefined;
};

/** Lecture SkiRadar : bulletins du jour et fiches des stations du catalogue. */
export interface SkiradarData {
  observations: Record<string, StationObservation>;
  facts: Record<string, StationFacts>;
}

/**
 * Données SkiRadar d'une lecture en cache. Les lectures antérieures aux fiches
 * ne contiennent que les bulletins, indexés par station.
 */
export const readSkiradar = (
  data: SkiradarData | Record<string, StationObservation> | undefined,
): SkiradarData => {
  if (!data) return { observations: {}, facts: {} };
  if ('observations' in data && 'facts' in data) return data as SkiradarData;
  return {
    observations: data as Record<string, StationObservation>,
    facts: {},
  };
};

/** Lit le flux (quelques pages) et garde les stations du catalogue. */
export const fetchSkiradar = async (
  stations: Station[],
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<SkiradarData> => {
  const wanted = new Map(
    stations.flatMap((station) =>
      station.skiradarId ? [[station.skiradarId, station.id] as const] : [],
    ),
  );
  const observations: Record<string, StationObservation> = {};
  const facts: Record<string, StationFacts> = {};
  if (wanted.size === 0) return { observations, facts };
  let totalPages = 1;
  for (let page = 1; page <= Math.min(totalPages, MAX_PAGES); page += 1) {
    const response = await fetchImpl(`${ENDPOINT}&page=${page}`);
    if (!response.ok) throw new Error(`SkiRadar a répondu ${response.status}`);
    const body = (await response.json()) as SkiradarPage;
    totalPages = body.totalPages ?? 1;
    for (const entry of body.stations ?? []) {
      const stationId = wanted.get(entry.id);
      if (!stationId) continue;
      const observation = toObservation(entry, now);
      if (observation) observations[stationId] = observation;
      const fiche = toFacts(entry);
      if (fiche) facts[stationId] = fiche;
    }
  }
  return { observations, facts };
};
