import type {
  BandDay,
  DayForecast,
  Departure,
  Forecast,
  HourWindow,
  PracticeScore,
} from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import {
  alternativesTo,
  baselineOf,
  compareOutlooks,
  conflictsWith,
  forecastAtSlots,
  isPlanOver,
  isPlanned,
  makeRoom,
  openSlots,
  parsePlans,
  planDates,
  plannableSlots,
  reviewPlan,
  slotsLabel,
  tidyPlans,
  type Outlook,
  type Plan,
} from './plans';

const TODAY = '2026-12-20';
const LATER = '2026-12-26';
/** 7 h à Paris : aucun créneau n'est passé. */
const MORNING = new Date('2026-12-20T06:00:00Z');
const WINDOWS: HourWindow[] = [
  [8, 11],
  [11, 14],
  [14, 17],
];

const score = (value: number, warnings: string[] = []): PracticeScore => ({
  score: value,
  snowScore: value,
  weatherScore: value,
  baseFactor: 1,
  surface: 'packed',
  reasons: [],
  warnings,
});

const band = (change: Partial<BandDay> = {}): BandDay => ({
  altM: 1800,
  surface: 'packed',
  powderCm: 0,
  coldCm: 0,
  drift: 0,
  wetness: 0,
  snow24hCm: 0,
  snow72hCm: 0,
  snowDayCm: 0,
  rainDayMm: 0,
  precipDayMm: 0,
  tMinNightC: -8,
  tMaxDayC: 0,
  tMeanDayC: -3,
  gustMaxKmh: 20,
  windMeanKmh: 10,
  sunFrac: 0.9,
  depthCm: 100,
  freezingLevelM: 1500,
  weather: { alpine: 80, nordic: 80 },
  bestWindow: { alpine: [8, 11], nordic: [8, 11] },
  modelsDisagree: false,
  ...change,
});

type Notes = Partial<Record<'piste' | 'nordic', number>>;
const practices = (notes: Notes) =>
  Object.fromEntries(
    Object.entries(notes).map(([id, value]) => [id, score(value)]),
  );

const day = (date: string, whole: Notes, slots?: Notes[]): DayForecast => ({
  date,
  leadDays: 0,
  confidence: 'high',
  bands: { high: band(), nordic: band() },
  practices: practices(whole),
  ...(slots
    ? {
        slots: slots.map((notes, index) => ({
          window: WINDOWS[index]!,
          practices: practices(notes),
          bands: {
            high: { ...band(), window: WINDOWS[index]! },
            nordic: { ...band(), window: WINDOWS[index]! },
          },
        })),
      }
    : {}),
});

const forecast = (
  stations: Record<string, DayForecast[]>,
  generatedAt = '2026-12-20T05:00:00Z',
): Forecast => ({
  generatedAt,
  today: TODAY,
  sources: {},
  stations: Object.entries(stations).map(([stationId, days]) => ({
    stationId,
    days,
  })),
});

const origin: Departure = {
  id: 'test',
  name: 'Test',
  min: { chamrousse: 30, bessans: 130 },
};

const plan = (change: Partial<Plan> = {}): Plan => ({
  id: 'a',
  date: TODAY,
  slots: [0],
  stationId: 'chamrousse',
  practice: 'piste',
  savedAt: '2026-12-18T10:00:00Z',
  ...change,
});

const outlook = (change: Partial<Outlook> = {}): Outlook => ({
  score: 70,
  snowScore: 70,
  weatherScore: 70,
  surface: 'packed',
  sky: 'sun',
  tempC: -3,
  gustKmh: 20,
  powderCm: 0,
  depthCm: 100,
  warnings: [],
  ...change,
});

