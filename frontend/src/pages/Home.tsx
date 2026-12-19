import {
  PRACTICE_ACTIVITY,
  PRACTICE_LABEL,
  WORTH_IT_SCORE,
  forecastAtSlot,
  planDay,
  parisParts,
  planningDates,
  rankStations,
  skyOf,
  slotWindow,
  type DayPlan,
  type Forecast,
  type Departure,
  type HourWindow,
  type RankedStation,
} from '@ski-planner/shared';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Suspense, lazy } from 'react';
import { PracticeIcon, SkyIcon } from '../components/icons';
import {
  Conditions,
  ConfidenceTag,
  Loading,
  Page,
  PracticeTabs,
  ScoreBadge,
  SlotStrip,
  bandFor,
  scoreWhy,
} from '../components/ui';
import { useForecast } from '../data';
import { formatDay, formatDrive } from '../format';
import { usePrefs, type PracticeFilter } from '../prefs';

// La carte embarque Leaflet : chargée après les recommandations.
const SnowMapSection = lazy(() => import('../components/SnowMapSection'));

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  timeZone: 'UTC',
});

const why = (entry: RankedStation | undefined) =>
  entry && scoreWhy(entry.result, bandFor(entry.day, entry.practice));

const LONG_DAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

const nextDate = (date: string): string => {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
};

/** Le moment choisi, tel qu'il se lit dans le titre : « ce matin », « le … ». */
const whenLabel = (
  date: string,
  slot: number | undefined,
  today: string,
): string => {
  if (date === today) {
    return slot === undefined
      ? 'aujourd’hui'
      : (['ce matin', 'ce midi', 'cet après-midi'][slot] ?? 'aujourd’hui');
  }
  if (date === nextDate(today)) {
    return slot === undefined
      ? 'demain'
      : (['demain matin', 'demain midi', 'demain après-midi'][slot] ??
          'demain');
  }
  const day = `le ${LONG_DAY.format(new Date(`${date}T00:00:00Z`))}`;
  return slot === undefined
    ? day
    : `${day} ${['au matin', 'à midi', 'l’après-midi'][slot] ?? ''}`.trim();
};

const formatWindow = ([from, to]: HourWindow): string => `${from} h–${to} h`;

/** Libellés courts des créneaux, dans les cases de la frise. */
const SLOT_SHORT = ['Matin', 'Midi', 'Aprèm'];

/** Une case de la frise : un jour entier, ou un créneau d'un jour détaillé. */
interface Moment {
  date: string;
  slot?: number;
  window?: HourWindow;
  plan: DayPlan;
}

const DAY_CELL = 'w-14';
const SLOT_CELL = 'w-12';

const MomentButton = ({
  moment,
  name,
  selected,
  onSelect,
}: {
  moment: Moment;
  name: string;
  selected: boolean;
  onSelect: () => void;
}) => {
  const { best } = moment.plan;
  const band = best && bandFor(best.day, best.practice);
  const hours = moment.window ? moment.window[1] - moment.window[0] : 9;
  const label = moment.window
    ? `${formatDay(moment.date)}, ${formatWindow(moment.window)}`
    : formatDay(moment.date);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      aria-label={label}
      title={label}
      onClick={onSelect}
      className={`flex ${moment.window ? SLOT_CELL : DAY_CELL} shrink-0 flex-col items-center gap-0.5 rounded-xl py-1.5 text-xs tabular-nums transition-colors ${
        selected
          ? 'bg-night text-white'
          : 'bg-white text-slate-700 ring-1 ring-slate-200'
      }`}
    >
      <span
        className={`${selected ? 'text-white/80' : 'text-slate-500'} ${moment.window ? '' : 'font-semibold'}`}
      >
        {name}
      </span>
      {band ? (
        <SkyIcon kind={skyOf(band, hours)} size={22} />
      ) : (
        <span className="h-[22px]" />
      )}
      <ScoreBadge score={best?.result.score} size="sm" why={why(best)} />
    </button>
  );
};

/**
 * Frise des moments, commune aux recommandations et à la carte : trois cases
 * (matin, midi, après-midi) pour les jours détaillés, puis une par jour.
 */
const MomentStrip = ({
  days,
  date,
  slot,
  onChange,
}: {
  days: Moment[][];
  date: string;
  slot: number | undefined;
  onChange: (date: string, slot: number | undefined) => void;
}) => (
  <div
    className="-mx-4 flex items-end gap-3 overflow-x-auto px-4 pb-1"
    role="tablist"
  >
    {days.map((moments, index) => {
      const first = moments[0];
      if (!first) return null;
      const day = new Date(`${first.date}T00:00:00Z`);
      const dayName =
        index === 0
          ? 'Auj.'
          : index === 1
            ? 'Demain'
            : WEEKDAY.format(day).replace('.', '');
      const isSelected = (moment: Moment): boolean =>
        moment.date === date && moment.slot === slot;
      if (first.slot === undefined) {
        return (
          <MomentButton
            key={first.date}
            moment={first}
            name={`${dayName} ${day.getUTCDate()}`}
            selected={isSelected(first)}
            onSelect={() => onChange(first.date, undefined)}
          />
        );
      }
      return (
        <div key={first.date} className="flex shrink-0 flex-col gap-0.5">
          <span
            className={`text-center text-xs font-semibold ${first.date === date ? 'text-night' : 'text-slate-500'}`}
          >
            {dayName} {day.getUTCDate()}
          </span>
          <div className="flex gap-1">
            {moments.map((moment) => (
              <MomentButton
                key={moment.slot}
                moment={moment}
                name={SLOT_SHORT[moment.slot ?? 0] ?? ''}
                selected={isSelected(moment)}
                onSelect={() => onChange(moment.date, moment.slot)}
              />
            ))}
          </div>
        </div>
      );
    })}
  </div>
);

