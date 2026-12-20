import {
  PRACTICE_ACTIVITY,
  PRACTICE_LABEL,
  PRACTICE_SHORT,
  PRACTICES,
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
} from '@ou-skier/shared';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Suspense, lazy, useState, type ReactNode } from 'react';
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
import { useVariant, worstFirst, worstPlan } from '../variant';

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
      {/* Dans le bouton du moment : l'appui choisit le moment et montre le détail. */}
      <ScoreBadge
        score={best?.result.score}
        size="sm"
        why={why(best)}
        passClick
      />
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

/**
 * Lien entre la liste et la carte : survoler une station (souris ou clavier)
 * la met en avant ; sur téléphone, sans survol, l'épingle fait de même.
 */
interface MapLink {
  hover: (stationId: string | undefined) => void;
  /** Épingle (ou désépingle) une station et fait défiler jusqu'à la carte */
  pin: (stationId: string) => void;
  pinned: string | undefined;
}

const hoverProps = (map: MapLink, stationId: string) => ({
  onMouseEnter: () => map.hover(stationId),
  onMouseLeave: () => map.hover(undefined),
  onFocus: () => map.hover(stationId),
  onBlur: () => map.hover(undefined),
});

/** Épingle « voir sur la carte », sur téléphone seulement (pas de survol). */
const PinButton = ({
  map,
  station,
  label,
}: {
  map: MapLink;
  station: { id: string; name: string };
  label?: string;
}) => {
  const active = map.pinned === station.id;
  return (
    <button
      type="button"
      onClick={() => map.pin(station.id)}
      aria-pressed={active}
      aria-label={`Voir ${station.name} sur la carte`}
      className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ring-1 lg:hidden ${
        active
          ? 'bg-night text-white ring-night'
          : 'bg-white text-night ring-slate-200'
      }`}
    >
      <svg
        aria-hidden
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
        <circle cx="12" cy="9.5" r="2.5" />
      </svg>
      {label}
    </button>
  );
};

/** Ligne d'une option : note, discipline ou station, conditions. */
const OptionRow = ({
  entry,
  title,
  subtitle,
  date,
  toRanking,
  map,
}: {
  entry: RankedStation;
  title: string;
  subtitle: string;
  date: string;
  /** Mène au classement du jour plutôt qu'à la fiche de la station */
  toRanking: boolean;
  map: MapLink;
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
  const className = 'flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-4';
  // L'épingle est un bouton à côté du lien, pas dedans : un bouton dans un
  // lien n'est pas valide et son appui suivrait le lien.
  return (
    <div
      className="flex items-center gap-2 pr-4 hover:bg-slate-50 active:bg-slate-50"
      {...hoverProps(map, entry.station.id)}
    >
      {toRanking ? (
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
      )}
      <PinButton map={map} station={entry.station} />
    </div>
  );
};

/** Nombre d'options listées sous la recommandation, pour une discipline. */
const NEXT_OPTIONS = 4;

/** Badge de la recommandation, en bas de sa tuile. */
const Badge = ({
  tone,
  title,
  children,
}: {
  tone: 'green' | 'blue';
  title: string;
  children: ReactNode;
}) => (
  <span
    title={title}
    className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${
      tone === 'green'
        ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
        : 'bg-sky-50 text-sky-900 ring-sky-200'
    }`}
  >
    {children}
  </span>
);

/**
 * Carte d'un jour (ou d'un créneau). En tête, la recommandation : le meilleur
 * compromis trajet / conditions. Dessous, ce qui vient ensuite, sans la
 * répéter : les autres disciplines (filtre « Toutes ») ou les options
 * suivantes du classement (une discipline). En bas, le classement complet.
 */