describe('sorties enregistrées', () => {
  const exists = (id: string): boolean => id === 'chamrousse';

  it('se relisent telles quelles', () => {
    const saved = [
      plan({ baseline: { at: '2026-12-18T05:00:00Z', day: outlook() } }),
    ];
    expect(parsePlans(JSON.stringify(saved), exists)).toEqual(saved);
  });

  it('ignorent ce qui est illisible, sans perdre le reste', () => {
    for (const stored of [null, '', '{', 'null', '42', '{"a":1}']) {
      expect(parsePlans(stored, exists)).toEqual([]);
    }
    const stored = JSON.stringify([
      null,
      plan({ id: 'station', stationId: 'fermee' }),
      plan({ id: 'date', date: 'samedi' }),
      plan({ id: 'aucun', slots: [7] }),
      plan({ id: 'ordre', slots: [2, 0, 2] }),
      { ...plan({ id: 'repere' }), baseline: { at: 'x', day: { score: 1 } } },
    ]);
    expect(parsePlans(stored, exists)).toEqual([
      plan({ id: 'ordre', slots: [0, 2] }),
      plan({ id: 'repere' }),
    ]);
  });

  it('se rangent par date, et s’effacent après deux semaines', () => {
    const plans = [
      plan({ id: 'aprem', slots: [2] }),
      plan({ id: 'vieux', date: '2026-12-05' }),
      plan({ id: 'garde', date: '2026-12-06' }),
      plan({ id: 'matin' }),
    ];
    expect(tidyPlans(plans, TODAY).map(({ id }) => id)).toEqual([
      'garde',
      'matin',
      'aprem',
    ]);
  });
});

describe('moments d’une sortie', () => {
  it('vont d’aujourd’hui au même jour de la semaine suivante', () => {
    const dates = planDates(TODAY);
    expect(dates).toHaveLength(8);
    expect(dates.at(-1)).toBe('2026-12-27');
  });

  it('se ferment au fil de la journée, à l’heure de Paris', () => {
    expect(openSlots(TODAY, MORNING)).toEqual([0, 1, 2]);
    const noon = new Date('2026-12-20T10:00:00Z');
    expect(openSlots(TODAY, noon)).toEqual([1, 2]);
    expect(openSlots(LATER, noon)).toEqual([0, 1, 2]);
    expect(openSlots('2026-12-19', noon)).toEqual([]);
    expect(isPlanOver(plan(), noon)).toBe(true);
    expect(isPlanOver(plan({ slots: [0, 1] }), noon)).toBe(false);
  });

  it('se planifient depuis une autre page, s’ils sont encore à venir', () => {
    const noon = new Date('2026-12-20T10:00:00Z');
    expect(plannableSlots({ date: TODAY, slot: 1 }, noon)).toEqual([1]);
    expect(plannableSlots({ date: TODAY }, noon)).toEqual([1, 2]);
    expect(plannableSlots({ date: TODAY, slot: 0 }, noon)).toBeUndefined();
    expect(plannableSlots({ date: '2026-12-27' }, noon)).toEqual([0, 1, 2]);
    expect(plannableSlots({ date: '2026-12-28' }, noon)).toBeUndefined();
  });

  it('se reconnaissent quand ils sont déjà prévus', () => {
    const plans = [plan({ slots: [0, 1] })];
    expect(isPlanned(plans, plan({ slots: [1] }))).toBe(true);
    expect(isPlanned(plans, plan({ slots: [1, 2] }))).toBe(false);
    expect(isPlanned(plans, plan({ practice: 'nordic' }))).toBe(false);
  });

  it('se disent en toutes lettres', () => {
    expect(slotsLabel([0, 2])).toBe('matin et après-midi');
    expect(slotsLabel([0, 1, 2])).toBe('toute la journée');
  });
});

