import {
  PRACTICE_ACTIVITY,
  PRACTICE_LABEL,
  WORTH_IT_SCORE,
  planDay,
  planningDates,
  rankStations,
  skyOf,
  type DayPlan,
  type Forecast,
  type Departure,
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

/**
 * Choix du jour, commun aux recommandations et à la carte : pour chaque jour,
 * le ciel et la note de la meilleure option.
 */
const DayStrip = ({
  plans,
  value,
  onChange,
}: {
  plans: DayPlan[];
  value: string;
  onChange: (date: string) => void;
}) => (
  <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1" role="tablist">
    {plans.map((plan, index) => {
      const { best } = plan;
      const band = best && bandFor(best.day, best.practice);
      const day = new Date(`${plan.date}T00:00:00Z`);
      const selected = plan.date === value;
      const name =
        index === 0
          ? 'Auj.'
          : index === 1
            ? 'Demain'
            : WEEKDAY.format(day).replace('.', '');
      return (
        <button
          key={plan.date}
          type="button"
          role="tab"
          aria-selected={selected}
          aria-label={formatDay(plan.date)}
          onClick={() => onChange(plan.date)}
          className={`flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-xl py-1.5 text-xs tabular-nums transition-colors ${
            selected
              ? 'bg-night text-white'
              : 'bg-white text-slate-700 ring-1 ring-slate-200'
          }`}
        >
          <span className={selected ? 'text-white/80' : 'text-slate-500'}>
            {name}
          </span>
          <span className="font-semibold">{day.getUTCDate()}</span>
          {band ? (
            <SkyIcon kind={skyOf(band)} size={22} />
          ) : (
            <span className="h-[22px]" />
          )}
          <ScoreBadge score={best?.result.score} size="sm" why={why(best)} />
        </button>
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
}: {
  plan: DayPlan;
  forecast: Forecast;
  origin: Departure;
  filter: PracticeFilter;
}) => {
  const { best, closer } = plan;
  const worthIt = best !== undefined && best.result.score >= WORTH_IT_SCORE;
  const gain = best && closer ? best.result.score - closer.result.score : 0;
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
        <h2 className="font-semibold">{formatDay(plan.date)}</h2>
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
                <span className="text-slate-500">Reco du jour :</span> aller
                faire {PRACTICE_ACTIVITY[best.practice]}{' '}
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
                <span className="text-slate-500">Reco du jour :</span> rien de
                convaincant, mieux vaut attendre.
              </p>
            )}
            <p className="mt-1 text-xs text-slate-500">
              {formatDrive(best.driveMin)}
              {best.driveMin > 0 && ' de route'}
              {worthIt &&
                closer &&
                gain > 0 &&
                ` · +${gain} points par rapport à ${closer.station.name} (${formatDrive(closer.driveMin)})`}
            </p>
            <div className="mt-1.5">
              <Conditions band={bandFor(best.day, best.practice)} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {best.result.reasons.join(' · ')}
            </p>
          </div>
        </div>
      )}
      {best && worthIt && (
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

export const HomePage = () => {
  const { data: forecast, isPending } = useForecast();
  const { origin, practice: filter } = usePrefs();
  const { d: wanted } = useSearch({ from: '/' });
  const navigate = useNavigate();

  if (!forecast) return <Loading isPending={isPending} title="Où skier" />;

  const only = filter === 'all' ? undefined : filter;
  // Les derniers jours n'ont pas toujours de prévision : on ne les montre pas.
  const plans = planningDates(forecast.today)
    .map((date) => planDay(forecast, date, origin, only))
    .filter((item, index) => index === 0 || item.best !== undefined);
  const plan = plans.find((item) => item.date === wanted) ?? plans[0];
  if (!plan) return <Loading isPending={false} title="Où skier" />;

  return (
    <Page title="Où skier" forecast={forecast} wide>
      <PracticeTabs />
      <DayStrip
        plans={plans}
        value={plan.date}
        onChange={(date) =>
          void navigate({ to: '/', search: { d: date }, replace: true })
        }
      />
      {/* Sur grand écran : recommandation à gauche, carte fixe à droite. */}
      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-4 lg:space-y-0">
        <DayCard
          plan={plan}
          forecast={forecast}
          origin={origin}
          filter={filter}
        />
        <div className="lg:sticky lg:top-28">
          <Suspense fallback={null}>
            <SnowMapSection
              forecast={forecast}
              date={plan.date}
              practice={filter}
            />
          </Suspense>
        </div>
      </div>
    </Page>
  );
};
