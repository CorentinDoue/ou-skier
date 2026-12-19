import type { MassifBulletin, Station } from '@ski-planner/shared';

/**
 * Bulletin d'estimation du risque d'avalanche (BERA) de Météo-France, un par
 * massif, publié vers 16 h pour le lendemain. L'API est gratuite mais demande
 * une clé personnelle (portail-api.meteofrance.fr, API « Bulletin Risque
 * Avalanche »), fournie par la variable `METEOFRANCE_API_KEY`.
 */
const ENDPOINT = 'https://public-api.meteofrance.fr/public/DPBRA/v1/massif/BRA';
const KEY_VARIABLE = 'METEOFRANCE_API_KEY';

export const beraApiKey = (): string | undefined => {
  const key = process.env[KEY_VARIABLE]?.trim();
  return key && key !== 'absente' ? key : undefined;
};

const ENTITIES: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&amp;': '&',
  '&quot;': '"',
  '&apos;': "'",
};
const decode = (text: string): string =>
  text.replace(/&(lt|gt|amp|quot|apos);/g, (entity) => ENTITIES[entity] ?? '');

/** Attributs d'une balise ouvrante : `NOM="valeur"`. */
const attributes = (tag: string): Record<string, string> =>
  Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((match) => [
      match[1] as string,
      decode(match[2] as string),
    ]),
  );

const firstTag = (xml: string, name: string): Record<string, string> => {
  const match = new RegExp(`<${name}\\b[^>]*>`).exec(xml);
  return match ? attributes(match[0]) : {};
};
const allTags = (xml: string, name: string): Record<string, string>[] =>
  [...xml.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g'))].map((match) =>
    attributes(match[0]),
  );
