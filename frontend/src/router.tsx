import { PRACTICES, type Practice } from '@ski-planner/shared';
import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';
import { DayPage } from './pages/Day';
import { HomePage } from './pages/Home';
import { StationsPage } from './pages/Stations';
import { StationPage } from './pages/Station';

const rootRoute = createRootRoute({ component: Outlet });

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  // Jour affiché (YYYY-MM-DD), aujourd'hui par défaut ; créneau (0 à 2)
  // pour les jours détaillés, la journée entière par défaut.
  validateSearch: (search): { d?: string; c?: number } => {
    const c = Number(search.c);
    return {
      ...(typeof search.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(search.d)
        ? { d: search.d }
        : {}),
      ...(search.c !== undefined && [0, 1, 2].includes(c) ? { c } : {}),
    };
  },
  component: HomePage,
});

const dayRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/jour/$date',
  validateSearch: (search): { p?: Practice } =>
    PRACTICES.includes(search.p as Practice) ? { p: search.p as Practice } : {},
  component: DayPage,
});

/** Onglets de la fiche d'une station. */
export const STATION_VIEWS = [
  'maintenant',
  'passe',
  'evolution',
  'avenir',
] as const;
export type StationView = (typeof STATION_VIEWS)[number];

const stationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/station/$id',
  // Onglet affiché ; « maintenant » par défaut.
  validateSearch: (search): { v?: StationView } =>
    STATION_VIEWS.includes(search.v as StationView)
      ? { v: search.v as StationView }
      : {},
  component: StationPage,
});

const stationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/stations',
  component: StationsPage,
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    homeRoute,
    dayRoute,
    stationRoute,
    stationsRoute,
  ]),
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
