import {
  HORIZONS,
  PRACTICES,
  type HorizonId,
  type Practice,
} from '@ski-planner/shared';
import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';
import { DayPage } from './pages/Day';
import { lazy } from 'react';
import { HomePage } from './pages/Home';
import { StationsPage } from './pages/Stations';
import { StationPage } from './pages/Station';

const rootRoute = createRootRoute({ component: Outlet });

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: (search): { h?: HorizonId } =>
    HORIZONS.includes(search.h as HorizonId)
      ? { h: search.h as HorizonId }
      : {},
  component: HomePage,
});

const dayRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/jour/$date',
  validateSearch: (search): { p?: Practice } =>
    PRACTICES.includes(search.p as Practice) ? { p: search.p as Practice } : {},
  component: DayPage,
});

const stationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/station/$id',
  component: StationPage,
});

const stationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/stations',
  component: StationsPage,
});

// La carte embarque Leaflet : chargée seulement quand on l'ouvre.
const mapRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/carte',
  component: lazy(() => import('./pages/Map')),
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    homeRoute,
    dayRoute,
    stationRoute,
    stationsRoute,
    mapRoute,
  ]),
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
