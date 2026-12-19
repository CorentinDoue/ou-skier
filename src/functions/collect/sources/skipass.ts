import {
  parisDate,
  type Station,
  type StationObservation,
} from '@ski-planner/shared';

const pageUrl = (slug: string): string =>
  `https://www.skipass.com/neige/${slug}.html`;

/** Usage personnel : une lecture par station et par créneau, pas plus. */
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const ENTITIES: Record<string, string> = {
  '&agrave;': 'à',
  '&eacute;': 'é',
  '&egrave;': 'è',
  '&ecirc;': 'ê',
  '&nbsp;': ' ',
  '&rsquo;': '’',
  '&#039;': "'",
  '&amp;': '&',
};

/** Texte lisible d'une page : sans scripts, styles ni balises. */
const toText = (html: string): string =>
  html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/g, (entity) => ENTITIES[entity] ?? ' ')
    .replace(/\s+/g, ' ');

const toNumber = (value: string | undefined): number | undefined =>
  value === undefined ? undefined : Number(value);

/**
 * Lit le bulletin d'enneigement d'une page Skipass. La page n'a pas de format
 * stable : chaque champ est cherché séparément et laissé vide s'il manque.
 */
export const parseSkipassSnowReport = (
  html: string,
  now: Date,
): StationObservation => {
  const text = toText(html);
  const top =
    /(\d+)\s*cm\s*à\s*(\d{3,4})\s*m\s*(\d+)\s*cm\s*à\s*(\d{3,4})\s*m/.exec(
      text,
    );
  const open = /(\d+)\s*%\s*à\s*(\d+)\s*%\s*du domaine skiable est ouvert/.exec(
    text,
  );
  const openSingle = /(\d+)\s*%\s*du domaine skiable est ouvert/.exec(text);
  const risk = /niveau\s*(\d)(?:\s*à\s*(\d))?\s*sur\s*5/.exec(text);
  const label = /Neige\s+([A-ZÀ-Ü][a-zà-ü]+)\s+dernière chute/.exec(text);

  const observation: StationObservation = {
    source: 'skipass',
    fetchedAt: now.toISOString(),
    date: parisDate(now),
  };
  // « 0 cm » en haut comme en bas : la station n'a pas renseigné ses hauteurs.
  if (top && Number(top[1]) + Number(top[3]) > 0) {
    observation.depthTopCm = toNumber(top[1]);
    observation.altTopM = toNumber(top[2]);
    observation.depthBottomCm = toNumber(top[3]);
    observation.altBottomM = toNumber(top[4]);
  }
  if (open) {
    observation.openPct = (Number(open[1]) + Number(open[2])) / 2;
  } else if (openSingle) {
    observation.openPct = Number(openSingle[1]);
  }
  if (risk) {
    const min = Number(risk[1]);
    observation.avalancheRisk = { min, max: Number(risk[2] ?? min) };
  }
  if (label) observation.snowLabel = label[1];

  const nordic = /<strong>\s*Nordique\s*<\/strong>\s*<ul>([\s\S]*?)<\/ul>/.exec(
    html,
  );
  if (nordic?.[1]) {
    const slopes = nordic[1].match(/<li[\s\S]*?<\/li>/g) ?? [];
    observation.nordicSlopes = {
      total: slopes.length,
      open: slopes.filter((slope) => /class="ouv"/.test(slope)).length,
    };
  }
  return observation;
};

/**
 * Lit le bulletin de chaque station qui a une page Skipass. Une station en
 * échec n'empêche pas les autres ; l'ensemble n'échoue que si aucune n'a pu
 * être lue.
 */
export const fetchSkipass = async (
  stations: Station[],
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<Record<string, StationObservation>> => {
  const observations: Record<string, StationObservation> = {};
  const errors: string[] = [];
  for (const station of stations) {
    if (!station.skipassSlug) continue;
    try {
      const response = await fetchImpl(pageUrl(station.skipassSlug), {
        headers: { 'User-Agent': USER_AGENT },
      });
      if (!response.ok) throw new Error(`réponse ${response.status}`);
      const observation = parseSkipassSnowReport(await response.text(), now);
      if (
        observation.depthTopCm === undefined &&
        observation.openPct === undefined
      ) {
        throw new Error('bulletin introuvable dans la page');
      }
      observations[station.id] = observation;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${station.id} : ${message}`);
    }
  }
  if (errors.length > 0 && Object.keys(observations).length === 0) {
    throw new Error(`Skipass : ${errors.join(' ; ')}`);
  }
  return observations;
};
