import {
  type BandDay,
  PRACTICES,
  STATIONS_BY_ID,
  planDay,
  rankStations,
  type DayForecast,
  type Departure,
  type Forecast,
  type Practice,
  type PracticeScore,
} from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import {
  bestSlot,
  buildMoments,
  dayLabel,
  findMoment,
  forecastAt,
  hoursOf,
  isPast,
  isWeekend,
  momentName,
  momentSearch,
  momentSummary,
  nextGoodMoment,
  parseMoment,
  parseSlot,
  slotsOf,
  stationMoment,
  timeline,
  whenLabel,
  withDayRisk,
  type When,
} from './moment';

const score = (value: number): PracticeScore => ({
  score: value,
  snowScore: value,
  weatherScore: value,
  baseFactor: 1,
  surface: 'powder',
  reasons: [],
  warnings: [],
});

const scores = (value: number): Record<Practice, PracticeScore> => ({
  nordic: score(value),
  piste: score(value - 10),
  powder: score(value - 20),
});

const TODAY = '2026-12-20';
const LATER = '2026-12-26';

const day = (
  date: string,
  whole: number,
  slots?: [number, number, number],
): DayForecast => ({
  date,
  leadDays: 0,
  confidence: 'high',
  bands: {},
  practices: scores(whole),
  ...(slots
    ? {
        slots: slots.map((value, index) => ({
          window: [8 + 3 * index, 11 + 3 * index] as [number, number],
          bands: {},
          practices: scores(value),
        })),
      }
    : {}),
});

// Deux stations du catalogue, dont l'ordre s'inverse entre le jour et le soir.
const [near, far] = Object.keys(STATIONS_BY_ID) as [string, string];
const forecast: Forecast = {
  generatedAt: '2026-12-20T06:00:00Z',
  today: TODAY,
  sources: {},
  stations: [
    {
      stationId: near,
      days: [day(TODAY, 97, [95, 96, 70]), day(LATER, 60)],
    },
    {
      stationId: far,
      days: [day(TODAY, 80, [60, 70, 100]), day(LATER, 90)],
    },
  ],
};
const origin: Departure = {
  id: 'ici',
  name: 'Ici',
  min: { [near]: 60, [far]: 115 },
};

describe('moment choisi', () => {
  it('se lit dans le titre', () => {
    expect(whenLabel(TODAY, 2, TODAY)).toBe('cet après-midi');
    expect(whenLabel(TODAY, undefined, TODAY)).toBe('aujourd’hui');
    expect(whenLabel('2026-12-21', 0, TODAY)).toBe('demain matin');
    expect(whenLabel(LATER, undefined, TODAY)).toBe('le samedi 26 décembre');
  });

  it('n’accepte que les trois créneaux dans l’adresse', () => {
    expect([0, 1, 2, '1'].map(parseSlot)).toEqual([0, 1, 2, 1]);
    expect([3, -1, 'midi', '', null, undefined].map(parseSlot)).toEqual(
      Array.from({ length: 6 }, () => undefined),
    );
  });

  it('ne propose des créneaux que pour les jours détaillés', () => {
    expect(slotsOf(forecast, TODAY)).toEqual([
      { slot: 0, window: [8, 11] },
      { slot: 1, window: [11, 14] },
      { slot: 2, window: [14, 17] },
    ]);
    expect(slotsOf(forecast, LATER)).toEqual([]);
  });

  it('met la recommandation du moment en tête du classement, même note', () => {
    const moments = [
      ...[undefined, 0, 1, 2].map((slot) => ({ date: TODAY, slot })),
      { date: LATER, slot: undefined },
    ];
    for (const { date, slot } of moments) {
      const shown = forecastAt(forecast, date, slot);
      for (const only of [undefined, ...PRACTICES]) {
        const { best } = planDay(shown, date, origin, only);
        const [first] = rankStations(shown, date, best!.practice, origin);
        expect(first?.station.id).toBe(best!.station.id);
        expect(first?.result.score).toBe(best!.result.score);
      }
    }
    // L'après-midi renverse bien l'ordre du jour : le créneau compte.
    const top = (slot?: number) =>
      planDay(forecastAt(forecast, TODAY, slot), TODAY, origin).best?.station
        .id;
    expect(top()).toBe(near);
    expect(top(2)).toBe(far);
  });

  it('rend le même objet pour un même moment', () => {
    const shown = forecastAt(forecast, TODAY, 2);
    expect(forecastAt(forecast, TODAY, 2)).toBe(shown);
    expect(forecastAt(forecast, TODAY, 1)).not.toBe(shown);
    // Un nouveau fichier est bien relu.
    expect(forecastAt({ ...forecast }, TODAY, 2)).not.toBe(shown);
  });

  it('mesure la durée d’un moment', () => {
    expect(hoursOf([8, 11])).toBe(3);
    expect(hoursOf(undefined)).toBe(9);
  });
});

