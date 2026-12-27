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
import { MassifLinks } from '../components/MassifLinks';
import { MomentStrip } from '../components/MomentStrip';
import { SearchIcon, SkyIcon } from '../components/icons';
import { Outdated, Page, Waiting } from '../components/Page';
import { PracticeSwitch, RadioTabs } from '../components/RadioTabs';
import {
  STRIP_DAYS,
  StationItem,
  stationRows,
  type Item,
} from '../components/StationItem';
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
  const shown = sortStations(
    stationRows(forecast, when, practices, origin).filter(({ station }) =>
      matchesQuery(station, query),
    ),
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
      <MassifLinks title="Par massif" />
    </Page>
  );
};