const block = (xml: string, name: string): string =>
  new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`).exec(xml)?.[1] ?? '';
const text = (xml: string, name: string): string | undefined => {
  const value = decode(
    block(xml, name).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'),
  ).trim();
  return value === '' ? undefined : value;
};

/** Nombre positif ou nul ; les valeurs absentes sont codées vides ou −1. */
const positive = (value: string | undefined): number | undefined => {
  if (value === undefined || value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
};
const minute = (stamp: string | undefined): string =>
  (stamp ?? '').slice(0, 16);

/** Lit un bulletin au format XML de Météo-France. */
export const parseBera = (xml: string): MassifBulletin => {
  const root = firstTag(xml, 'BULLETINS_NEIGE_AVALANCHE');
  const massifId = Number(root.ID);
  if (!root.MASSIF || !Number.isFinite(massifId)) {
    throw new Error('bulletin illisible');
  }
  const riskTag = firstTag(xml, 'RISQUE');
  const low = positive(riskTag.RISQUE1);
  const max = positive(riskTag.RISQUEMAXI) ?? low;
  if (low === undefined || max === undefined) {
    throw new Error('risque absent du bulletin');
  }
  const risk: MassifBulletin['risk'] = { low, max };
  const high = positive(riskTag.RISQUE2);
  const splitAltM = positive(riskTag.ALTITUDE);
  if (high !== undefined && high > 0 && splitAltM) {
    risk.high = high;
    risk.splitAltM = splitAltM;
  }
  if (riskTag.COMMENTAIRE) risk.comment = riskTag.COMMENTAIRE;

  // Le bloc « BSH » retrace la semaine écoulée ; le reste est la prévision.
  const past = block(xml, 'BSH');
  const current = xml.replace(/<BSH>[\s\S]*<\/BSH>/, '');
  const meteo = firstTag(current, 'METEO');
  const windAltM = positive(meteo.ALTITUDEVENT1);
  const steps = [...allTags(past, 'ECHEANCE'), ...allTags(current, 'ECHEANCE')];
  const weather: MassifBulletin['weather'] = steps
    .map((step) => {
      const entry: MassifBulletin['weather'][number] = {
        time: minute(step.DATE),
      };
      const iso0M = positive(step.ISO0);
      const rainSnowLimitM = positive(step.PLUIENEIGE);
      const seaOfCloudsM = positive(step.MERNUAGES);
      const windKmh = positive(step.FF1);
      if (iso0M !== undefined) entry.iso0M = iso0M;
      if (rainSnowLimitM !== undefined) entry.rainSnowLimitM = rainSnowLimitM;
      if (seaOfCloudsM) entry.seaOfCloudsM = seaOfCloudsM;
      if (windKmh !== undefined) entry.windKmh = windKmh;
      if (windAltM !== undefined) entry.windAltM = windAltM;
      return entry;
    })
    .filter((entry) => entry.time !== '')
    .sort((a, b) => a.time.localeCompare(b.time));

  const snow = firstTag(current, 'ENNEIGEMENT');
  const bulletin: MassifBulletin = {
    massifId,
    massif: root.MASSIF,
    issuedAt: minute(root.DATEBULLETIN),
    validDate: (root.DATEVALIDITE ?? '').slice(0, 10),
    risk,
    depths: allTags(block(current, 'ENNEIGEMENT'), 'NIVEAU').flatMap(
      (level) => {
        const altM = positive(level.ALTI);
        const northCm = positive(level.N);
        const southCm = positive(level.S);
        return altM === undefined || northCm === undefined
          ? []
          : [{ altM, northCm, southCm: southCm ?? northCm }];
      },
    ),
    fresh: allTags(current, 'NEIGE24H').flatMap((day) => {
      const minCm = positive(day.SS24Min);
      const maxCm = positive(day.SS24Max);
      return minCm === undefined && maxCm === undefined
        ? []
        : [
            {
              date: (day.DATE ?? '').slice(0, 10),
              minCm: minCm ?? 0,
              maxCm: maxCm ?? minCm ?? 0,
            },
          ];
    }),
    weather,
  };
  const nextMax = positive(riskTag.RISQUEMAXIJ2);
  if (nextMax && riskTag.DATE_RISQUE_J2) {
    bulletin.nextDay = {
      date: riskTag.DATE_RISQUE_J2.slice(0, 10),
      max: nextMax,
    };
  }
  const freshAltM = positive(firstTag(current, 'NEIGEFRAICHE').ALTITUDESS);
  if (freshAltM !== undefined) bulletin.freshAltM = freshAltM;
  const northM = positive(snow.LimiteNord);
  const southM = positive(snow.LimiteSud);
  if (northM !== undefined || southM !== undefined) {
    bulletin.snowLine = {
      ...(northM === undefined ? {} : { northM }),
      ...(southM === undefined ? {} : { southM }),
    };
  }
  const summary = text(current, 'RESUME');
  const stability = text(block(current, 'STABILITE'), 'TEXTE');
  const quality = text(block(current, 'QUALITE'), 'TEXTE');
  if (summary) bulletin.summary = summary;
  if (stability) bulletin.stability = stability;
  if (quality) bulletin.quality = quality;
  return bulletin;
};

/**
 * Lit le bulletin de chaque massif des stations, une fois par massif.
 * Renvoie les bulletins par numéro de massif. Un massif en échec n'empêche
 * pas les autres ; l'ensemble n'échoue que si aucun n'a pu être lu.
 */
export const fetchBera = async (
  stations: Station[],
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, MassifBulletin>> => {
  const apiKey = beraApiKey();
  if (!apiKey) throw new Error(`clé absente (${KEY_VARIABLE})`);
  const massifs = new Map(
    stations.flatMap((station) =>
      station.bera ? [[station.bera.id, station.bera.name] as const] : [],
    ),
  );
  const bulletins: Record<string, MassifBulletin> = {};
  const errors: string[] = [];
  for (const [id, name] of massifs) {
    try {
      const response = await fetchImpl(
        `${ENDPOINT}?id-massif=${id}&format=xml`,
        { headers: { apikey: apiKey, accept: '*/*' } },
      );
      if (!response.ok) throw new Error(`réponse ${response.status}`);
      const bulletin = parseBera(await response.text());
      // Garde-fou : le numéro de massif doit bien désigner le massif attendu.
      const same = (value: string): string =>
        value
          .normalize('NFD')
          .toLowerCase()
          .replace(/[^a-z]/g, '');
      if (same(bulletin.massif) !== same(name)) {
        throw new Error(`massif inattendu « ${bulletin.massif} »`);
      }
      bulletins[String(id)] = bulletin;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${name} : ${message}`);
    }
  }
  if (Object.keys(bulletins).length === 0 && massifs.size > 0) {
    throw new Error(`BERA : ${errors.join(' ; ')}`);
  }
  return bulletins;
};
