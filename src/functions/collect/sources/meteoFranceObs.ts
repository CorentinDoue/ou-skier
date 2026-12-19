import {
  addDays,
  parisDate,
  parisParts,
  type ObservedHour,
  type Station,
  type WeatherPostSeries,
} from '@ski-planner/shared';

/**
 * « Données climatologiques de base — horaires » de Météo-France, publiées sur
 * data.gouv.fr sous Licence Ouverte : un fichier CSV compressé par département,
 * couvrant l'année en cours et la précédente, régénéré chaque matin.
 */
const fileUrl = (dept: string, now: Date): string => {
  const year = Number(parisDate(now).slice(0, 4));
  return `https://meteofrance.s3.sbg.io.cloud.ovh.net/data/synchro_ftp/BASE/HOR/H_${dept}_latest-${year - 1}-${year}.csv.gz`;
};

/** Jours de relevés conservés : l'historique utile à l'état de la neige. */
const HISTORY_DAYS = 11;

const toNumber = (value: string | undefined): number | undefined => {
  if (value === undefined || value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/** `AAAAMMJJHH` (UTC) → `YYYY-MM-DDTHH:00` à l'heure de Paris. */
export const toParisTime = (stamp: string): string => {
  const instant = new Date(
    `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}T${stamp.slice(8, 10)}:00:00Z`,
  );
  const { date, hour } = parisParts(instant);
  return `${date}T${String(hour).padStart(2, '0')}:00`;
};

/**
 * Lit un fichier horaire ligne à ligne (il fait plusieurs centaines de Mo une
 * fois décompressé) et ne garde que les postes et la période demandés.
 */
export const readPosts = async (
  lines: AsyncIterable<string>,
  postIds: Set<string>,
  fromStamp: string,
): Promise<Map<string, WeatherPostSeries>> => {
  const posts = new Map<string, WeatherPostSeries>();
  let columns: Record<string, number> | undefined;
  for await (const line of lines) {
    if (!columns) {
      columns = Object.fromEntries(
        line.split(';').map((name, index) => [name.trim(), index]),
      );
      continue;
    }
    // Le numéro de poste est en tête de ligne : on écarte vite les autres.
    const firstSeparator = line.indexOf(';');
    if (!postIds.has(line.slice(0, firstSeparator))) continue;
    const cells = line.split(';');
    const cell = (name: string): string | undefined =>
      columns?.[name] === undefined ? undefined : cells[columns[name]];
    const stamp = cell('AAAAMMJJHH') ?? '';
    if (stamp < fromStamp) continue;

    const id = cells[0] as string;
    let post = posts.get(id);
    if (!post) {
      post = {
        id,
        name: (cell('NOM_USUEL') ?? id).trim(),
        altM: toNumber(cell('ALTI')) ?? 0,
        hours: [],
      };
      posts.set(id, post);
    }
    const wind = toNumber(cell('FF'));
    const gust = toNumber(cell('FXI'));
    const hour: ObservedHour = { time: toParisTime(stamp) };
    const tempC = toNumber(cell('T'));
    const humidityPct = toNumber(cell('U'));
    const precipMm = toNumber(cell('RR1'));
    const snowDepthCm = toNumber(cell('NEIGETOT'));
    if (tempC !== undefined) hour.tempC = tempC;
    if (humidityPct !== undefined) hour.humidityPct = humidityPct;
    if (precipMm !== undefined) hour.precipMm = precipMm;
    // Vent en m/s dans le fichier.
    if (wind !== undefined) hour.windKmh = Math.round(wind * 3.6);
    if (gust !== undefined) hour.gustKmh = Math.round(gust * 3.6);
    if (snowDepthCm !== undefined) hour.snowDepthCm = snowDepthCm;
    post.hours.push(hour);
  }
  for (const post of posts.values()) {
    post.hours.sort((a, b) => a.time.localeCompare(b.time));
  }
  return posts;
};

/** Découpe un flux compressé en lignes de texte. */
async function* gunzipLines(
  body: ReadableStream<Uint8Array>,
): AsyncIterable<string> {
  const text = body
    .pipeThrough(new DecompressionStream('gzip'))
    .pipeThrough(new TextDecoderStream());
  let rest = '';
  for await (const chunk of text as unknown as AsyncIterable<string>) {
    const parts = (rest + chunk).split('\n');
    rest = parts.pop() ?? '';
    yield* parts;
  }
  if (rest) yield rest;
}

/**
 * Récupère les relevés horaires des postes météo associés aux stations.
 * Un département en échec n'empêche pas les autres ; l'ensemble n'échoue que
 * si rien n'a pu être lu.
 */
export const fetchMeteoFranceObs = async (
  stations: Station[],
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<Record<string, WeatherPostSeries[]>> => {
  const wanted = stations.flatMap((station) => station.weatherPosts ?? []);
  if (wanted.length === 0) return {};
  const fromStamp = `${addDays(parisDate(now), -HISTORY_DAYS).replaceAll('-', '')}00`;
  const depts = [...new Set(wanted.map((post) => post.dept))];
  const posts = new Map<string, WeatherPostSeries>();
  const errors: string[] = [];

  for (const dept of depts) {
    try {
      const response = await fetchImpl(fileUrl(dept, now));
      if (!response.ok || !response.body) {
        throw new Error(`réponse ${response.status}`);
      }
      const ids = new Set(
        wanted.filter((post) => post.dept === dept).map((post) => post.id),
      );
      const found = await readPosts(gunzipLines(response.body), ids, fromStamp);
      for (const [id, post] of found) posts.set(id, post);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`département ${dept} : ${message}`);
    }
  }
  if (posts.size === 0) {
    throw new Error(
      `Relevés Météo-France : ${errors.join(' ; ') || 'aucun poste trouvé'}`,
    );
  }

  const byStation: Record<string, WeatherPostSeries[]> = {};
  for (const station of stations) {
    const series = (station.weatherPosts ?? []).flatMap((post) => {
      const found = posts.get(post.id);
      return found ? [found] : [];
    });
    if (series.length > 0) byStation[station.id] = series;
  }
  return byStation;
};
