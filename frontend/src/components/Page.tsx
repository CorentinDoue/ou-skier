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
import { useNow, useOnline } from '../hooks';
import { navSearch, parentOf, sectionOf, type Section } from '../navigation';
import { usePrefs } from '../prefs';
import { useVariant } from '../variant';
import { useDialogs } from './dialogs';
import { BackIcon, ListIcon, MapIcon, PinIcon, PracticeIcon } from './icons';
import { LoadError, Loader } from './states';

/** Entrées de la navigation : barre du bas sur téléphone, du haut au-delà. */
const NAV: { to: Section; label: string; icon: ReactNode }[] = [
  {
    to: '/',
    label: 'Où skier',
    icon: <PracticeIcon practice="all" size={22} />,
  },
  { to: '/carte', label: 'Carte', icon: <MapIcon size={22} /> },
  { to: '/stations', label: 'Stations', icon: <ListIcon size={22} /> },
];

/** Bouton posé sur la barre sombre : clair au repos, au survol et au focus. */
const ON_PRIMARY =
  'btn border-transparent bg-transparent text-primary-content shadow-none hover:bg-white/15 focus-visible:outline-primary-content';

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
      className={`${ON_PRIMARY} btn-circle`}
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
  return (
    <header className="sticky top-0 z-header bg-primary pt-[env(safe-area-inset-top)] text-primary-content">
      <div className={`navbar mx-auto min-h-14 gap-2 px-2 py-0 ${width}`}>
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {back ? (
            <BackButton />
          ) : (
            <Link
              to="/"
              aria-label="Où skier, accueil"
              className={`${ON_PRIMARY} btn-circle`}
            >
              <img src="/icon.svg" alt="" className="size-9" />
            </Link>
          )}
          <p
            className={`truncate text-lg font-semibold ${back ? '' : 'lg:hidden'}`}
          >
            {title}
          </p>
        </div>
        <nav aria-label="Navigation principale" className="hidden lg:block">
          <ul className="menu menu-horizontal gap-1 p-0 text-base">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  item={item}
                  className="text-primary-content hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-primary-content aria-[current]:bg-white/20"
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
            className={`${ON_PRIMARY} btn-sm flex-nowrap gap-1 bg-white/10 px-2.5`}
          >
            <PinIcon />
            <span className="sr-only">Départ : </span>
            <span className="max-w-[9rem] truncate">{origin.name}</span>
            <span aria-hidden>▾</span>
            <span className="sr-only"> (changer)</span>
          </button>
          <button
            type="button"
            aria-label="Comment lire les notes"
            aria-haspopup="dialog"
            onClick={(event) => openHelp(event.currentTarget)}
            className={`${ON_PRIMARY} btn-circle text-lg`}
          >
            ?
          </button>
        </div>
      </div>
    </header>
  );
};

const Footer = () => {
  const { openHelp } = useDialogs();
  return (
    <footer className="footer gap-x-6 gap-y-2 px-4 pb-4 text-xs text-base-content/70 sm:footer-horizontal">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={(event) => openHelp(event.currentTarget)}
        className="link min-h-6"
      >
        Comment lire les notes, sources
      </button>
      <a
        href="https://github.com/CorentinDoue/ou-skier"
        target="_blank"
        rel="noreferrer"
        className="link min-h-6"
      >
        Code source sur GitHub
      </a>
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
  compact = false,
}: {
  text: ReactNode;
  around?: [ReactNode, ReactNode];
  forecast: Forecast | undefined;
  action?: ReactNode;
  /** Sur téléphone, la barre du haut suffit : la place va au contenu */
  compact?: boolean;
}) => {
  const now = useNow();
  const online = useOnline();
  const warning = forecast && staleWarning(forecast, online, now);
  return (
    <div>
      <div
        className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 ${compact ? 'max-lg:sr-only' : ''}`}
      >
        {around ? (
          <div className="join w-full sm:w-96">
            {around[0]}
            <h1 className="join-item flex min-w-0 flex-1 items-center justify-center border-y border-base-300 bg-base-100 px-2 text-center font-semibold leading-tight">
              {text}
            </h1>
            {around[1]}
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-1">
            <h1 className="text-xl font-semibold leading-snug">{text}</h1>
            {action}
          </div>
        )}
        {forecast && !warning && (
          <p className="text-xs text-base-content/70">
            Mis à jour {formatAgo(readAt(forecast), now.getTime())}
          </p>
        )}
      </div>
      {/* Toujours présent, même vide : un bandeau qui arrive est annoncé. */}
      <div role="status">
        {warning && (
          <p className="alert alert-warning mt-2 px-4 py-2 text-sm">
            {warning}
          </p>
        )}
      </div>
    </div>
  );
};

/**
 * Affichage à l'envers (variant.tsx), dit sur toutes les pages, avec de quoi
 * en sortir : il se déclenche aussi en secouant le téléphone, sans le vouloir.
 */
const VariantBanner = ({ width }: { width: string }) => {
  const { on, toggle } = useVariant();
  return (
    <div role="status" className={on ? 'bg-warning text-warning-content' : ''}>
      {on && (
        <div
          className={`mx-auto flex items-center gap-3 px-4 py-2 text-sm ${width}`}
        >
          <p className="flex-1">
            <span className="font-semibold">Affichage à l’envers</span> : les
            pires conditions passent en tête.
          </p>
          <button
            type="button"
            onClick={toggle}
            className="btn btn-sm shrink-0 border-warning-content/30"
          >
            Revenir à la normale
          </button>
        </div>
      )}
    </div>
  );
};

/** Coque commune : barre du haut, titre, contenu, pied, barre du bas. */
export const Page = ({
  title,
  heading = title,
  back = false,
  forecast,
  wide = false,
  toolbar,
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
  /** Occupe toute la largeur disponible sur grand écran */
  wide?: boolean;
  /**
   * Réglages au-dessus d'un contenu qui remplit toute la fenêtre, d'un bord à
   * l'autre ; le pied de page laisse alors sa place.
   */
  toolbar?: ReactNode;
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
      <VariantBanner width={width} />
      {toolbar ? (
        // Contexte d'empilement propre : rien de la page ne passe sur les barres.
        <main className="isolate flex flex-1 flex-col">
          <div
            className={`mx-auto w-full space-y-2 px-4 py-2 lg:py-3 ${width}`}
          >
            <Heading text={heading} forecast={forecast} compact />
            {toolbar}
          </div>
          {children}
        </main>
      ) : (
        <main
          className={`isolate mx-auto flex w-full flex-1 flex-col gap-4 px-4 py-4 ${width}`}
        >
          <Heading
            text={heading}
            forecast={forecast}
            action={action}
            around={around}
          />
          {children}
        </main>
      )}
      {forecast && !toolbar && (
        <div className={`mx-auto w-full ${width}`}>
          <Footer />
        </div>
      )}
      <nav
        aria-label="Navigation principale"
        className="dock z-header border-base-300 lg:hidden"
      >
        {NAV.map((item) => (
          <NavLink key={item.to} item={item}>
            {item.icon}
            <span className="dock-label text-xs">{item.label}</span>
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
  skeleton: ReactNode;
  title: string;
  heading?: string;
  back?: boolean;
  wide?: boolean;
}) => (
  <Page {...page}>
    {query.isPending ? (
      <Loader className="flex flex-1 flex-col gap-4">{skeleton}</Loader>
    ) : (
      <LoadError onRetry={() => void query.refetch()} />
    )}
  </Page>
);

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