/** Ligne d'une option : note, discipline ou station, conditions. */
const OptionRow = ({
  entry,
  title,
  subtitle,
  date,
  toRanking,
}: {
  entry: RankedStation;
  title: string;
  subtitle: string;
  date: string;
  /** Mène au classement du jour plutôt qu'à la fiche de la station */
  toRanking: boolean;
}) => {
  const content = (
    <>
      <ScoreBadge score={entry.result.score} why={why(entry)} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          {toRanking && <PracticeIcon practice={entry.practice} />}
          {title}
        </p>
        <p className="truncate text-xs text-slate-500">{subtitle}</p>
        <div className="mt-1">
          <Conditions band={bandFor(entry.day, entry.practice)} />
        </div>
      </div>
      <span aria-hidden className="text-slate-300">
        ›
      </span>
    </>
  );
  const className = 'flex items-center gap-3 px-4 py-2.5 active:bg-slate-50';
  return toRanking ? (
    <Link
      to="/jour/$date"
      params={{ date }}
      search={{ p: entry.practice }}
      className={className}
    >
      {content}
    </Link>
  ) : (
    <Link
      to="/station/$id"
      params={{ id: entry.station.id }}
      className={className}
    >
      {content}
    </Link>
  );
};

/** Nombre de stations listées sous la recommandation d'une discipline. */
const TOP_STATIONS = 5;

const DayCard = ({
  plan,
  forecast,
  origin,
  filter,
  window,
}: {
  plan: DayPlan;
  forecast: Forecast;
  origin: Departure;
  filter: PracticeFilter;
  /** Créneau affiché ; la journée entière sinon */
  window?: HourWindow;
}) => {
  const reco = window ? 'Reco du créneau :' : 'Reco du jour :';
  const { best, topConditions } = plan;
  const worthIt = best !== undefined && best.result.score >= WORTH_IT_SCORE;
  const sameAsTop =
    topConditions !== undefined &&
    best !== undefined &&
    topConditions.station.id === best.station.id &&
    topConditions.practice === best.practice;
  const options: RankedStation[] =
    filter === 'all'
      ? Object.values(plan.byPractice)
      : rankStations(forecast, plan.date, filter, origin).slice(
          0,
          TOP_STATIONS,
        );
  return (
    <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <h2 className="font-semibold">
          {formatDay(plan.date)}
          {window && ` · ${formatWindow(window)}`}
        </h2>
        {best && <ConfidenceTag confidence={best.day.confidence} />}
      </div>

      {!best && (
        <p className="px-4 py-3 text-sm text-slate-500">
          Pas encore de prévision pour ce jour.
        </p>
      )}

      {best && (
        <div className="flex items-start gap-3 px-4 py-3">
          <ScoreBadge score={best.result.score} size="lg" why={why(best)} />
          <div className="min-w-0">
            {worthIt ? (
              <p className="font-medium leading-snug">
                <span className="text-slate-500">{reco}</span> aller faire{' '}
                {PRACTICE_ACTIVITY[best.practice]}{' '}
                <Link
                  to="/station/$id"
                  params={{ id: best.station.id }}
                  className="underline decoration-slate-300 underline-offset-2"
                >
                  {best.station.at}
                </Link>
                .
              </p>
            ) : (
              <p className="font-medium leading-snug text-slate-600">
                <span className="text-slate-500">{reco}</span> rien de
                convaincant, mieux vaut attendre.
              </p>
            )}
            <p className="mt-1 text-xs text-slate-500">
              {formatDrive(best.driveMin)}
              {best.driveMin > 0 && ' de route'}
            </p>
            {worthIt && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 ring-1 ring-emerald-200">
                  {sameAsTop
                    ? 'Meilleures conditions et meilleur compromis trajet / conditions'
                    : 'Meilleur compromis trajet / conditions'}
                </span>
                {!sameAsTop && topConditions && (
                  <Link
                    to="/station/$id"
                    params={{ id: topConditions.station.id }}
                    className="rounded-full bg-sky-50 px-2 py-0.5 font-medium text-sky-900 ring-1 ring-sky-200"
                  >
                    Meilleures conditions : {topConditions.station.name}
                    {filter === 'all' &&
                      topConditions.practice !== best.practice &&
                      ` (${PRACTICE_LABEL[topConditions.practice].toLowerCase()})`}{' '}
                    · {topConditions.result.score} ·{' '}
                    {formatDrive(topConditions.driveMin)}
                  </Link>
                )}
                <Link
                  to="/jour/$date"
                  params={{ date: plan.date }}
                  search={{ p: best.practice }}
                  className="font-medium text-night underline decoration-slate-300 underline-offset-2"
                >
                  Classement trajet / conditions ›
                </Link>
              </div>
            )}
            <div className="mt-1.5">
              <Conditions band={bandFor(best.day, best.practice)} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {best.result.reasons.join(' · ')}
            </p>
          </div>
        </div>
      )}
      {best && worthIt && !window && (
        <div className="px-4 pb-3">
          <SlotStrip slots={best.day.slots} practice={best.practice} />
        </div>
      )}

      {best && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {options.map((entry) => (
            <li key={`${entry.practice}-${entry.station.id}`}>
              {filter === 'all' ? (
                <OptionRow
                  entry={entry}
                  title={PRACTICE_LABEL[entry.practice]}
                  subtitle={`${entry.station.name} · ${formatDrive(entry.driveMin)}`}
                  date={plan.date}
                  toRanking
                />
              ) : (
                <OptionRow
                  entry={entry}
                  title={entry.station.name}
                  subtitle={`${entry.station.massif} · ${formatDrive(entry.driveMin)}`}
                  date={plan.date}
                  toRanking={false}
                />
              )}
            </li>
          ))}
          {filter !== 'all' && (
            <li>
              <Link
                to="/jour/$date"
                params={{ date: plan.date }}
                search={{ p: filter }}
                className="block px-4 py-2.5 text-sm font-medium text-night active:bg-slate-50"
              >
                Tout le classement ›
              </Link>
            </li>
          )}
        </ul>
      )}
    </section>
  );
};