/** Instant d'une heure de Paris en hiver (UTC+1). */
const paris = (date: string, time: string): Date =>
  new Date(`${date}T${time}:00+01:00`);

const TOMORROW = '2026-12-21';
/** Prévision réaliste : trois jours en créneaux, puis des jours entiers. */
const planned = (today: string, scoresOf: Record<string, number> = {}) => {
  const dates = [today, '2026-12-21', '2026-12-22', LATER, '2026-12-27'].filter(
    (date, index, all) => date >= today && all.indexOf(date) === index,
  );
  return {
    ...forecast,
    today,
    stations: [
      {
        stationId: near,
        days: dates.map((date, index) => {
          const value = scoresOf[date] ?? 80;
          return day(
            date,
            value,
            index < 3 ? [value, value, value] : undefined,
          );
        }),
      },
    ],
  } satisfies Forecast;
};
const chosen = (now: Date, search = {}, data = planned(TODAY)) => {
  const moment = findMoment(
    buildMoments(data, origin, undefined, now),
    search,
    now,
  );
  return moment && momentSearch(moment);
};

describe('moment par défaut', () => {
  it.each([
    ['07:00', { d: TODAY, c: 0 }],
    ['10:59', { d: TODAY, c: 0 }],
    ['11:00', { d: TODAY, c: 1 }],
    ['12:30', { d: TODAY, c: 1 }],
    ['16:59', { d: TODAY, c: 2 }],
    // Le dernier créneau se termine à 17 h : place à demain matin.
    ['17:00', { d: TOMORROW, c: 0 }],
    ['18:00', { d: TOMORROW, c: 0 }],
    ['23:59', { d: TOMORROW, c: 0 }],
  ])('à %s', (time, expected) => {
    expect(chosen(paris(TODAY, time))).toEqual(expected);
  });

  it('respecte l’adresse, même pour un créneau passé', () => {
    const evening = paris(TODAY, '18:00');
    expect(chosen(evening, { d: TODAY, c: 0 })).toEqual({ d: TODAY, c: 0 });
    expect(chosen(evening, { d: LATER })).toEqual({ d: LATER });
    // Sans créneau : le premier à venir, sinon le dernier du jour demandé.
    expect(chosen(paris(TODAY, '12:30'), { d: TODAY })).toEqual({
      d: TODAY,
      c: 1,
    });
    expect(chosen(evening, { d: TODAY })).toEqual({ d: TODAY, c: 2 });
    // Un jour entier n'a pas de créneau ; un jour inconnu est ignoré.
    expect(chosen(evening, { d: LATER, c: 1 })).toEqual({ d: LATER });
    expect(chosen(evening, { d: '2020-01-01' })).toEqual({ d: TOMORROW, c: 0 });
  });
});

describe('plan des moments', () => {
  it('prend celui qu’on lui donne, pour chaque moment', () => {
    const now = paris(TODAY, '07:00');
    const seen: string[] = [];
    const days = buildMoments(
      planned(TODAY),
      origin,
      undefined,
      now,
      (forecast, date, from, only) => {
        seen.push(date);
        return { ...planDay(forecast, date, from, only), best: undefined };
      },
    );
    const moments = days.flat();
    expect(seen.length).toBeGreaterThan(0);
    expect(moments.length).toBeGreaterThan(0);
    expect(moments.every((moment) => moment.plan.best === undefined)).toBe(
      true,
    );
    // Sans recommandation, seul le jour même reste proposé.
    expect(days.map((moments) => moments[0]?.date)).toEqual([TODAY]);
  });
});

