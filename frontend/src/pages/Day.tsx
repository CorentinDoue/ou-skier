import {
  PRACTICE_SHORT,
  SURFACE_LABEL,
  WORTH_IT_SCORE,
  parisDate,
  rankStations,
} from '@ou-skier/shared';
import {
  Link,
  useNavigate,
  useParams,
  useSearch,
} from '@tanstack/react-router';
import { useId, useState } from 'react';
import { Announcer } from '../components/Announcer';
import { ChevronIcon } from '../components/icons';
import { Page, Waiting } from '../components/Page';
import { RadioTabs, SinglePracticeSwitch } from '../components/RadioTabs';
import { RANKING_SKELETON } from '../components/states';
import {
  COVER_LINK,
  Conditions,
  ConfidenceTag,
  ScoreBadge,
  SlotStrip,
  WarningLine,
  Warnings,
} from '../components/ui';
import { useForecast } from '../data';
import { driveText, formatDay, formatDrive, lineSafe } from '../format';
import { useNow } from '../hooks';
import {
  SLOT_SHORT,
  SLOT_SPOKEN,
  forecastAt,
  isPast,
  momentSearch,
  timeline,
  type When,
} from '../moment';
import { usePrefs } from '../prefs';
import { useVariant, worstFirst } from '../variant';
import {
  arrangeRanking,
  neighbourDays,
  type RankingSort,
  type Row,
} from '../ranking';
import { sharedWarnings } from '../warnings';
import { bandFor, reasonsBeside, whyOf } from '../why';

/**
 * Une station du classement : la note, le nom, la route, puis les conditions
 * et ce qui la concerne seule, sans rien déplier ; le détail se déplie. La
 * note, le nom et le chevron sont côte à côte, jamais l'un dans l'autre.
 */
