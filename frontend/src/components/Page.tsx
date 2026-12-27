import type { Forecast } from '@ou-skier/shared';
import {
  Link,
  useCanGoBack,
  useLocation,
  useNavigate,
  useRouter,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { formatAgo } from '../format';
import { readAt, staleWarning } from '../freshness';
import { useNow, useOnline, useReplayed, useVersionTimeline } from '../hooks';
import { useInstallBrowser } from '../installStore';
import { navSearch, parentOf, sectionOf, type Section } from '../navigation';
import { versionTimeline } from '../replay';
import { usePrefs } from '../prefs';
import { useTripleTap } from '../variant';
import { useDialogs } from './dialogs';
import {
  AddToHomeIcon,
  BackIcon,
  ChevronIcon,
  ClockIcon,
  ExternalIcon,
  HelpIcon,
  HistoryIcon,
  ListIcon,
  MapIcon,
  Mark,
  PinIcon,
  PlanningIcon,
  PracticeIcon,
} from './icons';
import { ReplayBanner, VersionTimeline } from './VersionTimeline';
import { Blank, LoadError, Loader, type PageSkeleton } from './states';

/** Entrées de la navigation : barre du bas sur téléphone, du haut au-delà. */
const NAV: { to: Section; label: string; icon: ReactNode }[] = [
  {
    to: '/',
    label: 'Où skier',
    icon: <PracticeIcon practice="all" size={22} />,
  },
  { to: '/carte', label: 'Carte', icon: <MapIcon size={22} /> },
  { to: '/stations', label: 'Stations', icon: <ListIcon size={22} /> },
  { to: '/planning', label: 'Planning', icon: <PlanningIcon size={22} /> },
];

/** Bouton posé sur la barre sombre : clair au repos, au survol et au focus. */
const ON_MASTHEAD =
  'btn border-transparent bg-transparent text-masthead-content shadow-none hover:bg-white/15 focus-visible:outline-masthead-content';

/** Largeurs du contenu ; la frise s'y aligne (`--page`, dans index.css). */
const Width = {
  page: 'max-w-2xl',
  wide: 'max-w-2xl lg:max-w-7xl 2xl:max-w-[96rem]',
} as const;

const BackButton = () => {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  const location = useLocation();
  return (
    <button
      type="button"
      aria-label="Retour"
      onClick={() => {
        if (canGoBack) router.history.back();
        else void navigate(parentOf(location.pathname, location.search));
      }}
      className={`${ON_MASTHEAD} btn-circle`}
    >
      <BackIcon />
    </button>
  );
};

/** Liens de navigation, dans la barre du haut ou celle du bas. */
const NavLink = ({
  item,
  className,
  children,
}: {
  item: (typeof NAV)[number];
  className?: string;
  children: ReactNode;
}) => {
  const { pathname, search } = useLocation();
  const active = sectionOf(pathname) === item.to;
  return (
    <Link
      to={item.to}
      search={navSearch(item.to, pathname, search)}
      // « page » sur la page même, « true » sur une de ses sous-pages.
      aria-current={
        active ? (pathname === item.to ? 'page' : 'true') : undefined
      }
      activeOptions={{ exact: true, includeSearch: false }}
      className={className}
    >
      {children}
    </Link>
  );
};

const Navbar = ({
  title,
  back,
  width,
}: {
  title: string;
  back: boolean;
  width: string;
}) => {
  const { origin } = usePrefs();
  const { openDeparture, openHelp } = useDialogs();
  const taps = useTripleTap();
  return (
    <header className="sticky top-0 z-header bg-masthead pt-[env(safe-area-inset-top)] text-masthead-content">
      <div className={`navbar mx-auto min-h-14 gap-2 px-2 py-0 ${width}`}>
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {back ? (
            <BackButton />
          ) : (
            <Link
              to="/"
              aria-label="Où skier, accueil"
              className={`${ON_MASTHEAD} btn-circle`}
            >
              <Mark />
            </Link>
          )}
          <p
            className={`touch-manipulation truncate text-lg font-semibold select-none ${back ? '' : 'lg:hidden'}`}
            {...(title === NAV[0]?.label ? taps : {})}
          >
            {title}
          </p>
        </div>
        <nav aria-label="Navigation principale" className="hidden lg:block">
          <ul className="menu menu-horizontal gap-1 p-0 text-base">
            {NAV.map((item) => (
              <li key={item.to}>
                {/* `outline-solid` : le menu de daisyUI efface le style du contour,
                    et avec lui la marque du clavier. */}
                <NavLink
                  item={item}
                  className="text-masthead-content hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-masthead-content focus-visible:outline-solid aria-[current]:bg-white/20"
                >
                  {item.icon}
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center justify-end gap-1 lg:flex-1">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => openDeparture(event.currentTarget)}
            className={`${ON_MASTHEAD} btn-sm flex-nowrap gap-1 bg-white/16 px-2.5 lg:text-sm`}
          >
            <PinIcon />
            <span className="sr-only">Départ : </span>
            <span data-depart className="max-w-[9rem] truncate">
              {origin.name}
            </span>
            <ChevronIcon size={16} />
            <span className="sr-only"> (changer)</span>
          </button>
          <button
            type="button"
            aria-label="Comment lire les notes"
            aria-haspopup="dialog"
            onClick={(event) => openHelp(event.currentTarget)}
            className={`${ON_MASTHEAD} btn-circle text-lg`}
          >
            ?
          </button>
        </div>
      </div>
      <ReplayBanner width={width} />
    </header>
  );
};

/**
 * Entrée du pied de page : pictogramme au-dessus du mot sur téléphone, où
 * elles se partagent la largeur ; à côté sur grand écran.
 */
const FOOTER_ACTION =
  'btn btn-ghost h-auto min-w-0 flex-1 flex-col justify-start gap-1 px-1 py-2 text-xs font-medium text-primary lg:h-9 lg:flex-none lg:flex-row lg:justify-center lg:gap-1.5 lg:px-3 lg:py-0 lg:text-label';

/** Ce que l'on lit une fois : plus discret, à peine une ligne. */
const FOOTER_LINK =
  'link link-hover inline-flex min-h-8 items-center gap-1 text-base-content/70';

/** Deux rangs : ce qui sert à lire les prévisions, puis ce qui parle du site. */
const Footer = () => {
  const timeline = useVersionTimeline();
  const { href } = useLocation();
  const { openHelp, openInstall } = useDialogs();
  const installable = useInstallBrowser() !== undefined;
  return (
    <footer className="mx-4 flex flex-col border-t border-base-300 pt-1 pb-2 text-xs lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-x-6 lg:py-2">
      <div className="flex lg:-ml-3">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={(event) => openHelp(event.currentTarget)}
          className={FOOTER_ACTION}
        >
          <HelpIcon />
          Notes et sources
        </button>
        {/* Grand écran : la frise s'ouvre sur place. Téléphone : une page. */}
        <button
          type="button"
          aria-expanded={timeline}
          onClick={() => versionTimeline.set(!timeline)}
          className={`${FOOTER_ACTION} max-lg:hidden`}
        >
          <HistoryIcon />
          Prévisions passées
        </button>
        <Link
          to="/archives"
          search={{ de: href }}
          className={`${FOOTER_ACTION} lg:hidden`}
        >
          <HistoryIcon />
          Prévisions passées
        </Link>
        {installable && (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => openInstall(event.currentTarget)}
            className={FOOTER_ACTION}
          >
            <AddToHomeIcon />
            Installer l’appli
          </button>
        )}
      </div>
      <div className="flex justify-center gap-x-6">
        <Link to="/mentions-legales" className={FOOTER_LINK}>
          Mentions légales
        </Link>
        <a
          href="https://github.com/CorentinDoue/ou-skier"
          target="_blank"
          rel="noreferrer"
          className={FOOTER_LINK}
        >
          Code source
          <ExternalIcon size={14} />
        </a>
      </div>
    </footer>
  );
};

/**
 * Titre de la page et âge des prévisions. Trop anciennes, ou hors connexion :
 * un bandeau dit de quand elles datent.
 */
const Heading = ({
  text,
  forecast,
  action,
  around,
  loading,
  compact,
  large,
}: {
  text: ReactNode;
  around?: [ReactNode, ReactNode];
  forecast: Forecast | undefined;
  /** Les prévisions arrivent : leur âge garde sa place */
  loading: boolean;
  action?: ReactNode;
  /** Sur téléphone, la barre du haut suffit : la place va au contenu */
  compact: boolean;
  /** Un nom court, en grand */
  large: boolean;
}) => {
  const now = useNow();
  const online = useOnline();
  const replayed = useReplayed();
  const warning = forecast && staleWarning(forecast, online, now);
  return (
    <div>
      <div
        className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 ${compact ? 'max-lg:sr-only' : ''}`}
      >
        {around ? (
          <div className="join day-nav w-full sm:w-96">
            {around[0]}
            <h1 className="join-item flex min-w-0 flex-1 items-center justify-center px-2 text-center text-lg font-bold leading-tight">
              {text}
            </h1>
            {around[1]}
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-1">
            <h1
              className={`font-bold ${large ? 'text-title lg:text-hero' : 'text-lg leading-snug lg:text-2xl'}`}
            >
              {text}
            </h1>
            {action}
          </div>
        )}
        {forecast && !warning && !replayed && (
          <p className="text-xs text-masthead-soft">
            Mis à jour {formatAgo(readAt(forecast), now.getTime())}
          </p>
        )}
        {loading && (
          <Blank>
            <p className="text-xs">Mis à jour il y a 2 h</p>
          </Blank>
        )}
      </div>
      {/* Toujours présent, même vide : un bandeau qui arrive est annoncé. */}
      <div role="status">
        {/* Une information datée, plus discrète qu'un avertissement du moteur. */}
        {warning && (
          <p className="alert alert-warning alert-soft mt-2 gap-2 border-warning/40 px-4 py-2 text-sm text-base-content">
            <ClockIcon />
            <span>{warning}</span>
          </p>
        )}
      </div>
    </div>
  );
};

/** Nombre de signes d'un nom que le titre d'une fiche peut montrer en grand. */
const LARGE_TITLE_MAX = 22;

/**
 * Coque commune : barre du haut, titre, contenu, pied, barre du bas. Le ciel
 * porte le titre et ce que l'on choisit ; la réponse suit, sur la neige.
 */
export const Page = ({
  title,
  heading = title,
  back = false,
  forecast,
  loading = false,
  wide = false,
  controls,
  strip,
  horizon = strip === undefined,
  under = false,
  full = false,
  action,
  around,
  children,
}: {
  /** Titre court, dans la barre du haut */
  title: string;
  /** Titre de la page (h1), s'il en dit plus que le titre court */
  heading?: ReactNode;
  /** Sous-page : un bouton « Retour » à la place du logo */
  back?: boolean;
  forecast?: Forecast;
  /** Page montrée avant ses prévisions */
  loading?: boolean;
  /** Occupe toute la largeur disponible sur grand écran */
  wide?: boolean;
  /** Réglages, dans le ciel, sous le titre */
  controls?: ReactNode;
  /** Frise des moments, d'un bord à l'autre du ciel */
  strip?: ReactNode;
  /** Ferme le ciel par un relief calme, quand la frise n'a pas sa crête */
  horizon?: boolean;
  /** La première carte est posée à cheval sur l'horizon */
  under?: boolean;
  /**
   * Le contenu remplit toute la fenêtre, d'un bord à l'autre : ni marges ni
   * pied de page.
   */
  full?: boolean;
  /** Bouton posé à côté du titre */
  action?: ReactNode;
  /** Boutons de part et d'autre du titre, comme « précédent » et « suivant » */
  around?: [ReactNode, ReactNode];
  children: ReactNode;
}) => {
  const width = wide ? Width.wide : Width.page;
  return (
    // Marge du bas : la barre fixe du téléphone ne cache jamais le contenu.
    <div className="flex min-h-dvh flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar title={title} back={back} width={width} />
      {/* Contexte d'empilement propre : rien de la page ne passe sur les barres. */}
      <main className="isolate flex flex-1 flex-col">
        <div
          className={`masthead ${horizon ? 'masthead-horizon' : ''} ${under ? 'masthead-under' : ''}`}
        >
          <div
            className={`mx-auto flex w-full flex-col gap-3 px-4 ${full ? 'lg:pt-2.5' : 'pt-2.5'} ${width}`}
          >
            <Heading
              text={heading}
              forecast={forecast}
              loading={loading}
              action={action}
              around={around}
              compact={full}
              large={under && title.length <= LARGE_TITLE_MAX}
            />
            {controls}
          </div>
          {strip}
        </div>
        {full ? (
          children
        ) : (
          <div
            className={`mx-auto flex w-full flex-1 flex-col gap-4 px-4 pb-4 ${under ? 'content-over' : 'pt-2.5'} ${width}`}
          >
            {children}
          </div>
        )}
      </main>
      {forecast && !full && (
        <div className={`mx-auto w-full ${width}`}>
          <Footer />
        </div>
      )}
      <VersionTimeline />
      <nav
        aria-label="Navigation principale"
        className="dock z-header lg:hidden"
      >
        {NAV.map((item) => (
          <NavLink key={item.to} item={item}>
            <span className="dock-icon">{item.icon}</span>
            <span className="dock-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
};

/**
 * Page sans ses prévisions : elles arrivent, et la page en montre déjà la
 * forme ; ou elles manquent, et on peut réessayer. La navigation reste là.
 */
export const Waiting = ({
  query,
  skeleton,
  ...page
}: {
  query: { isPending: boolean; refetch: () => unknown };
  /** Blocs à la forme de la page */
  skeleton: PageSkeleton;
  title: string;
  heading?: string;
  back?: boolean;
  wide?: boolean;
}) => {
  if (!query.isPending) {
    return (
      <Page {...page}>
        <LoadError onRetry={() => void query.refetch()} />
      </Page>
    );
  }
  const { content, ...sky } = skeleton;
  return (
    <Page {...page} {...sky} horizon loading>
      <Loader className="flex flex-1 flex-col gap-4">{content}</Loader>
    </Page>
  );
};

/** Le fichier reçu s'arrête avant aujourd'hui : il n'a plus rien à montrer. */
export const Outdated = ({
  title,
  forecast,
  onRetry,
}: {
  title: string;
  forecast: Forecast;
  onRetry: () => void;
}) => (
  <Page title={title} forecast={forecast}>
    <LoadError
      message="Les prévisions reçues sont terminées : aucune pour les jours à venir."
      onRetry={onRetry}
    />
  </Page>
);