describe('vrai jour à Paris', () => {
  it('suit l’horloge et non le fichier, resté à la veille', () => {
    const now = paris(TOMORROW, '07:00');
    const days = buildMoments(planned(TODAY), origin, undefined, now);
    expect(days[0]?.[0]?.date).toBe(TOMORROW);
    expect(chosen(now)).toEqual({ d: TOMORROW, c: 0 });
    expect(dayLabel(TOMORROW, TOMORROW)).toBe('Auj. 21');
    expect(whenLabel(TOMORROW, 0, TOMORROW)).toBe('ce matin');
  });

  it('ne propose rien quand toute la prévision est passée', () => {
    const now = paris('2027-02-01', '09:00');
    expect(buildMoments(planned(TODAY), origin, undefined, now)).toEqual([]);
    expect(chosen(now)).toBeUndefined();
  });

  it('change de jour à minuit à Paris, hiver comme été', () => {
    const whole = { date: TODAY };
    expect(isPast(whole, new Date('2026-12-20T22:59:00Z'))).toBe(false);
    expect(isPast(whole, new Date('2026-12-20T23:00:00Z'))).toBe(true);
    // Nuit du passage à l'heure d'été : minuit est encore à UTC+1, 17 h à UTC+2.
    const spring = { date: '2026-03-29', window: [14, 17] as [number, number] };
    expect(
      isPast({ date: '2026-03-28' }, new Date('2026-03-28T23:00:00Z')),
    ).toBe(true);
    expect(isPast(spring, new Date('2026-03-29T14:59:00Z'))).toBe(false);
    expect(isPast(spring, new Date('2026-03-29T15:00:00Z'))).toBe(true);
    expect(dayLabel('2026-03-30', '2026-03-29')).toBe('Demain 30');
  });
});

describe('prochaine bonne fenêtre', () => {
  const bad = { [TODAY]: 20, [TOMORROW]: 30, '2026-12-22': 39, [LATER]: 40 };

  it('saute les moments sous le seuil', () => {
    const now = paris(TODAY, '12:30');
    const days = buildMoments(planned(TODAY, bad), origin, undefined, now);
    const next = nextGoodMoment(days, { date: TODAY, slot: 1 }, now);
    expect(next && momentSearch(next)).toEqual({ d: LATER });
  });

  it('ne propose pas un créneau déjà passé', () => {
    const now = paris(TODAY, '18:00');
    const days = buildMoments(planned(TODAY), origin, undefined, now);
    const next = nextGoodMoment(days, { date: TODAY, slot: 0 }, now);
    expect(next && momentSearch(next)).toEqual({ d: TOMORROW, c: 0 });
  });

  it('dit quand il n’y en a pas', () => {
    const now = paris(TODAY, '08:00');
    const days = buildMoments(
      planned(TODAY, { ...bad, [LATER]: 10, '2026-12-27': 10 }),
      origin,
      undefined,
      now,
    );
    expect(nextGoodMoment(days, { date: TODAY, slot: 0 }, now)).toBeUndefined();
  });
});

