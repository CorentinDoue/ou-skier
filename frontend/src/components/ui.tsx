import {
  AVALANCHE_LABEL,
  CONFIDENCE_LABEL,
  PRACTICES,
  PRACTICE_LABEL,
  STATIONS,
  toDeparture,
  type Departure,
  SURFACE_LABEL,
  type PracticeScore,
  type SkyKind,
  type Confidence,
  type Forecast,
  skyOf,
  type BandDay,
  type DayForecast,
  type Practice,
  type SlotForecast,
} from '@ou-skier/shared';
import { Link } from '@tanstack/react-router';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useOrigins } from '../data';
import { formatAgo, formatTemp } from '../format';
import {
  AvalancheIcon,
  PracticeIcon,
  SkyIcon,
  SnowDepthIcon,
  SnowflakeIcon,
  ThermometerIcon,
} from './icons';
import { usePrefs, type PracticeFilter } from '../prefs';
import { useTripleTap, useVariant } from '../variant';
import { scoreFill } from '../scoreColor';

/** Mot pour le ciel dans l'explication d'une note. */
const WEATHER_WORD: Record<SkyKind, string> = {
  sun: 'soleil',
  partly: 'éclaircies',
  cloud: 'nuageux',
  snow: 'chutes de neige',
  rain: 'pluie',
  fog: 'jour blanc, dans les nuages',
  above: 'soleil au-dessus des nuages',
};

/** Pourquoi cette note : état de la neige et météo, en deux lignes. */
export const scoreWhy = (
  result: PracticeScore | undefined,
  band: BandDay | undefined,
  hours = 9,
): string[] | undefined => {
  if (!result) return undefined;
  return [
    `Neige : ${SURFACE_LABEL[result.surface].toLowerCase()} (${result.snowScore}/100)`,
    `Météo : ${band ? WEATHER_WORD[skyOf(band, hours)] : '–'} (${result.weatherScore}/100)`,
    ...result.warnings,
  ];
};

/**
 * Bulle de détail d'une note. Positionnée par rapport à la fenêtre pour ne
 * pas être rognée par les cartes ni par les listes défilantes.
 *
 * À la souris elle suit le survol ; au toucher (pas de survol) un appui
 * l'ouvre et la garde ouverte jusqu'à un autre appui ou un défilement. Cet
 * appui ne suit pas le lien qui contient la note, sauf avec `passClick`
 * (la note est dans un bouton dont l'action doit aussi se faire).
 */
const Tip = ({
  lines,
  children,
  passClick = false,
}: {
  lines: string[];
  children: ReactNode;
  passClick?: boolean;
}) => {
  const trigger = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ x: number; y: number }>();
  /** Ouverte par un appui : reste affichée sans survol */
  const [pinned, setPinned] = useState(false);
  const show = (): void => {
    const box = trigger.current?.getBoundingClientRect();
    if (!box) return;
    setAt({
      x: Math.min(Math.max(box.left + box.width / 2, 120), innerWidth - 120),
      y: box.bottom + 6,
    });
  };
  const hide = (): void => {
    setAt(undefined);
    setPinned(false);
  };
  const toggle = (): void => {
    if (pinned) {
      hide();
      return;
    }
    show();
    setPinned(true);
  };

  useEffect(() => {
    if (!pinned) return undefined;
    const outside = (event: Event): void => {
      if (trigger.current?.contains(event.target as Node)) return;
      setAt(undefined);
      setPinned(false);
    };
    const escape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') outside(event);
    };
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('scroll', outside, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('scroll', outside, true);
      document.removeEventListener('keydown', escape);
    };
  }, [pinned]);

  const own = passClick
    ? {}
    : {
        role: 'button',
        tabIndex: 0,
        'aria-expanded': at !== undefined,
        'aria-label': `Détail de la note : ${lines.join(', ')}`,
        onKeyDown: (event: ReactKeyboardEvent<HTMLSpanElement>) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          event.stopPropagation();
          toggle();
        },
      };
  return (
    <span
      ref={trigger}
      className="inline-flex cursor-help"
      {...own}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') show();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && !pinned) setAt(undefined);
      }}
      onFocus={show}
      onBlur={() => {
        if (!pinned) setAt(undefined);
      }}
      onClick={(event) => {
        if (!passClick) {
          // Dans un lien : l'appui montre le détail, il n'ouvre pas la fiche.
          event.preventDefault();
          event.stopPropagation();
        }
        toggle();
      }}
    >
      {children}
      {at &&
        createPortal(
          <span
            role="tooltip"
            style={{ left: at.x, top: at.y }}
            className="pointer-events-none fixed z-tooltip w-max max-w-56 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs leading-snug text-white shadow-lg"
          >
            {lines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </span>,
          document.body,
        )}
    </span>
  );
};

