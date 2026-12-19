import {
  PRACTICE_SHORT,
  STATIONS_BY_ID,
  skyOf,
  type DayForecast,
  type Practice,
} from '@ski-planner/shared';
import { Link } from '@tanstack/react-router';
import { SkyIcon } from '../components/icons';
import {
  Conditions,
  Loading,
  Page,
  PracticeTabs,
  ScoreBadge,
  bandFor,
  scoreWhy,
} from '../components/ui';
import { useForecast } from '../data';
import { formatDrive, formatTemp } from '../format';
import { shownPractices, usePrefs } from '../prefs';

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  timeZone: 'UTC',
});

/**
 * Frise des dix prochains jours : ciel, température, neige tombée et meilleure
 * note, pour repérer d'un coup d'œil les bonnes fenêtres.
 */
const Timeline = ({
  days,
  practices,
}: {
  days: DayForecast[];
  practices: Practice[];
}) => (
  <div className="-mx-4 mt-3 overflow-x-auto px-4">
    <ol className="flex gap-1">
      {days.map((day) => {
        const [top] = practices
          .flatMap((practice) => {
            const result = day.practices[practice];
            return result ? [{ practice, result }] : [];
          })
          .sort((a, b) => b.result.score - a.result.score);
        const band = bandFor(day, top?.practice);
        if (!band || !top) return null;
        const snow = Math.round(band.snow24hCm);
        const date = new Date(`${day.date}T00:00:00Z`);
        const weekend = [0, 6].includes(date.getUTCDay());
        return (
          <li
            key={day.date}
            className={`flex w-11 shrink-0 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] tabular-nums ${
              weekend ? 'bg-sky-100' : 'bg-slate-50'
            }`}
          >
            <span className="text-slate-500">
              {WEEKDAY.format(date).replace('.', '')}
            </span>
            <span className="font-medium text-slate-900">
              {date.getUTCDate()}
            </span>
            <SkyIcon kind={skyOf(band)} size={20} />
            <span className="text-slate-700">{formatTemp(band.tMeanDayC)}</span>
            <span
              className={
                snow >= 1 ? 'font-semibold text-sky-700' : 'text-slate-300'
              }
              title="Neige tombée dans les 24 h précédentes"
            >
              {snow >= 1 ? `+${snow}` : '·'}
            </span>
            <span className="mt-0.5">
              <ScoreBadge
                score={top.result.score}
                size="sm"
                why={scoreWhy(top.result, band)}
              />
            </span>
          </li>
        );
      })}
    </ol>
    <p className="mt-1 text-[10px] text-slate-400">
      Ciel · température · neige tombée la veille (cm) · meilleure note
    </p>
  </div>
);

/** Toutes les stations intégrées, avec leurs conditions du jour. */
export const StationsPage = () => {
  const { data: forecast, isPending } = useForecast();
  const { origin, practice: filter } = usePrefs();
  if (!forecast) return <Loading isPending={isPending} title="Stations" />;
  const practices = shownPractices(filter);

  const entries = forecast.stations
    .flatMap((item) => {
      const station = STATIONS_BY_ID[item.stationId];
      return station &&
        practices.some((practice) => station.practices.includes(practice))
        ? [{ station, today: item.days[0], days: item.days.slice(0, 10) }]
        : [];
    })
    .sort(
      (a, b) =>
        (origin.min[a.station.id] ?? Infinity) -
        (origin.min[b.station.id] ?? Infinity),
    );

  return (
    <Page title="Stations" forecast={forecast} wide>
      <PracticeTabs />
      <p className="text-sm text-slate-600">
        Conditions d’aujourd’hui, de la plus proche à la plus lointaine depuis{' '}
        {origin.name}.
      </p>
      <ul className="grid gap-3 lg:grid-cols-2">
        {entries.map(({ station, today, days }) => (
          <li key={station.id} className="min-w-0">
            <Link
              to="/station/$id"
              params={{ id: station.id }}
              className="block rounded-2xl bg-white p-4 ring-1 ring-slate-200 active:bg-slate-50"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium leading-snug">{station.name}</p>
                  <p className="text-xs text-slate-500">
                    {station.massif}
                    {origin.min[station.id] !== undefined &&
                      ` · ${formatDrive(origin.min[station.id] as number)}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  {practices.map((practice) => {
                    const result = today?.practices[practice];
                    if (!result) return null;
                    return (
                      <div
                        key={practice}
                        className="flex flex-col items-center gap-1"
                      >
                        <ScoreBadge
                          score={result.score}
                          why={scoreWhy(
                            result,
                            today && bandFor(today, practice),
                          )}
                        />
                        <span className="text-[10px] text-slate-500">
                          {PRACTICE_SHORT[practice]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              {today && (
                <div className="mt-2">
                  <Conditions
                    band={bandFor(today, filter === 'all' ? undefined : filter)}
                  />
                </div>
              )}
              <Timeline days={days} practices={practices} />
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
};