describe('cases de la frise', () => {
  it('reconnaît le week-end', () => {
    expect([LATER, '2026-12-27', '2026-12-28'].map(isWeekend)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('donne le jour, le créneau, la note et son palier', () => {
    const now = paris(TODAY, '12:30');
    const days = buildMoments(planned(TODAY), origin, undefined, now);
    expect(momentName(days[0]![0]!, now)).toBe(
      'Dimanche 20 décembre, week-end, matin, de 8 h à 11 h, passé, note 80 sur 100, très bon',
    );
    expect(momentName(days[1]![2]!, now)).toBe(
      'Lundi 21 décembre, après-midi, de 14 h à 17 h, note 80 sur 100, très bon',
    );
  });

  it('résume la recommandation en une phrase', () => {
    const now = paris(TODAY, '08:00');
    const days = buildMoments(
      planned(TODAY, { [TOMORROW]: 20 }),
      origin,
      undefined,
      now,
    );
    expect(momentSummary(days[0]![0]!, TODAY)).toMatch(
      /^Ce matin : .+, ski .+, note 80 sur 100, très bon\.$/,
    );
    expect(momentSummary(days[1]![1]!, TODAY)).toBe(
      'Demain midi : rien de convaincant.',
    );
  });

  it('lit le moment dans l’adresse', () => {
    expect(parseMoment({ d: LATER, c: '2', x: 1 })).toEqual({ d: LATER, c: 2 });
    expect(parseMoment({ d: 'samedi', c: 7 })).toEqual({});
  });
});

describe('risque d’avalanche d’un créneau', () => {
  it('reprend celui du jour, que le fichier ne donne pas par créneau', () => {
    const band = { altM: 2500 } as BandDay;
    const source = day(TODAY, 80, [80, 80, 80]);
    const risky: Forecast = {
      ...forecast,
      stations: [
        {
          stationId: near,
          days: [
            {
              ...source,
              bands: { high: { ...band, avalancheRisk: 4 } },
              slots: (source.slots ?? []).map((slot) => ({
                ...slot,
                bands: { high: { ...band, window: slot.window } },
              })),
            },
          ],
        },
      ],
    };
    const first = forecastAt(risky, TODAY, 1).stations[0]!.days[0]!;
    expect(first.bands.high?.avalancheRisk).toBe(4);
    // Sans bulletin, rien n'est inventé.
    expect(withDayRisk({ high: band }, { bands: {} })).toEqual({ high: band });
  });
});

describe('fiche d’une station', () => {
  const now = paris(TODAY, '07:00');
  const scoreOnPage = (id: string, practice: Practice, search = {}) =>
    stationMoment(forecast, id, search, now)?.day?.practices[practice]?.score;

  it('a la note de la page d’où l’on vient, pour chaque moment', () => {
    // Accueil, carte et classement d'un créneau ; puis classement d'une
    // journée entière, même détaillée (lien sans créneau).
    const moments = [...timeline(forecast, now).flat(), { date: TODAY }];
    const compared = moments.flatMap(({ date, slot }: When) =>
      PRACTICES.flatMap((practice) =>
        rankStations(
          forecastAt(forecast, date, slot),
          date,
          practice,
          origin,
        ).map((entry) => {
          const search = momentSearch({ date, slot });
          expect(scoreOnPage(entry.station.id, practice, search)).toBe(
            entry.result.score,
          );
          return entry;
        }),
      ),
    );
    expect(compared.length).toBeGreaterThan(10);
  });

  it('prend sans demande le moment par défaut de l’accueil', () => {
    const home = findMoment(
      buildMoments(forecast, origin, undefined, now),
      {},
      now,
    )!;
    const shown = (search = {}) =>
      stationMoment(forecast, near, search, now)?.when;
    expect(shown()).toEqual({
      date: home.date,
      slot: home.slot,
      window: home.window,
    });
    // Un vieux lien ne montre pas un jour passé.
    expect(shown({ d: '2026-12-01' })).toEqual(shown());
  });

  it('montre la journée d’une station sans détail par créneau', () => {
    const bare: Forecast = {
      ...forecast,
      stations: [
        ...forecast.stations.slice(0, 1),
        { stationId: far, days: [day(TODAY, 80)] },
      ],
    };
    const shown = stationMoment(bare, far, { d: TODAY, c: 1 }, now);
    expect(shown?.when).toEqual({ date: TODAY });
    expect(shown?.day?.practices.nordic?.score).toBe(80);
  });

  it('donne le meilleur créneau qui n’est pas terminé', () => {
    const [today, later] = forecast.stations[0]!.days;
    // Notes 95, 96, 70 : midi, puis l'après-midi une fois midi passé.
    expect(bestSlot(today, 'nordic', now)).toMatchObject({
      slot: 1,
      score: 96,
    });
    const at = (time: string) =>
      bestSlot(today, 'nordic', paris(TODAY, time))?.slot;
    expect(at('14:00')).toBe(2);
    expect(at('17:00')).toBeUndefined();
    // L'après-midi n'est que le meilleur créneau restant, pas celui du jour.
    expect(bestSlot(today, 'nordic', now)?.remaining).toBe(false);
    expect(bestSlot(today, 'nordic', paris(TODAY, '14:00'))?.remaining).toBe(
      true,
    );
    expect(bestSlot(later, 'nordic', now)).toBeUndefined();
  });
});