export const ScoreBadge = ({
  score,
  size = 'md',
  why,
  passClick,
}: {
  score: number | undefined;
  size?: 'sm' | 'md' | 'lg';
  /** Explication affichée au survol ou à l'appui (voir `scoreWhy`) */
  why?: string[];
  /** Dans un bouton : l'appui fait aussi l'action du bouton */
  passClick?: boolean;
}) => {
  const shape = {
    sm: 'h-5 min-w-7 px-1.5 text-xs',
    md: 'h-9 w-9 text-sm',
    lg: 'h-12 w-12 text-lg',
  }[size];
  const badge = (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold tabular-nums ${shape} ${
        score === undefined ? 'bg-slate-100 text-slate-400' : ''
      }`}
      style={score === undefined ? undefined : scoreFill(score)}
    >
      {score ?? '–'}
    </span>
  );
  return why ? (
    <Tip lines={why} passClick={passClick}>
      {badge}
    </Tip>
  ) : (
    badge
  );
};

/** Tranche d'altitude qui représente une pratique : le fond, sinon le haut. */
export const bandFor = (
  day: Pick<DayForecast, 'bands'>,
  practice?: Practice,
): BandDay | undefined =>
  practice === 'nordic'
    ? day.bands.nordic
    : (day.bands.high ?? day.bands.low ?? day.bands.nordic);

/** Couleurs officielles de l'échelle européenne du risque d'avalanche. */
export const AVALANCHE_COLOR: Record<
  number,
  { background: string; color: string }
> = {
  1: { background: '#ccff66', color: '#1f2937' },
  2: { background: '#ffff00', color: '#1f2937' },
  3: { background: '#ff9900', color: '#1f2937' },
  4: { background: '#ff0000', color: '#ffffff' },
  5: { background: '#7a0000', color: '#ffffff' },
};

/** Risque d'avalanche sur 5, à la couleur de son niveau. */
export const AvalancheTag = ({ risk }: { risk: number }) => (
  <span
    className="flex items-center gap-0.5 rounded px-1 font-semibold"
    style={AVALANCHE_COLOR[risk]}
    title={`Risque d’avalanche ${risk}/5 (${AVALANCHE_LABEL[risk] ?? ''})`}
  >
    <AvalancheIcon />
    {risk}/5
  </span>
);

/** Ciel, température, hauteur de neige et fraîche, d'un coup d'œil. */
export const Conditions = ({
  band,
  showSky = true,
}: {
  band: BandDay | undefined;
  showSky?: boolean;
}) => {
  if (!band) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-slate-700">
      {showSky && <SkyIcon kind={skyOf(band)} size={22} />}
      <span
        className="flex items-center gap-0.5"
        title="Température en journée"
      >
        <ThermometerIcon />
        {formatTemp(band.tMeanDayC)}
      </span>
      {band.depthCm !== null && (
        <span className="flex items-center gap-1" title="Neige au sol">
          <SnowDepthIcon />
          {band.depthCm} cm
        </span>
      )}
      <span
        className={`flex items-center gap-0.5 ${
          band.powderCm >= 5 ? 'font-semibold text-sky-700' : 'text-slate-500'
        }`}
        title="Neige fraîche encore skiable"
      >
        <SnowflakeIcon />
        {Math.round(band.powderCm)} cm
      </span>
      {band.avalancheRisk !== undefined && (
        <AvalancheTag risk={band.avalancheRisk} />
      )}
      <span className="text-slate-400">{band.altM} m</span>
    </div>
  );
};

/** Notes d'une pratique sur les trois créneaux de la journée. */
export const SlotStrip = ({
  slots,
  practice,
}: {
  slots: SlotForecast[] | undefined;
  practice: Practice;
}) => {
  if (!slots || slots.length === 0) return null;
  return (
    <div className="mt-2 grid grid-cols-3 gap-1.5">
      {slots.map((slot) => {
        const result = slot.practices[practice];
        return (
          <div
            key={slot.window[0]}
            className="flex items-center justify-between gap-1 rounded-lg bg-slate-50 px-2 py-1"
          >
            <span className="text-xs text-slate-600">
              {slot.window[0]} h–{slot.window[1]} h
            </span>
            <ScoreBadge
              score={result?.score}
              size="sm"
              why={scoreWhy(result, bandFor(slot, practice), 3)}
            />
          </div>
        );
      })}
    </div>
  );
};

const CONFIDENCE_STYLE: Record<Confidence, string> = {
  high: 'bg-emerald-50 text-emerald-800',
  medium: 'bg-sky-50 text-sky-800',
  low: 'bg-amber-50 text-amber-800',
  trend: 'bg-slate-100 text-slate-600',
};

export const ConfidenceTag = ({ confidence }: { confidence: Confidence }) => (
  <span
    className={`rounded-full px-2 py-0.5 text-xs font-medium ${CONFIDENCE_STYLE[confidence]}`}
  >
    {CONFIDENCE_LABEL[confidence]}
  </span>
);

export const Tabs = <T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) => (
  <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
    {options.map((option) => (
      <button
        key={option.id}
        type="button"
        onClick={() => onChange(option.id)}
        className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
          option.id === value
            ? 'bg-night text-white'
            : 'bg-white text-slate-700 ring-1 ring-slate-200'
        }`}
      >
        {option.label}
      </button>
    ))}
  </div>
);

