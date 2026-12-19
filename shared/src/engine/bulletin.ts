import type { HourlyInput, MassifBulletin } from '../types';

/** Une échéance du bulletin vaut pour les heures à moins de trois heures d'elle. */
const HALF_STEP_MS = 3 * 3_600_000;
const toMs = (time: string): number => Date.parse(`${time.slice(0, 16)}:00Z`);

/** Épaisseur supposée d'une mer de nuages sous son sommet (m). */
const SEA_OF_CLOUDS_DEPTH_M = 400;

/**
 * Reporte sur la météo horaire ce que dit le prévisionniste du massif :
 * - la limite pluie-neige (semaine écoulée et prévision), qui décide mieux
 *   que le modèle si une précipitation tombe en pluie ou en neige ;
 * - l'altitude de la mer de nuages, qui situe la tranche au soleil ou dedans.
 */
export const applyBulletinWeather = (
  hours: HourlyInput[],
  bulletin: MassifBulletin | undefined,
  altM: number,
): HourlyInput[] => {
  if (!bulletin || bulletin.weather.length === 0) return hours;
  const steps = bulletin.weather.map((step) => ({
    ...step,
    ms: toMs(step.time),
  }));
  return hours.map((hour) => {
    const ms = toMs(hour.time);
    const step = steps.find(
      (item) => ms >= item.ms - HALF_STEP_MS && ms < item.ms + HALF_STEP_MS,
    );
    if (!step) return hour;
    const merged = { ...hour };
    if (step.rainSnowLimitM !== undefined) {
      merged.rainSnowMarginM = altM - step.rainSnowLimitM;
    }
    if (step.seaOfCloudsM !== undefined) {
      if (altM >= step.seaOfCloudsM) merged.cloudLayer = 'above';
      else if (altM >= step.seaOfCloudsM - SEA_OF_CLOUDS_DEPTH_M) {
        merged.cloudLayer = 'in';
      } else merged.cloudLayer = 'below';
    }
    return merged;
  });
};

/** Risque d'avalanche (sur 5) du bulletin pour un jour et une altitude. */
export const bulletinRiskOn = (
  bulletin: MassifBulletin | undefined,
  date: string,
  altM: number,
): number | undefined => {
  if (!bulletin) return undefined;
  const at = (risk: MassifBulletin['risk']): number => {
    const { low, high, splitAltM } = risk;
    if (high === undefined || splitAltM === undefined) return risk.max;
    return altM >= splitAltM ? high : low;
  };
  if (date === bulletin.validDate) return at(bulletin.risk);
  if (date === bulletin.previous?.date) return at(bulletin.previous.risk);
  if (date === bulletin.nextDay?.date) return bulletin.nextDay.max;
  return undefined;
};

/**
 * Hauteur de neige du bulletin à une altitude, interpolée entre ses niveaux.
 * Les pistes sont plutôt à l'ombre : le versant nord pèse deux fois plus.
 */
export const bulletinDepthAt = (
  bulletin: MassifBulletin | undefined,
  altM: number,
): number | undefined => {
  const levels = [...(bulletin?.depths ?? [])].sort((a, b) => a.altM - b.altM);
  const first = levels[0];
  const last = levels[levels.length - 1];
  if (!first || !last) return undefined;
  const at = (level: (typeof levels)[number]): number =>
    (2 * level.northCm + level.southCm) / 3;
  if (altM <= first.altM) return Math.round(at(first));
  if (altM >= last.altM) return Math.round(at(last));
  for (let index = 1; index < levels.length; index += 1) {
    const below = levels[index - 1] as (typeof levels)[number];
    const above = levels[index] as (typeof levels)[number];
    if (altM <= above.altM) {
      const position = (altM - below.altM) / (above.altM - below.altM);
      return Math.round(at(below) + position * (at(above) - at(below)));
    }
  }
  return undefined;
};
