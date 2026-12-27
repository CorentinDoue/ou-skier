import {
  PRACTICES,
  STATIONS_BY_ID,
  type BandId,
  type Practice,
} from '@ou-skier/shared';
import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router';
import { BAND_ORDER } from './chartScales';
import { DialogsProvider } from './components/DialogsProvider';
import { parseMoment, parseSlot, type MomentSearch } from './moment';
import { readSearch } from './navigation';
import { parseRankingSort, type RankingSort } from './ranking';
import { parseStationSort, type StationSort } from './stationSort';
import { ArchivesPage } from './pages/Archives';
import { CartePage } from './pages/Carte';
import { DayPage } from './pages/Day';
import { LegalPage } from './pages/Legal';
import { MassifPage } from './pages/Massif';
import { NotFoundPage } from './pages/NotFound';
import { HomePage } from './pages/Home';
import { PlanningPage } from './pages/Planning';
import { StationsPage } from './pages/Stations';
import { StationPage } from './pages/Station';
import { usePageMeta } from './usePageMeta';

const rootRoute = createRootRoute({
  component: function Root() {
    usePageMeta();
    return (
      <DialogsProvider>
        <Outlet />
      </DialogsProvider>
    );
  },
  notFoundComponent: NotFoundPage,
});

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  // Jour affiché (YYYY-MM-DD), aujourd'hui par défaut ; créneau (0 à 2)
  // pour les jours détaillés, la journée entière par défaut.
  validateSearch: readSearch(['d', 'c'], parseMoment),
  component: HomePage,
});

const mapRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/carte',
  // Même moment que l'accueil ; station mise en avant, la recommandation par
  // défaut.
  validateSearch: readSearch<MomentSearch & { s?: string }>(
    ['d', 'c', 's'],
    (search) => ({
      ...parseMoment(search),
      ...(typeof search.s === 'string' &&
      Object.hasOwn(STATIONS_BY_ID, search.s)
        ? { s: search.s }
        : {}),
    }),
  ),
  component: CartePage,
});

const dayRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/jour/$date',
  // Discipline classée ; créneau (0 à 2) pour les jours détaillés, la
  // journée entière par défaut ; tri, par compromis par défaut.
  validateSearch: readSearch<{
    p?: Practice;
    c?: number;
    tri?: RankingSort;
  }>(['p', 'c', 'tri'], (search) => {
    const c = parseSlot(search.c);
    const tri = parseRankingSort(search.tri);
    return {
      ...(PRACTICES.includes(search.p as Practice)
        ? { p: search.p as Practice }
        : {}),
      ...(c === undefined ? {} : { c }),
      ...(tri === undefined ? {} : { tri }),
    };
  }),
  component: DayPage,
});

/** Onglets de la fiche d'une station. */
export const STATION_VIEWS = [
  'maintenant',
  'avenir',
  'evolution',
  'saison',
] as const;
export type StationView = (typeof STATION_VIEWS)[number];

const stationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/station/$id',
  // Moment montré (jour, créneau), celui de la page d'où l'on vient ; onglet
  // affiché, « maintenant » par défaut. Onglet « Saison » : saison et altitude
  // montrées, celle en cours et la plus haute par défaut.
  validateSearch: readSearch<
    MomentSearch & { v?: StationView; saison?: string; alt?: BandId }
  >(['d', 'c', 'v', 'saison', 'alt'], (search) => ({
    ...(typeof search.saison === 'string' && /^\d{4}-\d{4}$/.test(search.saison)
      ? { saison: search.saison }
      : {}),
    ...(BAND_ORDER.includes(search.alt as BandId)
      ? { alt: search.alt as BandId }
      : {}),
    ...parseMoment(search),
    ...(STATION_VIEWS.includes(search.v as StationView)
      ? { v: search.v as StationView }
      : {}),
  })),
  component: StationPage,
});

const stationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/stations',
  // Recherche en cours, gardée quand on revient d'une fiche. Un nombre
  // (« 7 ») est lu comme tel dans l'adresse : remis en texte. Tri, par
  // distance par défaut. Moment choisi dans la frise.
  validateSearch: readSearch<MomentSearch & { q?: string; tri?: StationSort }>(
    ['d', 'c', 'q', 'tri'],
    (search) => {
      const tri = parseStationSort(search.tri);
      return {
        ...parseMoment(search),
        ...(search.q === undefined || search.q === ''
          ? {}
          : { q: String(search.q) }),
        ...(tri === undefined ? {} : { tri }),
      };
    },
  ),
  component: StationsPage,
});

const archivesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/archives',
  // Page d'où l'on vient, où ramène le choix d'une version. Une adresse du
  // site seulement.
  validateSearch: readSearch<{ de?: string }>(['de'], (search) =>
    typeof search.de === 'string' && /^\/(?![/\\])/.test(search.de)
      ? { de: search.de }
      : {},
  ),
  component: ArchivesPage,
});

const massifRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/massif/$id',
  component: MassifPage,
});

const legalRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/mentions-legales',
  component: LegalPage,
});

const planningRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/planning',
  component: PlanningPage,
});

const routeTree = rootRoute.addChildren([
  homeRoute,
  mapRoute,
  dayRoute,
  stationRoute,
  stationsRoute,
  archivesRoute,
  planningRoute,
  massifRoute,
  legalRoute,
]);

/** Avec `history`, hors du navigateur : une page écrite au build (`seo/`). */
export const createAppRouter = (history?: RouterHistory) =>
  createRouter({
    routeTree,
    scrollRestoration: history === undefined,
    ...(history ? { history } : {}),
  });

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