/** Première ligne des pages : la discipline à afficher, ou toutes. */
export const PracticeTabs = () => {
  const { practice, setPractice } = usePrefs();
  const options: { id: PracticeFilter; label: string }[] = [
    { id: 'all', label: 'Toutes' },
    ...PRACTICES.map((id) => ({ id, label: PRACTICE_LABEL[id] })),
  ];
  return (
    <div
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
      role="tablist"
      aria-label="Discipline"
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={option.id === practice}
          onClick={() => setPractice(option.id)}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
            option.id === practice
              ? 'bg-night text-white'
              : 'bg-white text-slate-700 ring-1 ring-slate-200'
          }`}
        >
          <PracticeIcon practice={option.id} />
          {option.label}
        </button>
      ))}
    </div>
  );
};

/** Compare des noms sans tenir compte des accents, tirets ni majuscules. */
const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Nombre de résultats affichés dans la recherche d'un départ. */
const MAX_RESULTS = 8;

/**
 * Choix du point de départ : derniers départs utilisés, ou recherche parmi
 * les villes et stations de la table des temps de route.
 */
const DeparturePicker = ({ onClose }: { onClose: () => void }) => {
  const { origin, setOrigin, recent } = usePrefs();
  const { data: table, isPending, isError } = useOrigins(true);
  const [query, setQuery] = useState('');
  const wanted = normalize(query);
  const results =
    table && wanted
      ? table.origins
          .filter((item) => normalize(item.name).includes(wanted))
          .sort(
            (a, b) =>
              Number(normalize(b.name).startsWith(wanted)) -
              Number(normalize(a.name).startsWith(wanted)),
          )
          .slice(0, MAX_RESULTS)
      : [];
  const choose = (next: Departure): void => {
    setOrigin(next);
    onClose();
  };
  return (
    <div className="mt-3 space-y-2 rounded-xl bg-white p-3 text-slate-900">
      <input
        autoFocus
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Ville ou station de départ"
        aria-label="Chercher un point de départ"
        className="w-full rounded-lg bg-slate-100 px-3 py-2 text-sm outline-none ring-night focus:ring-2"
      />
      {wanted ? (
        <ul className="divide-y divide-slate-100">
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => table && choose(toDeparture(table, item))}
                className="flex w-full items-baseline justify-between gap-2 py-2 text-left text-sm active:bg-slate-50"
              >
                <span className="font-medium">{item.name}</span>
                <span className="text-xs text-slate-500">
                  {item.kind === 'station' ? 'station' : (item.dept ?? '')}
                </span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="py-2 text-sm text-slate-500">
              {isPending
                ? 'Chargement des départs…'
                : isError
                  ? 'Liste des départs indisponible.'
                  : 'Aucun départ à ce nom : essayez la ville la plus proche.'}
            </li>
          )}
        </ul>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {recent.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => choose(item)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                item.id === origin.id
                  ? 'bg-night text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const NAV = [
  { to: '/', label: 'Planning et carte' },
  { to: '/stations', label: 'Stations' },
] as const;

export const Page = ({
  title,
  when,
  departure = false,
  back,
  forecast,
  flush = false,
  wide = false,
  children,
}: {
  title: string;
  /**
   * Moment choisi (« ce matin », « le mardi 22 décembre »). Le titre devient
   * alors une phrase : « Où skier depuis … ce matin ? », le départ s'y choisit.
   */
  when?: string;
  /** Propose de changer le départ : pour les pages dont le contenu en dépend */
  departure?: boolean;
  back?: boolean;
  forecast?: Forecast;
  /** Occupe toute la largeur disponible sur grand écran */
  wide?: boolean;
  /** Contenu bord à bord, sans marges (carte) */
  flush?: boolean;
  children: ReactNode;
}) => {
  const { origin } = usePrefs();
  const variant = useVariant();
  const taps = useTripleTap();
  const [picking, setPicking] = useState(false);
  const weather = forecast?.sources['open-meteo'];
  const bulletin = forecast?.sources.skipass;
  const posts = forecast?.sources['meteo-france-obs'];
  const bera = forecast?.sources.bera;
  return (
    <div
      className={`mx-auto flex min-h-dvh flex-col ${wide ? 'max-w-2xl lg:max-w-7xl 2xl:max-w-[96rem]' : 'max-w-2xl'}`}
    >
      <header className="sticky top-0 z-header bg-night px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            {back && (
              <Link
                to="/"
                aria-label="Retour à l’accueil"
                className="-ml-1 rounded-full px-2 py-1 text-lg leading-none text-white/80"
              >
                ←
              </Link>
            )}
            {when ? (
              <h1 className="text-lg font-semibold leading-snug">
                <span className="select-none" {...taps}>
                  {variant.on ? 'Où se faire un croisé' : 'Où skier'}
                </span>{' '}
                depuis{' '}
                <button
                  type="button"
                  onClick={() => setPicking(!picking)}
                  aria-expanded={picking}
                  aria-label={`Changer le départ, actuellement ${origin.name}`}
                  className="rounded-md bg-white/10 px-1.5 font-semibold underline decoration-white/40 decoration-dotted underline-offset-4"
                >
                  {origin.name}
                  <span aria-hidden className="ml-1 text-sm text-white/60">
                    {picking ? '▴' : '▾'}
                  </span>
                </button>{' '}
                {when}&nbsp;?{variant.on && ' 🤕'}
              </h1>
            ) : (
              <h1 className="truncate text-lg font-semibold">{title}</h1>
            )}
          </div>
          {departure && !when && (
            <button
              type="button"
              onClick={() => setPicking(!picking)}
              aria-expanded={picking}
              className="flex min-w-0 max-w-[55%] items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium"
            >
              <span className="shrink-0 text-white/60">Départ :</span>
              <span className="truncate">{origin.name}</span>
              <span aria-hidden className="text-white/60">
                {picking ? '▴' : '▾'}
              </span>
            </button>
          )}
        </div>
        {picking && <DeparturePicker onClose={() => setPicking(false)} />}
        <nav className="-mb-3 mt-2 flex gap-5 text-sm font-medium">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === '/', includeSearch: false }}
              className="border-b-2 border-transparent pb-2 text-white/60"
              activeProps={{
                className: 'border-b-2 border-white pb-2 text-white',
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      {/* Contexte d'empilement propre : rien de la page ne passe sur l'en-tête. */}
      <main className={`isolate flex-1 ${flush ? '' : 'space-y-4 px-4 py-4'}`}>
        {children}
      </main>
      {forecast && !flush && (
        <footer className="px-4 pb-4 text-xs text-slate-500">
          {weather && (
            <p>
              Météo Open-Meteo (moyenne de trois modèles) lue{' '}
              {formatAgo(weather.fetchedAt)}.
              {bulletin &&
                ` Bulletins Skipass lus ${formatAgo(bulletin.fetchedAt)}.`}
              {posts &&
                ` Relevés Météo-France lus ${formatAgo(posts.fetchedAt)}.`}
              {bera &&
                ` Bulletins d’avalanche lus ${formatAgo(bera.fetchedAt)}.`}
            </p>
          )}
          <a
            href="https://github.com/CorentinDoue/ou-skier"
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 text-slate-400 hover:text-slate-600"
          >
            <svg
              viewBox="0 0 16 16"
              className="h-3.5 w-3.5"
              fill="currentColor"
              aria-hidden
            >
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
            Code source sur GitHub
          </a>
        </footer>
      )}
    </div>
  );
};

export const Loading = ({
  isPending,
  title,
}: {
  isPending: boolean;
  title: string;
}) => (
  <Page title={title}>
    <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">
      {isPending
        ? 'Chargement des prévisions…'
        : 'Prévisions indisponibles pour le moment. En local, lancer « pnpm collect:local » pour les générer.'}
    </p>
  </Page>
);
