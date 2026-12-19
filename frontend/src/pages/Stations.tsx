import { PRACTICES, PRACTICE_LABEL, STATIONS_BY_ID } from '@ski-planner/shared';
import { Link } from '@tanstack/react-router';
import {
  Conditions,
  Loading,
  Page,
  ScoreBadge,
  bandFor,
} from '../components/ui';
import { useForecast } from '../data';
import { formatDrive } from '../format';
import { usePrefs } from '../prefs';

/** Toutes les stations intégrées, avec leurs conditions du jour. */
export const StationsPage = () => {
  const { data: forecast, isPending } = useForecast();
  const { origin } = usePrefs();
  if (!forecast) return <Loading isPending={isPending} title="Stations" />;

  const entries = forecast.stations
    .flatMap((item) => {
      const station = STATIONS_BY_ID[item.stationId];
      return station ? [{ station, today: item.days[0] }] : [];
    })
    .sort((a, b) => a.station.driveMin[origin] - b.station.driveMin[origin]);

  return (
    <Page title="Stations" forecast={forecast}>
      <p className="text-sm text-slate-600">
        Conditions d’aujourd’hui, de la plus proche à la plus lointaine.
      </p>
      <ul className="space-y-3">
        {entries.map(({ station, today }) => (
          <li key={station.id}>
            <Link
              to="/station/$id"
              params={{ id: station.id }}
              className="block rounded-2xl bg-white p-4 ring-1 ring-slate-200 active:bg-slate-50"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium leading-snug">{station.name}</p>
                  <p className="text-xs text-slate-500">
                    {station.massif} · {formatDrive(station.driveMin[origin])}
                  </p>
                </div>
                <div className="flex gap-2">
                  {PRACTICES.map((practice) => {
                    const result = today?.practices[practice];
                    if (!result) return null;
                    return (
                      <div
                        key={practice}
                        className="flex flex-col items-center gap-1"
                      >
                        <ScoreBadge score={result.score} />
                        <span className="text-[10px] text-slate-500">
                          {PRACTICE_LABEL[practice].replace('Alpin ', '')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              {today && (
                <div className="mt-2">
                  <Conditions band={bandFor(today)} />
                </div>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
};