describe('sorties sur un même créneau', () => {
  const day = outlook();
  const long = plan({
    id: 'longue',
    slots: [0, 1],
    baseline: { at: 'x', day, slots: day },
  });
  const plans = [
    long,
    plan({ id: 'aprem', slots: [2] }),
    plan({ id: 'ailleurs', date: LATER, slots: [0] }),
  ];

  it('se signalent, sauf la sortie que l’on modifie', () => {
    const ids = (choice: Parameters<typeof conflictsWith>[1]) =>
      conflictsWith(plans, choice).map(({ id }) => id);
    expect(ids({ date: TODAY, slots: [1, 2] })).toEqual(['longue', 'aprem']);
    expect(ids({ id: 'longue', date: TODAY, slots: [0] })).toEqual([]);
    expect(ids({ date: LATER, slots: [1] })).toEqual([]);
  });

  it('laissent leurs créneaux à celle qui les remplace', () => {
    expect(makeRoom(plans, plan({ id: 'neuve', slots: [1, 2] }))).toEqual([
      // Le matin reste prévu, avec le seul repère qui vaille encore.
      { ...long, slots: [0], baseline: { at: 'x', day } },
      plans[2],
    ]);
  });
});

describe('note d’une combinaison de créneaux', () => {
  const data = forecast({
    chamrousse: [
      day(TODAY, { piste: 80 }, [{ piste: 40 }, { piste: 80 }, { piste: 90 }]),
      day(LATER, { piste: 60 }),
    ],
  });
  const scoreAt = (slots: number[], date = TODAY) =>
    forecastAtSlots(data, date, slots)?.stations[0]?.days.find(
      (item) => item.date === date,
    )?.practices.piste?.score;

  it('est celle du créneau, ou leur moyenne', () => {
    expect(scoreAt([0])).toBe(40);
    expect(scoreAt([0, 1])).toBe(60);
    expect(scoreAt([0, 1, 2])).toBe(70);
  });

  it('manque tant que le jour n’est pas détaillé', () => {
    expect(forecastAtSlots(data, LATER, [0])).toBeUndefined();
    expect(forecastAtSlots(data, TODAY, [])).toBeUndefined();
  });

  it('garde le repère de la journée, et du créneau s’il est connu', () => {
    expect(baselineOf(data, plan())).toMatchObject({
      at: data.generatedAt,
      day: { score: 80 },
      slots: { score: 40 },
    });
    const later = baselineOf(data, plan({ date: LATER }));
    expect(later?.day.score).toBe(60);
    expect(later?.slots).toBeUndefined();
  });
});

describe('désaccord entre modèles sur plusieurs créneaux', () => {
  it('garde celui de chaque créneau', () => {
    const sun = {
      kind: 'sun' as const,
      window: WINDOWS[1]!,
      models: [
        { name: 'ICON' as const, value: 0 },
        { name: 'ECMWF' as const, value: 3 },
      ],
      used: 1.5,
    };
    const source = day(TODAY, { piste: 80 }, [{ piste: 40 }, { piste: 80 }]);
    source.slots![1]!.bands = {
      high: {
        ...band({ modelsDisagree: true, disagreements: [sun] }),
        window: WINDOWS[1]!,
      },
    };
    source.slots![0]!.bands = { high: { ...band(), window: WINDOWS[0]! } };
    const merged = forecastAtSlots(
      forecast({ chamrousse: [source] }),
      TODAY,
      [0, 1],
    )?.stations[0]?.days[0]?.bands.high;
    expect(merged?.modelsDisagree).toBe(true);
    expect(merged?.disagreements).toEqual([sun]);
  });
});

