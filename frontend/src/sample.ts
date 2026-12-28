import {
  addDays,
  planningDates,
  type BandDay,
  type DayPlan,
  type Forecast,
  type Practice,
  type RankedStation,
} from '@ou-skier/shared';
import type { Moment } from './moment';

/*
 * Un accueil d'exemple, dont `Blank` ne garde que la forme : aucune de ces
 * valeurs n'est montrée. Il prend le cas courant (une recommandation, deux
 * autres disciplines, une station mieux notée mais plus loin, pas
 * d'avertissement). Les types du moteur le tiennent à
 * jour : un champ ajouté et oublié ici ne compile pas.
 */

/** Créneaux d'un jour détaillé, et nombre de jours détaillés. */
const SLOTS: [number, number][] = [
  [8, 11],
  [11, 14],
  [14, 17],
];
const DETAILED_DAYS = 3;
const SCORE = 70;

const BAND: BandDay = {
  altM: 1800,
  avalancheRisk: 2,
  surface: 'packed',
  powderCm: 10,
  coldCm: 0,
  drift: 0,
  wetness: 0,
  snow24hCm: 0,
  snow72hCm: 0,
  snowDayCm: 0,
  rainDayMm: 0,
  precipDayMm: 0,
  tMinNightC: -5,
  tMaxDayC: 0,
  tMeanDayC: -2,
  gustMaxKmh: 20,
  windMeanKmh: 10,
  sunFrac: 0.8,
  depthCm: 100,
  freezingLevelM: 1500,
  weather: { alpine: SCORE, nordic: SCORE },
  bestWindow: { alpine: [11, 14], nordic: [11, 14] },
  modelsDisagree: false,
};

const entry = (
  date: string,
  practice: Practice,
  score = SCORE,
): RankedStation => {
  const result = {
    score,
    snowScore: SCORE,
    weatherScore: SCORE,
    baseFactor: 1,
    surface: BAND.surface,
    reasons: ['Fine couche fraîche', 'Couvert', 'Rafales 50 km/h', '+2 °C'],
    warnings: [],
  };
  return {
    station: {
      id: 'exemple',
      name: 'La station',
      at: 'à la station',
      massif: 'Massif',
      group: 'proche',
      practices: [practice],
      alt: { low: 1500, high: 2000 },
      coords: { lat: 45, lon: 6 },
      parking: { lat: 45, lon: 6 },
      driveMin: { grenoble: 60, praz: 60 },
      note: '',
      enabled: true,
    },
    practice,
    day: {
      date,
      leadDays: 0,
      confidence: 'high',
      bands: { low: BAND, high: BAND, nordic: BAND },
      practices: { [practice]: result },
    },
    result,
    driveMin: 55,
  };
};

const planOf = (date: string): DayPlan => {
  const best = entry(date, 'nordic');
  return {
    date,
    best,
    topConditions: entry(date, 'nordic', SCORE + 10),
    byPractice: {
      nordic: best,
      piste: entry(date, 'piste'),
      powder: entry(date, 'powder'),
    },
  };
};

/** Frise d'exemple à partir d'aujourd'hui, et le moment montré. */
export const sampleMoments = (
  today: string,
): { days: Moment[][]; moment: Moment } => {
  const days = planningDates(today).map((date, index): Moment[] => {
    const plan = planOf(date);
    return index < DETAILED_DAYS
      ? SLOTS.map((window, slot) => ({ date, slot, window, plan }))
      : [{ date, plan }];
  });
  // Demain : jamais terminé, donc avec son bouton « Ajouter au planning ».
  const date = addDays(today, 1);
  return {
    days,
    moment: { date, slot: 1, window: SLOTS[1]!, plan: planOf(date) },
  };
};

/** Lue seulement pour le classement d'une discipline, que l'exemple n'a pas. */
export const SAMPLE_FORECAST: Forecast = {
  generatedAt: '',
  today: '',
  sources: {},
  stations: [],
};
