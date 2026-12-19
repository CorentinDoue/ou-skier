import {
  HORIZONS,
  HORIZON_LABEL,
  PRACTICES,
  PRACTICE_LABEL,
  WORTH_IT_SCORE,
  horizonDates,
  planDay,
  type DayPlan,
  type HorizonId,
} from '@ski-planner/shared';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Suspense, lazy } from 'react';
import {
  Conditions,
  ConfidenceTag,
  Loading,
  bandFor,
  Page,
  ScoreBadge,
  SlotStrip,
  Tabs,
} from '../components/ui';
import { useForecast } from '../data';

// La carte embarque Leaflet : chargée après les recommandations.
const SnowMapSection = lazy(() => import('../components/SnowMapSection'));
import { formatDay, formatDrive } from '../format';
import { usePrefs } from '../prefs';

const DayCard = ({ plan }: { plan: DayPlan }) => {
  const { best } = plan;
  const worthIt = best !== undefined && best.result.score >= WORTH_IT_SCORE;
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
        <div className="flex items-center gap-3 px-4 py-3">
          <ScoreBadge score={best.result.score} size="lg" />
          <div className="min-w-0">
            {worthIt ? (
              <p className="font-medium leading-snug">
                {PRACTICE_LABEL[best.practice]}{' '}
                <span className="text-slate-500">à</span> {best.station.name}
              </p>
            ) : (
              <p className="font-medium leading-snug text-slate-600">
                Rien de convaincant ce jour-là
              </p>
            )}
            <div className="mt-1">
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
          {PRACTICES.map((practice) => {
            const top = plan.byPractice[practice];
            return (
              <li key={practice}>
                <Link
                  to="/jour/$date"
                  params={{ date: plan.date }}
                  search={{ p: practice }}
                  className="flex items-center gap-3 px-4 py-2.5 active:bg-slate-50"
                >
                  <ScoreBadge score={top?.result.score} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {PRACTICE_LABEL[practice]}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {top
                        ? `${top.station.name} · ${formatDrive(top.driveMin)}`
                        : 'Aucune station intégrée'}
                    </p>
                    {top && (
                      <div className="mt-1">
                        <Conditions band={bandFor(top.day, practice)} />
                      </div>
                    )}
                  </div>
                  <span aria-hidden className="text-slate-300">
                    ›
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export const HomePage = () => {
  const { data: forecast, isPending } = useForecast();
  const { origin } = usePrefs();
  const { h: horizon = 'today' } = useSearch({ from: '/' });
  const navigate = useNavigate();

  if (!forecast) return <Loading isPending={isPending} title="Ski planner" />;

  const dates = horizonDates(forecast.today)[horizon];
  return (
    <Page title="Ski planner" forecast={forecast} wide>
      <Tabs<HorizonId>
        options={HORIZONS.map((id) => ({ id, label: HORIZON_LABEL[id] }))}
        value={horizon}
        onChange={(id) =>
          void navigate({ to: '/', search: { h: id }, replace: true })
        }
      />
      {/* Sur grand écran : recommandations à gauche, carte fixe à droite. */}
      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-4 lg:space-y-0">
        <div className="space-y-4">
          {dates.map((date) => (
            <DayCard key={date} plan={planDay(forecast, date, origin)} />
          ))}
        </div>
        <div className="lg:sticky lg:top-28">
          <Suspense fallback={null}>
            <SnowMapSection
              forecast={forecast}
              date={dates[0] ?? forecast.today}
            />
          </Suspense>
        </div>
      </div>
    </Page>
  );
};