describe('évolution des conditions', () => {
  it('ne s’arrête pas aux petits écarts', () => {
    const { trend, cause, changes } = compareOutlooks(
      outlook(),
      outlook({ score: 73, tempC: -4, gustKmh: 30, depthCm: 104 }),
    );
    expect(trend).toBe('same');
    expect(cause).toBeUndefined();
    expect(changes).toEqual([]);
  });

  it('dit ce qui a changé, et ce qui pèse le plus', () => {
    const result = compareOutlooks(
      outlook({ warnings: ['Rafales 62 km/h : remontées hautes menacées'] }),
      outlook({
        score: 40,
        weatherScore: 20,
        snowScore: 65,
        sky: 'snow',
        gustKmh: 65,
        avalancheRisk: 3,
        warnings: [
          'Rafales 65 km/h : remontées hautes menacées',
          'Domaine ouvert à 40 %',
        ],
      }),
    );
    expect(result.trend).toBe('worse');
    expect(result.cause).toBe('weather');
    expect(result.changes.map(({ label }) => label)).toEqual([
      'Ciel',
      'Rafales',
      'Risque d’avalanche',
    ]);
    // Les mêmes rafales, à trois km/h près, ne sont pas une nouveauté.
    expect(result.newWarnings).toEqual(['Domaine ouvert à 40 %']);
    expect(result.goneWarnings).toEqual([]);
  });

  it('cherche ailleurs quand ni la neige ni la météo ne l’expliquent', () => {
    expect(compareOutlooks(outlook(), outlook({ score: 30 })).cause).toBe(
      'other',
    );
  });

  it('compare des journées entières si le détail est arrivé depuis', () => {
    const before = forecast({ chamrousse: [day(TODAY, { piste: 60 })] }, 'j-5');
    const now = forecast({
      chamrousse: [
        day(TODAY, { piste: 80 }, [
          { piste: 30 },
          { piste: 80 },
          { piste: 80 },
        ]),
      ],
    });
    const saved = plan({ baseline: baselineOf(before, plan()) });
    const review = reviewPlan(saved, now, origin, MORNING);
    expect(review.comparesWholeDay).toBe(true);
    expect(review.evolution).toMatchObject({ before: 60, after: 80 });
    expect(review.day?.practices.piste?.score).toBe(30);
    // Mêmes prévisions : rien à comparer.
    expect(
      reviewPlan(saved, before, origin, MORNING).evolution,
    ).toBeUndefined();
  });
});

describe('meilleures options', () => {
  const kinds = (data: Forecast, choice = plan(), now = MORNING) =>
    alternativesTo(choice, data, origin, now).map(({ kind }) => kind);

  it('doivent payer la route en plus', () => {
    // 100 minutes de plus : il faut 15 points.
    const at = (note: number) =>
      forecast({
        chamrousse: [day(LATER, { piste: 60 })],
        bessans: [day(LATER, { piste: note })],
      });
    expect(kinds(at(74), plan({ date: LATER }))).toEqual([]);
    expect(kinds(at(75), plan({ date: LATER }))).toEqual(['place']);
  });

  it('ne conseillent pas une station à peine moins mauvaise', () => {
    const data = forecast({
      chamrousse: [day(LATER, { piste: 5 })],
      bessans: [day(LATER, { piste: 39 })],
    });
    expect(kinds(data, plan({ date: LATER }))).toEqual([]);
  });

  it('proposent une autre discipline ou un créneau non prévu', () => {
    const data = forecast({
      chamrousse: [
        day(TODAY, { piste: 80 }, [
          { piste: 50, nordic: 70 },
          { piste: 60 },
          { piste: 90 },
        ]),
      ],
    });
    const found = alternativesTo(plan(), data, origin, MORNING);
    expect(found.map(({ kind }) => kind)).toEqual(['slot', 'practice']);
    expect(found[0]?.slots).toEqual([2]);
    expect(kinds(data, plan({ slots: [0, 1, 2] }))).toEqual([]);
  });

  it('ne regardent que les créneaux à venir', () => {
    const data = forecast({
      chamrousse: [
        day(TODAY, { piste: 80 }, [
          { piste: 90 },
          { piste: 50 },
          { piste: 50 },
        ]),
      ],
      bessans: [
        day(TODAY, { piste: 80 }, [{ piste: 0 }, { piste: 90 }, { piste: 90 }]),
      ],
    });
    const noon = new Date('2026-12-20T10:30:00Z');
    const choice = plan({ slots: [0, 1] });
    expect(alternativesTo(choice, data, origin, noon)[0]).toMatchObject({
      kind: 'place',
      slots: [1],
    });
    const night = new Date('2026-12-20T20:00:00Z');
    expect(kinds(data, choice, night)).toEqual([]);
  });
});
