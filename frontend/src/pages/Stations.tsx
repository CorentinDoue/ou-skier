import {
  PRACTICE_SHORT,
  STATIONS_BY_ID,
  SKY_LABEL,
  skyOf,
  type DayForecast,
  type HourWindow,
  type Practice,
  type Station,
} from '@ou-skier/shared';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { FavoriteButton } from '../components/FavoriteButton';
import { MomentStrip } from '../components/MomentStrip';
import { SearchIcon, SkyIcon } from '../components/icons';
import { Outdated, Page, Waiting } from '../components/Page';
import { PracticeSwitch, RadioTabs } from '../components/RadioTabs';
import { STATIONS_SKELETON } from '../components/states';
import { COVER_LINK, Conditions, ScoreBadge } from '../components/ui';
import { useForecast } from '../data';
import { formatDay, formatDrive } from '../format';
import { useNow } from '../hooks';
import {
  findMoment,
  forecastAt,
  hoursOf,
  isWeekend,
  momentSearch,
  timeline,
  whenLabel,
  type When,
} from '../moment';
import { shownPractices, usePrefs } from '../prefs';
import { scoreBand, scoreFill } from '../scoreColor';
import { matchesQuery } from '../search';
import { sortStations, type StationSort } from '../stationSort';
import { bandFor, whyOf } from '../why';

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  timeZone: 'UTC',
});

/** Jours montrés dans la mini-frise. */
const STRIP_DAYS = 7;

/** Meilleure note d'une journée parmi les disciplines montrées. */
const bestScore = (
  day: DayForecast | undefined,
  practices: Practice[],
): number | undefined => {
  const scores = practices.flatMap((id) => day?.practices[id]?.score ?? []);
  return scores.length > 0 ? Math.max(...scores) : undefined;
};

/** Discipline la mieux notée d'une journée, parmi celles montrées. */
const bestPractice = (
  day: DayForecast,
  practices: Practice[],
): Practice | undefined =>
  practices
    .filter((id) => day.practices[id] !== undefined)
    .sort(
      (a, b) => (day.practices[b]?.score ?? 0) - (day.practices[a]?.score ?? 0),
    )[0];

/**
 * Les sept prochains jours : ciel, meilleure note et neige tombée en 24 h,
 * pour repérer d'un coup d'œil où et quand il neige, et quand il fait beau. Un aperçu, pas un choix : lu
 * d'un bloc par les lecteurs d'écran, sans étape au clavier.
 */