/** Créneau en cours (ou le dernier) d'aujourd'hui, à défaut le matin. */
const defaultSlot = (moments: Moment[], isToday: boolean): number => {
  if (!isToday) return 0;
  const { hour } = parisParts(new Date());
  const current = moments.findIndex(
    (moment) => moment.window && hour < moment.window[1],
  );
  return current < 0 ? moments.length - 1 : current;
};

export const HomePage = () => {
  const { data: forecast, isPending } = useForecast();
  const { origin, practice: filter } = usePrefs();
  const { d: wanted, c: wantedSlot } = useSearch({ from: '/' });
  const navigate = useNavigate();

  if (!forecast) return <Loading isPending={isPending} title="Où skier" />;

  const only = filter === 'all' ? undefined : filter;
  // Les trois premiers jours sont détaillés en créneaux ; les derniers jours
  // n'ont pas toujours de prévision : on ne les montre pas.
  const days: Moment[][] = planningDates(forecast.today)
    .map((date): Moment[] => {
      const slots = [0, 1, 2].flatMap((slot): Moment[] => {
        const window = slotWindow(forecast, date, slot);
        if (!window) return [];
        const plan = planDay(
          forecastAtSlot(forecast, date, slot),
          date,
          origin,
          only,
        );
        return [{ date, slot, window, plan }];
      });
      return slots.length > 0
        ? slots
        : [{ date, plan: planDay(forecast, date, origin, only) }];
    })
    .filter(
      (moments, index) =>
        index === 0 || moments.some((moment) => moment.plan.best),
    );
  const day =
    days.find((moments) => moments[0]?.date === wanted) ?? days[0] ?? [];
  const isDetailed = day[0]?.slot !== undefined;
  const slot = isDetailed
    ? wantedSlot !== undefined && wantedSlot < day.length
      ? wantedSlot
      : defaultSlot(day, day[0]?.date === forecast.today)
    : undefined;
  const moment = day.find((item) => item.slot === slot) ?? day[0];
  if (!moment) return <Loading isPending={false} title="Où skier" />;
  const shown =
    slot === undefined ? forecast : forecastAtSlot(forecast, moment.date, slot);
  const go = (date: string, c: number | undefined): void =>
    void navigate({
      to: '/',
      search: { d: date, ...(c === undefined ? {} : { c }) },
      replace: true,
    });

  return (
    <Page
      title="Où skier"
      when={whenLabel(moment.date, slot, forecast.today)}
      forecast={forecast}
      wide
    >
      <PracticeTabs />
      <MomentStrip days={days} date={moment.date} slot={slot} onChange={go} />
      {/* Sur grand écran : recommandation à gauche, carte fixe à droite. */}
      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-4 lg:space-y-0">
        <DayCard
          plan={moment.plan}
          forecast={shown}
          origin={origin}
          filter={filter}
          window={moment.window}
        />
        <div className="lg:sticky lg:top-28">
          <Suspense fallback={null}>
            <SnowMapSection
              forecast={shown}
              date={moment.date}
              slot={slot}
              practice={filter}
            />
          </Suspense>
        </div>
      </div>
    </Page>
  );
};
