import {
  PRACTICES,
  PRACTICE_LABEL,
  rankStations,
  type Practice,
  type RankedStation,
} from '@ou-skier/shared';
import {
  Link,
  useNavigate,
  useParams,
  useSearch,
} from '@tanstack/react-router';
import {
  Conditions,
  ConfidenceTag,
  Loading,
  bandFor,
  Page,
  ScoreBadge,
  SlotStrip,
  Tabs,
  scoreWhy,
} from '../components/ui';
import { useForecast } from '../data';
import { formatDay, formatDrive } from '../format';
import { usePrefs } from '../prefs';
import { useVariant, worstFirst } from '../variant';

const StationRow = ({
  entry,
  rank,
}: {
  entry: RankedStation;
  rank: number;
}) => (
  <li>
    <Link
      to="/station/$id"
      params={{ id: entry.station.id }}
      className="block rounded-2xl bg-white p-4 ring-1 ring-slate-200 active:bg-slate-50"
    >
      <div className="flex items-center gap-3">
        <ScoreBadge
          score={entry.result.score}
          size="lg"
          why={scoreWhy(entry.result, bandFor(entry.day, entry.practice))}
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-snug">
            <span className="text-slate-400">{rank}.</span> {entry.station.name}
          </p>
          <p className="text-xs text-slate-500">
            {entry.station.massif} · {formatDrive(entry.driveMin, entry.via)}
          </p>
        </div>
      </div>
      <div className="mt-2">
        <Conditions band={bandFor(entry.day, entry.practice)} />
      </div>
      <p className="mt-2 text-sm text-slate-700">
        {entry.result.reasons.join(' · ')}
      </p>
      <SlotStrip slots={entry.day.slots} practice={entry.practice} />
      <p className="mt-1 text-xs text-slate-500">
        Neige {entry.result.snowScore} · Météo {entry.result.weatherScore}
      </p>
      {entry.result.warnings.map((warning) => (
        <p
          key={warning}
          className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900"
        >
          {warning}
        </p>
      ))}
    </Link>
  </li>
);

export const DayPage = () => {
  const { date } = useParams({ from: '/jour/$date' });
  const { p: practice = 'piste' } = useSearch({ from: '/jour/$date' });
  const { data: forecast, isPending } = useForecast();
  const { origin } = usePrefs();
  const variant = useVariant().on;
  const navigate = useNavigate();
  const title = formatDay(date);

  if (!forecast) return <Loading isPending={isPending} title={title} />;

  const ranking = rankStations(forecast, date, practice, origin);
  const ranked = variant ? worstFirst(ranking) : ranking;
  return (
    <Page title={title} back departure forecast={forecast} wide>
      <Tabs<Practice>
        options={PRACTICES.map((id) => ({ id, label: PRACTICE_LABEL[id] }))}
        value={practice}
        onChange={(id) =>
          void navigate({
            to: '/jour/$date',
            params: { date },
            search: { p: id },
            replace: true,
          })
        }
      />
      {ranked[0] && (
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <ConfidenceTag confidence={ranked[0].day.confidence} />
          <span>Classement par compromis trajet / conditions</span>
        </div>
      )}
      {ranked.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">
          Aucune station intégrée ne propose cette pratique ce jour-là.
        </p>
      ) : (
        <ol className="grid gap-3 lg:grid-cols-2 lg:items-start">
          {ranked.map((entry, index) => (
            <StationRow key={entry.station.id} entry={entry} rank={index + 1} />
          ))}
        </ol>
      )}
    </Page>
  );
};