const DayCard = ({
  plan,
  forecast,
  origin,
  filter,
  window,
  map,
}: {
  plan: DayPlan;
  forecast: Forecast;
  origin: Departure;
  filter: PracticeFilter;
  /** Créneau affiché ; la journée entière sinon */
  window?: HourWindow;
  map: MapLink;
}) => {
  const variant = useVariant().on;
  const reco = window ? 'Reco du créneau :' : 'Reco du jour :';
  const { best, topConditions } = plan;
  const worthIt =
    best !== undefined && (variant || best.result.score >= WORTH_IT_SCORE);
  const topElsewhere =
    topConditions !== undefined &&
    best !== undefined &&
    topConditions.result.score > best.result.score
      ? topConditions
      : undefined;
  const rankingPractice = filter === 'all' ? best?.practice : filter;
  const others: RankedStation[] = !best
    ? []
    : filter === 'all'
      ? PRACTICES.flatMap((practice) => {
          const entry = plan.byPractice[practice];
          return entry && practice !== best.practice ? [entry] : [];
        }).sort((a, b) => b.result.score - a.result.score)
      : (variant ? worstFirst : (entries: RankedStation[]) => entries)(
          rankStations(forecast, plan.date, filter, origin),
        )
          .filter((entry) => entry.station.id !== best.station.id)
          .slice(0, NEXT_OPTIONS);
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
        <div
          className="space-y-2 px-4 py-3"
          {...hoverProps(map, best.station.id)}
        >
          <div className="flex items-start gap-3">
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
              <div className="mt-1 flex items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  {formatDrive(best.driveMin)}
                  {best.driveMin > 0 && ' de route'}
                  {best.via && `, par ${best.via}`}
                </p>
                <PinButton map={map} station={best.station} label="Carte" />
              </div>
              <div className="mt-1.5">
                <Conditions band={bandFor(best.day, best.practice)} />
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {best.result.reasons.join(' · ')}
              </p>
            </div>
          </div>
          {worthIt && !window && (
            <SlotStrip slots={best.day.slots} practice={best.practice} />
          )}
          {worthIt && !variant && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                tone="green"
                title="Le meilleur équilibre entre le temps de route et les conditions"
              >
                Meilleur compromis
              </Badge>
              {topElsewhere ? (
                <Link
                  to="/station/$id"
                  params={{ id: topElsewhere.station.id }}
                  // La meilleure note est ailleurs : c'est elle qu'on désigne.
                  onMouseEnter={() => map.hover(topElsewhere.station.id)}
                  onMouseLeave={() => map.hover(best.station.id)}
                >
                  <Badge
                    tone="blue"
                    title="La meilleure note du jour, quel que soit le trajet"
                  >
                    Meilleure note : {topElsewhere.station.name}
                    {topElsewhere.practice !== best.practice &&
                      ` (${PRACTICE_SHORT[topElsewhere.practice]})`}{' '}
                    {topElsewhere.result.score} ·{' '}
                    {formatDrive(topElsewhere.driveMin, topElsewhere.via)}
                  </Badge>
                </Link>
              ) : (
                <Badge
                  tone="green"
                  title="Aucune station ne fait mieux ce jour-là, même plus loin"
                >
                  Meilleure note
                </Badge>
              )}
            </div>
          )}
        </div>
      )}

      {best && others.length > 0 && (
        <>
          <p className="border-t border-slate-100 px-4 pt-2.5 text-xs font-medium text-slate-500">
            {filter === 'all' ? 'Autres disciplines' : 'Ensuite au classement'}
          </p>
          <ul className="divide-y divide-slate-100">
            {others.map((entry) => (
              <li key={`${entry.practice}-${entry.station.id}`}>
                {filter === 'all' ? (
                  <OptionRow
                    entry={entry}
                    title={PRACTICE_LABEL[entry.practice]}
                    subtitle={`${entry.station.name} · ${formatDrive(entry.driveMin, entry.via)}`}
                    date={plan.date}
                    toRanking
                    map={map}
                  />
                ) : (
                  <OptionRow
                    entry={entry}
                    title={entry.station.name}
                    subtitle={`${entry.station.massif} · ${formatDrive(entry.driveMin, entry.via)}`}
                    date={plan.date}
                    toRanking={false}
                    map={map}
                  />
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {best && rankingPractice && (
        <Link
          to="/jour/$date"
          params={{ date: plan.date }}
          search={{ p: rankingPractice }}
          className="block border-t border-slate-100 px-4 py-2.5 text-sm font-medium text-night active:bg-slate-50"
        >
          Classement complet
          {filter === 'all' &&
            ` · ${PRACTICE_LABEL[rankingPractice].toLowerCase()}`}{' '}
          ›
        </Link>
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

/** Ancre de la carte, où mène l'épingle « voir sur la carte ». */
const MAP_ID = 'carte';

export const HomePage = () => {
  const { data: forecast, isPending } = useForecast();
  const { origin, practice: filter } = usePrefs();
  const variant = useVariant().on;
  const { d: wanted, c: wantedSlot } = useSearch({ from: '/' });
  const navigate = useNavigate();
  // Station mise en avant sur la carte : survolée, sinon épinglée (téléphone),
  // sinon la recommandation.
  const [hovered, setHovered] = useState<string>();
  const [pinned, setPinned] = useState<string>();

  if (!forecast) return <Loading isPending={isPending} title="Où skier" />;

  const only = filter === 'all' ? undefined : filter;
  const planOf = variant ? worstPlan : planDay;
  // Les trois premiers jours sont détaillés en créneaux ; les derniers jours
  // n'ont pas toujours de prévision : on ne les montre pas.
  const days: Moment[][] = planningDates(forecast.today)
    .map((date): Moment[] => {
      const slots = [0, 1, 2].flatMap((slot): Moment[] => {
        const window = slotWindow(forecast, date, slot);
        if (!window) return [];
        const plan = planOf(
          forecastAtSlot(forecast, date, slot),
          date,
          origin,
          only,
        );
        return [{ date, slot, window, plan }];
      });
      return slots.length > 0
        ? slots
        : [{ date, plan: planOf(forecast, date, origin, only) }];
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
  const go = (date: string, c: number | undefined): void => {
    setPinned(undefined);
    void navigate({
      to: '/',
      search: { d: date, ...(c === undefined ? {} : { c }) },
      replace: true,
    });
  };
  const { best } = moment.plan;
  const reco =
    best && best.result.score >= WORTH_IT_SCORE ? best.station.id : undefined;
  const mapLink: MapLink = {
    hover: setHovered,
    pinned,
    pin: (stationId) => {
      if (pinned === stationId) {
        setPinned(undefined);
        return;
      }
      setPinned(stationId);
      document
        .getElementById(MAP_ID)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
  };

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
          map={mapLink}
        />
        <div id={MAP_ID} className="lg:sticky lg:top-28">
          <Suspense fallback={null}>
            <SnowMapSection
              forecast={shown}
              date={moment.date}
              slot={slot}
              practice={filter}
              focus={hovered ?? pinned ?? reco}
              onMapTap={() => setPinned(undefined)}
            />
          </Suspense>
        </div>
      </div>
    </Page>
  );
};