const DayStrip = ({
  days,
  practices,
  window,
}: {
  days: DayForecast[];
  practices: Practice[];
  /** Créneau du premier jour, s'il n'est montré que sur ce créneau */
  window: HourWindow | undefined;
}) => {
  const cells = days.map((day, index) => {
    const practice = bestPractice(day, practices);
    const band = practice && bandFor(day, practice);
    return {
      date: day.date,
      score: bestScore(day, practices),
      snow: band ? Math.round(band.snow24hCm) : 0,
      sky: band && skyOf(band, hoursOf(index === 0 ? window : undefined)),
    };
  });
  return (
    <ol
      role="img"
      aria-label={`${STRIP_DAYS} prochains jours : ${cells
        .map(
          ({ date, score, snow, sky }) =>
            `${formatDay(date).toLowerCase()}, ${
              score === undefined ? 'pas de note' : `note ${score}`
            }${sky ? `, ${SKY_LABEL[sky].toLowerCase()}` : ''}${
              snow >= 1 ? `, ${snow} cm de neige en 24 h` : ''
            }`,
        )
        .join(' ; ')}`}
      className="day-band grid max-w-96 grid-cols-7 text-center text-xs leading-4 tabular-nums"
    >
      {cells.map(({ date, score, snow, sky }) => {
        const weekend = isWeekend(date);
        return (
          <li
            key={date}
            className={`flex flex-col items-center gap-0.5 py-1 ${
              weekend ? 'day-weekend' : ''
            }`}
          >
            <span
              className={weekend ? 'font-semibold' : 'text-base-content/70'}
            >
              {WEEKDAY.format(new Date(`${date}T00:00:00Z`)).replace('.', '')}
            </span>
            {sky ? (
              <SkyIcon kind={sky} size={18} />
            ) : (
              <span className="h-[18px]" />
            )}
            <span
              data-palier={score === undefined ? 'none' : scoreBand(score).id}
              className="note note-xs"
              style={score === undefined ? undefined : scoreFill(score)}
            >
              {score ?? '–'}
            </span>
            <span
              className={
                snow >= 1
                  ? 'font-semibold text-secondary'
                  : 'text-base-content/70'
              }
            >
              {snow >= 1 ? `+${snow}` : '·'}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

/** Ligne de la liste, prête à trier. */
interface Item {
  station: Station;
  name: string;
  driveMin: number | undefined;
  score: number | undefined;
  /** Prévision au moment montré */
  day: DayForecast | undefined;
  days: DayForecast[];
}

const StationItem = ({
  item: { station, driveMin, day, days },
  when,
  practices,
  onFavorite,
}: {
  item: Item;
  when: When;
  practices: Practice[];
  onFavorite: () => void;
}) => (
  <li className="card min-w-0 bg-base-100 py-2 pl-1 pr-3 shadow-card transition-shadow hover:ring-1 hover:ring-primary">
    <div className="flex items-center gap-1">
      <FavoriteButton
        station={station}
        onToggle={onFavorite}
        className="relative z-1 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <h3 className="font-medium leading-snug">
          <Link
            to="/station/$id"
            params={{ id: station.id }}
            search={momentSearch(when)}
            className={COVER_LINK}
          >
            {station.name}
          </Link>
        </h3>
        <p className="text-xs text-base-content/70">
          {driveMin !== undefined && (
            <span className="font-medium whitespace-nowrap text-base-content">
              {formatDrive(driveMin)}
            </span>
          )}
          {driveMin !== undefined && '\u00a0· '}
          {station.massif}
        </p>
      </div>
      <ul className="ml-2 flex shrink-0 gap-2">
        {practices
          .filter((practice) => station.practices.includes(practice))
          .map((practice) => (
            <li key={practice} className="flex flex-col items-center gap-1">
              <ScoreBadge
                score={day?.practices[practice]?.score}
                why={day && whyOf(station, practice, day, when)}
              />
              {practices.length > 1 && (
                <span className="text-xs">{PRACTICE_SHORT[practice]}</span>
              )}
            </li>
          ))}
      </ul>
    </div>
    {/* Sous le nom : les conditions du moment, puis les jours suivants. */}
    <div className="space-y-2 pb-1 pl-11 pt-1">
      <Conditions
        band={
          day && bandFor(day, practices.length === 1 ? practices[0] : undefined)
        }
        window={when.window}
      />
      <DayStrip days={days} practices={practices} window={when.window} />
    </div>
  </li>
);

const SORT_TABS: { id: StationSort; label: string }[] = [
  { id: 'distance', label: 'Distance' },
  { id: 'note', label: 'Note' },
  { id: 'nom', label: 'A–Z' },
];

/** Toutes les stations intégrées, au moment choisi dans la frise. */
export const StationsPage = () => {
  const forecastQuery = useForecast();
  const forecast = forecastQuery.data;
  const { origin, practice: filter, setPractice, favorites } = usePrefs();
  const { q = '', tri, d, c } = useSearch({ from: '/stations' });
  const now = useNow();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  // La saisie est locale, et recopiée dans l'adresse : elle est retrouvée au
  // retour d'une fiche, sans attendre le routeur à chaque lettre.
  const [query, setQuery] = useState(q);
  useEffect(() => {
    if (document.activeElement !== input.current) setQuery(q);
  }, [q]);
  // L'étoile change la ligne de liste : le clavier reste sur la même étoile.
  const moved = useRef<string>(undefined);
  useEffect(() => {
    if (moved.current === undefined) return;
    document
      .querySelector<HTMLElement>(`[data-favorite="${moved.current}"]`)
      ?.focus({ preventScroll: true });
    moved.current = undefined;
  }, [favorites]);

  if (!forecast) {
    return (
      <Waiting
        query={forecastQuery}
        skeleton={STATIONS_SKELETON}
        title="Stations"
        heading="Les stations"
        wide
      />
    );
  }
  const days = timeline(forecast, now);
  const when = findMoment(days, { d, c }, now);
  if (!when) {
    return (
      <Outdated
        title="Stations"
        forecast={forecast}
        onRetry={() => void forecastQuery.refetch()}
      />
    );
  }
  const sort = tri ?? 'distance';
  const go = (change: { q?: string; tri?: StationSort }): void => {
    const asked = { q: query, tri: sort, ...change };
    void navigate({
      to: '/stations',
      search: {
        d,
        c,
        ...(asked.q === '' ? {} : { q: asked.q }),
        ...(asked.tri === 'distance' ? {} : { tri: asked.tri }),
      },
      replace: true,
      resetScroll: false,
    });
  };
  const search = (next: string): void => {
    setQuery(next);
    go({ q: next });
  };

  const practices = shownPractices(filter);
  const atMoment = new Map(
    forecastAt(forecast, when.date, when.slot).stations.map((item) => [
      item.stationId,
      item.days.find((day) => day.date === when.date),
    ]),
  );
  const shown = sortStations(
    forecast.stations.flatMap((item): Item[] => {
      const station = STATIONS_BY_ID[item.stationId];
      if (
        !station ||
        !practices.some((id) => station.practices.includes(id)) ||
        !matchesQuery(station, query)
      ) {
        return [];
      }
      const day = atMoment.get(station.id);
      return [
        {
          station,
          name: station.name,
          driveMin: origin.min[station.id],
          score: bestScore(day, practices),
          day,
          // Le premier jour au moment montré : sa note est celle d'à côté.
          days: item.days
            .filter(({ date }) => date >= when.date)
            .slice(0, STRIP_DAYS)
            .map((item) => (item.date === when.date && day ? day : item)),
        },
      ];
    }),
    sort,
  );
  const isMine = ({ station }: Item): boolean => favorites.includes(station.id);
  const mine = shown.filter(isMine);
  const others = shown.filter((item) => !isMine(item));
  const list = (items: Item[]) => (
    <ul className="grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
      {items.map((item) => (
        <StationItem
          key={item.station.id}
          item={item}
          when={when}
          practices={practices}
          onFavorite={() => {
            moved.current = item.station.id;
          }}
        />
      ))}
    </ul>
  );

  return (
    <Page
      title="Stations"
      heading={`Les stations ${whenLabel(when.date, when.slot, days[0]![0]!.date)}`}
      forecast={forecast}
      wide
      controls={<PracticeSwitch value={filter} onChange={setPractice} />}
      strip={
        <MomentStrip page="/stations" days={days} selected={when} now={now} />
      }
      // Sans notes, la frise n'a pas de crête.
      horizon
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-80">
          <RadioTabs<StationSort>
            label="Trier par"
            options={SORT_TABS}
            value={sort}
            onChange={(id) => go({ tri: id })}
          />
        </div>
        {/* Texte de 16 px : en dessous, iOS agrandit la page à la saisie. */}
        <label className="input w-full text-base sm:ml-auto sm:w-72">
          <SearchIcon />
          <span className="sr-only">Rechercher une station</span>
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(event) => search(event.target.value)}
            placeholder="Station ou massif"
            autoComplete="off"
            enterKeyHint="search"
          />
        </label>
      </div>
      <p className="text-sm">
        Temps de route depuis {origin.name}. Sous chaque station, ses conditions{' '}
        {whenLabel(when.date, when.slot, days[0]![0]!.date)}, puis pour les{' '}
        {STRIP_DAYS} prochains jours le ciel, la meilleure note et la neige
        tombée en 24&nbsp;h (cm).
      </p>
      {shown.length === 0 && (
        <div className="card items-start gap-3 bg-base-100 p-4 shadow-card text-sm">
          <p role="status">
            {`Aucune station ne correspond à « ${query.trim()} »${
              filter === 'all' ? '' : ` en ${PRACTICE_SHORT[filter]}`
            }.`}
          </p>
          <button
            type="button"
            onClick={() => {
              search('');
              input.current?.focus();
            }}
            className="btn btn-primary"
          >
            Effacer la recherche
          </button>
        </div>
      )}
      {mine.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Mes stations</h2>
          {list(mine)}
        </section>
      )}
      {others.length > 0 && (
        <section className="space-y-2">
          <h2 className={mine.length > 0 ? 'font-semibold' : 'sr-only'}>
            {mine.length > 0 ? 'Autres stations' : 'Toutes les stations'}
          </h2>
          {list(others)}
        </section>
      )}
    </Page>
  );
};
