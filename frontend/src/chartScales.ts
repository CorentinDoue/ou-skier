import { SCORING, type BandId } from '@ou-skier/shared';
import type { ChartZone, ColorSteps } from './components/charts';
import { FREEZE, THAW, WIND } from './weatherColors';

/*
 * Échelles communes aux graphiques d'une station, à l'heure (« Heure par
 * heure ») comme au jour (« Saison ») : une même valeur y a la même couleur.
 */

export const BAND_LABEL: Record<BandId, string> = {
  high: 'Haut',
  low: 'Bas',
  nordic: 'Fond',
};
export const BAND_ORDER: BandId[] = ['high', 'low', 'nordic'];
/** Température : orange au-dessus de zéro (la neige se dégrade), bleu en dessous. */
export const TEMP_STEPS: ColorSteps = [
  { from: -Infinity, color: FREEZE.line },
  { from: 0, color: THAW.line },
];
export const TEMP_ZONES: ChartZone[] = [
  { to: 0, color: FREEZE.zone, swatch: FREEZE.line, label: 'gel' },
  { from: 0, color: THAW.zone, swatch: THAW.line, label: 'dégel' },
];

/** Neige au sol : juste, correcte, abondante. */
export const DEPTH_STEPS: ColorSteps = [
  { from: -Infinity, color: '#d97706' },
  { from: 30, color: '#0284c7' },
  { from: 100, color: '#1e3a8a' },
];
export const DEPTH_ZONES: ChartZone[] = [
  { to: 30, color: '#fffbeb', swatch: '#d97706', label: '< 30 cm : juste' },
  {
    from: 30,
    to: 100,
    color: '#f0f9ff',
    swatch: '#0284c7',
    label: '30–100 cm',
  },
  {
    from: 100,
    color: '#e0f2fe',
    swatch: '#1e3a8a',
    label: '> 100 cm : abondant',
  },
];

/** Rafales : gêne à 40 km/h, puis seuils de fermeture des remontées du barème. */
const GUST = {
  windy: 40,
  warn: SCORING.liftWarnGustKmh,
  closed: SCORING.liftClosedGustKmh,
};
export const GUST_STEPS: ColorSteps = [
  { from: -Infinity, color: WIND.calm.line },
  { from: GUST.windy, color: WIND.fresh.line },
  { from: GUST.warn, color: WIND.strong.line },
  { from: GUST.closed, color: WIND.storm.line },
];
export const WIND_ZONES: ChartZone[] = [
  {
    to: GUST.windy,
    color: WIND.calm.zone,
    swatch: WIND.calm.line,
    label: 'calme',
  },
  {
    from: GUST.windy,
    to: GUST.warn,
    color: WIND.fresh.zone,
    swatch: WIND.fresh.line,
    label: 'venté',
  },
  {
    from: GUST.warn,
    to: GUST.closed,
    color: WIND.strong.zone,
    swatch: WIND.strong.line,
    label: `remontées menacées (> ${GUST.warn} km/h)`,
  },
  {
    from: GUST.closed,
    color: WIND.storm.zone,
    swatch: WIND.storm.line,
    label: `fermetures probables (> ${GUST.closed} km/h)`,
  },
];