const StationRow = ({
  row: { rank, entry },
  when,
  hidden,
}: {
  row: Row;
  when: When;
  /** Avertissements déjà dits au-dessus de la liste */
  hidden: string[];
}) => {
  const [open, setOpen] = useState(false);
  const details = useId();
  const { station, practice, day, result } = entry;
  const band = bandFor(day, practice);
  const own = result.warnings.filter((text) => !hidden.includes(text));
  return (
    <li
      className={`collapse rounded-none ${open ? 'collapse-open' : 'collapse-close'}`}
    >
      <div className="relative flex items-center gap-2.5 py-2 pl-2 pr-1 hover:bg-base-200/60">
        <span className="w-5 shrink-0 text-center text-sm tabular-nums text-base-content/70">
          {rank}
        </span>
        <ScoreBadge
          score={result.score}
          why={whyOf(station, practice, day, when)}
        />
        <div className="min-w-0 flex-1">
          <h2 className="font-medium leading-snug">
            <Link
              to="/station/$id"
              params={{ id: station.id }}
              search={momentSearch(when)}
              className={COVER_LINK}
            >
              {station.name}
            </Link>
          </h2>
          <p className="flex gap-1.5 text-sm">
            <span className="shrink-0 font-medium">
              {formatDrive(entry.driveMin)}
            </span>
            {result.score < WORTH_IT_SCORE && rank === 1 ? (
              <span>· Pas conseillé</span>
            ) : (
              <span className="truncate text-base-content/70">
                {/* « Neige : » : sous l'onglet Poudreuse, le mot seul se
                    lirait comme la discipline. */}
                · Neige : {SURFACE_LABEL[result.surface].toLowerCase()}
                <span className="hidden lg:inline">
                  {/* La fraîche et la température sont dans les colonnes. */}
                  {reasonsBeside(result.reasons.slice(1)).map(
                    (reason) => ` · ${reason}`,
                  )}
                </span>
              </span>
            )}
          </p>
          <div className="mt-1 lg:hidden">
            <Conditions band={band} window={when.window} />
          </div>
          <WarningLine warnings={own} />
        </div>
        {/* Sur grand écran, la place permet de comparer sans déplier. */}
        <div className="hidden w-96 shrink-0 lg:block">
          <Conditions band={band} window={when.window} aligned />
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={details}
          aria-label={`Détails de ${station.name}`}
          onClick={() => setOpen(!open)}
          className="btn btn-circle btn-ghost relative z-1 shrink-0"
        >
          <ChevronIcon
            className={`transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>
      <div id={details} className="collapse-content px-4">
        <div className="space-y-2">
          <p className="text-sm">{lineSafe(result.reasons.join(' · '))}</p>
          <SlotStrip station={station} day={day} practice={practice} />
          <p className="text-xs text-base-content/70">
            Neige {result.snowScore} · Météo {result.weatherScore} ·{' '}
            {station.massif} · {driveText(entry.driveMin, entry.via)}
          </p>
        </div>
      </div>
    </li>
  );
};

/** Choix du créneau : « jour » pour la journée entière, sinon son numéro. */
type SlotChoice = 'jour' | `${number}`;

const SORT_TABS: { id: RankingSort; label: string }[] = [
  { id: 'compromis', label: 'Compromis' },
  { id: 'note', label: 'Note' },
  { id: 'trajet', label: 'Trajet' },
];

/** Ce que veut dire l'ordre affiché, en une phrase. */
const sortSentence = (sort: RankingSort, from: string): string =>
  ({
    compromis: `Compromis entre la note et la route depuis ${from}\u00a0: plus loin, seulement si la note le vaut.`,
    note: `De la meilleure note à la moins bonne ; temps de route depuis ${from}.`,
    trajet: `De la plus proche à la plus lointaine depuis ${from}.`,
  })[sort];

export const DayPage = () => {
  const { date } = useParams({ from: '/jour/$date' });
  const { p, c, tri } = useSearch({ from: '/jour/$date' });
  const query = useForecast();
  const forecast = query.data;
  const { origin, practice: preferred, setPractice } = usePrefs();
  const navigate = useNavigate();
  const now = useNow();
  const variant = useVariant().on;
  // L'adresse prime ; à défaut la discipline préférée, sinon la piste.
  const practice = p ?? (preferred === 'all' ? 'piste' : preferred);
  const sort = tri ?? 'compromis';

  if (!forecast) {
    return (
      <Waiting
        query={query}
        skeleton={RANKING_SKELETON}
        title="Classement"
        heading={formatDay(date)}
        back
        wide
      />
    );
  }

  const days = timeline(forecast, now);
  const moments = days.find((item) => item[0]?.date === date);
  const slots = moments?.filter((item) => item.slot !== undefined) ?? [];
  // Un créneau demandé pour un jour qui n'est pas détaillé : la journée.
  const when: When = slots.find((item) => item.slot === c) ?? { date };
  const ranked = moments
    ? rankStations(
        forecastAt(forecast, date, when.slot),
        date,
        practice,
        origin,
      )
    : [];
  // Affichage à l'envers (variant.tsx) : le compromis est retourné, comme la
  // recommandation de l'accueil, et rien n'est mis à part.
  const { shown, notAdvised } =
    variant && sort === 'compromis'
      ? {
          shown: worstFirst(ranked).map((entry, index) => ({
            entry,
            rank: index + 1,
          })),
          notAdvised: [],
        }
      : arrangeRanking(ranked, sort);
  const common = sharedWarnings(shown.map((row) => row.entry.result.warnings));
  const { previous, next } = neighbourDays(days, date);

  const search = (change: {
    p?: typeof practice;
    c?: number | undefined;
    tri?: RankingSort;
  }) => {
    const asked = { p: practice, c: when.slot, tri: sort, ...change };
    return {
      p: asked.p,
      ...(asked.c === undefined ? {} : { c: asked.c }),
      ...(asked.tri === 'compromis' ? {} : { tri: asked.tri }),
    };
  };
  const go = (change: Parameters<typeof search>[0]): void =>
    void navigate({
      to: '/jour/$date',
      params: { date },
      search: search(change),
      replace: true,
      resetScroll: false,
    });
  /** Flèche vers un jour voisin, au même créneau s'il y existe encore. */
  const dayLink = (day: When[] | undefined, side: 'previous' | 'next') => {
    const name = side === 'previous' ? 'Jour précédent' : 'Jour suivant';
    const arrow = (
      <ChevronIcon
        className={side === 'previous' ? 'rotate-90' : '-rotate-90'}
      />
    );
    const className = 'btn btn-masthead join-item px-4';
    const target = day?.[0];
    if (!day || !target) {
      return (
        <span
          role="link"
          aria-disabled="true"
          aria-label={name}
          className={`${className} btn-disabled`}
        >
          {arrow}
        </span>
      );
    }
    const slot = day.find(
      (item) => item.slot === when.slot && !isPast(item, now),
    )?.slot;
    return (
      <Link
        to="/jour/$date"
        params={{ date: target.date }}
        search={search({ c: slot })}
        replace
        resetScroll={false}
        aria-label={`${name} : ${formatDay(target.date).toLowerCase()}`}
        className={className}
      >
        {arrow}
      </Link>
    );
  };
  const spoken = `${formatDay(date)}${when.slot === undefined ? '' : `, ${SLOT_SPOKEN[when.slot]}`}`;
  const rows = (list: Row[], hidden: string[]) =>
    list.map((row) => (
      <StationRow
        key={row.entry.station.id}
        row={row}
        when={when}
        hidden={hidden}
      />
    ));
  return (
    <Page
      title="Classement"
      heading={formatDay(date)}
      around={[dayLink(previous, 'previous'), dayLink(next, 'next')]}
      back
      forecast={forecast}
      wide
      controls={
        <>
          <Announcer
            text={`${spoken}, ${PRACTICE_SHORT[practice]} : ${shown.length} stations classées.`}
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <SinglePracticeSwitch
              value={practice}
              onChange={(id) => {
                // « Toutes » reste le choix du reste du site : comparer deux
                // disciplines ici ne doit pas filtrer l'accueil ensuite.
                if (preferred !== 'all') setPractice(id);
                go({ p: id });
              }}
            />
            {slots.length > 0 && (
              <RadioTabs<SlotChoice>
                label="Créneau"
                options={[
                  { id: 'jour', label: 'Journée' },
                  ...slots.map((item) => ({
                    id: `${item.slot!}` as const,
                    label: SLOT_SHORT[item.slot!] ?? '',
                  })),
                ]}
                value={when.slot === undefined ? 'jour' : `${when.slot}`}
                onChange={(id) =>
                  go({ c: id === 'jour' ? undefined : Number(id) })
                }
              />
            )}
          </div>
        </>
      }
    >
      {ranked.length === 0 ? (
        <p className="card bg-base-100 p-4 shadow-card text-sm">
          {moments
            ? 'Aucune station intégrée ne propose cette pratique à ce moment-là.'
            : date < parisDate(now)
              ? 'Ce jour est passé : la flèche de droite mène au premier jour prévu.'
              : 'Pas encore de prévision pour ce jour : la flèche de gauche mène au dernier jour prévu.'}
        </p>
      ) : (
        <>
          {/* Un menu plutôt qu'une troisième barre : la liste monte d'autant. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <label className="flex items-center gap-2 text-sm font-medium">
              Trier par
              {/* Texte de 16 px : en dessous, iOS agrandit la page au choix. */}
              <select
                value={sort}
                onChange={(event) =>
                  go({ tri: event.target.value as RankingSort })
                }
                className="select select-sm w-auto text-base"
              >
                {SORT_TABS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {ranked[0] && (
              <ConfidenceTag confidence={ranked[0].day.confidence} />
            )}
            <p className="w-full text-sm text-base-content/70 lg:w-auto lg:flex-1">
              {sortSentence(sort, origin.name)}
            </p>
          </div>
          <Warnings warnings={common} scope={() => 'Toutes les stations'} />
          {shown.length > 0 ? (
            <ol className="card divide-y divide-base-300 bg-base-100 shadow-card">
              {rows(shown, common)}
            </ol>
          ) : (
            <p className="card bg-base-100 p-4 shadow-card text-sm">
              Aucune station n’atteint {WORTH_IT_SCORE} à ce moment-là.
            </p>
          )}
          {notAdvised.length > 0 && (
            <details className="collapse collapse-arrow shrink-0 bg-base-100 shadow-card">
              <summary className="collapse-title min-h-0 px-4 py-3 text-sm font-medium">
                Pas conseillé (note sous {WORTH_IT_SCORE}) · {notAdvised.length}{' '}
                {notAdvised.length > 1 ? 'stations' : 'station'}
              </summary>
              <div className="collapse-content px-0 pb-0!">
                <ol
                  start={shown.length + 1}
                  className="divide-y divide-base-300 border-t border-base-300"
                >
                  {rows(notAdvised, [])}
                </ol>
              </div>
            </details>
          )}
        </>
      )}
    </Page>
  );
};
