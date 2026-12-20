import {
  PRACTICE_SHORT,
  STATIONS_BY_ID,
  type DayForecast,
  type Practice,
  type Station,
} from '@ou-skier/shared';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { FavoriteButton } from '../components/FavoriteButton';
import { SearchIcon } from '../components/icons';
import { Outdated, Page, Waiting } from '../components/Page';
import { PracticeSwitch, RadioTabs } from '../components/RadioTabs';
import { StationsSkeleton } from '../components/states';
import { COVER_LINK, ScoreBadge } from '../components/ui';
import { useForecast } from '../data';
import { formatDay, formatDrive } from '../format';
import { useNow } from '../hooks';
import {
  findMoment,
  forecastAt,
  isWeekend,
  momentSearch,
  timeline,
  whenLabel,
  type When,
} from '../moment';
import { shownPractices, usePrefs } from '../prefs';
import { scoreFill } from '../scoreColor';
import { matchesQuery } from '../search';
import { sortStations, type StationSort } from '../stationSort';
import { whyOf } from '../why';

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'narrow',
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

/**
 * Les sept prochains jours, une case de couleur chacun : un aperçu, pas un
 * choix. Lu d'un bloc par les lecteurs d'écran, sans étape au clavier.
 */
const MiniStrip = ({
  days,
  practices,
}: {
  days: DayForecast[];
  practices: Practice[];
}) => {
  const cells = days.map(({ date, ...day }) => ({
    date,
    score: bestScore({ date, ...day }, practices),
  }));
  return (
    <div
      role="img"
      aria-label={`Meilleures notes à venir : ${cells
        .map(
          ({ date, score }) =>
            `${formatDay(date).toLowerCase()}, ${score ?? 'pas de note'}`,
        )
        .join(' ; ')}`}
      className="mt-1.5 grid max-w-72 grid-cols-7 gap-0.5 text-center text-xs leading-5"
    >
      {cells.map(({ date, score }) => (
        <span
          key={date}
          className={`rounded-sm ${isWeekend(date) ? 'font-bold' : ''} ${score === undefined ? 'bg-base-200' : ''}`}
          style={score === undefined ? undefined : scoreFill(score)}
        >
          {WEEKDAY.format(new Date(`${date}T00:00:00Z`))}
        </span>
      ))}
    </div>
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
  <li className="card min-w-0 flex-row items-center gap-1 border border-base-300 bg-base-100 py-2 pl-1 pr-3">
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
      <p className="truncate text-xs text-base-content/70">
        {driveMin !== undefined && (
          <span className="font-medium text-base-content">
            {formatDrive(driveMin)}
          </span>
        )}
        {driveMin !== undefined && ' · '}
        {station.massif}
      </p>
      <MiniStrip days={days} practices={practices} />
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
  </li>
);

const SORT_TABS: { id: StationSort; label: string }[] = [
  { id: 'distance', label: 'Distance' },
  { id: 'note', label: 'Note' },
  { id: 'nom', label: 'A–Z' },
];

/** Toutes les stations intégrées, au moment par défaut de l'accueil. */
export const StationsPage = () => {
  const forecastQuery = useForecast();
  const forecast = forecastQuery.data;
  const { origin, practice: filter, setPractice, favorites } = usePrefs();
  const { q = '', tri } = useSearch({ from: '/stations' });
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
        skeleton={<StationsSkeleton />}
        title="Stations"
        heading="Les stations"
        wide
      />
    );
  }
  const days = timeline(forecast, now);
  const when = findMoment(days, {}, now);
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
          days: item.days
            .filter(({ date }) => date >= when.date)
            .slice(0, STRIP_DAYS),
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
    >
      <PracticeSwitch value={filter} onChange={setPractice} />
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
        Temps de route depuis {origin.name}. Les cases donnent la couleur de la
        meilleure note de chacun des {STRIP_DAYS} prochains jours.
      </p>
      {shown.length === 0 && (
        <div className="card items-start gap-3 border border-base-300 bg-base-100 p-4 text-sm">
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
