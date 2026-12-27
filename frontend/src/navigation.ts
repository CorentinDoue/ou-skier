import { parseMoment, type MomentSearch } from './moment';

/** Entrées de la navigation : chacune regroupe une page et ses sous-pages. */
export type Section = '/' | '/carte' | '/stations' | '/planning';

/** Entrée de la navigation à marquer comme active pour une adresse. */
export const sectionOf = (pathname: string): Section => {
  if (/^\/(stations?|massif)(\/|$)/.test(pathname)) return '/stations';
  if (/^\/planning\/?$/.test(pathname)) return '/planning';
  return /^\/carte\/?$/.test(pathname) ? '/carte' : '/';
};

/** Page où mène « Retour » quand on est arrivé directement sur une sous-page. */
export type Parent =
  | { to: '/'; search: MomentSearch }
  | { to: '/stations'; search: { q?: string } };

/**
 * Page parente d'une adresse : la liste pour une station, l'accueil au même
 * moment pour un classement ou la carte. Sert seulement sans historique dans
 * le site ; sinon « Retour » revient à la page précédente.
 */
export const parentOf = (
  pathname: string,
  search: Record<string, unknown> = {},
): Parent => {
  const section = sectionOf(pathname);
  if (section === '/stations') return { to: '/stations', search: {} };
  if (section === '/carte') return { to: '/', search: parseMoment(search) };
  const d = /^\/jour\/(\d{4}-\d{2}-\d{2})\/?$/.exec(pathname)?.[1];
  return {
    to: '/',
    search: d === undefined ? {} : parseMoment({ ...search, d }),
  };
};

/**
 * Moment gardé en passant d'une entrée à l'autre : la carte montre celui de la
 * recommandation, et inversement. Toucher l'entrée où l'on est déjà revient au
 * moment par défaut.
 */
export const navSearch = (
  to: Section,
  pathname: string,
  search: Record<string, unknown> = {},
): MomentSearch => {
  if (to === '/stations' || to === '/planning' || to === pathname) return {};
  const parent = parentOf(pathname, search);
  // Une fiche de station porte elle aussi son moment.
  return parent.to === '/stations' || pathname === '/'
    ? parseMoment(search)
    : parent.search;
};

/**
 * Lecture des paramètres d'une page qui ignore vraiment une valeur invalide.
 * Le routeur recolle les valeurs brutes de l'adresse sous celles qu'on lui
 * rend : un paramètre seulement omis (« ?tri=prix ») arriverait quand même à la
 * page. Chaque paramètre connu est donc rendu, au besoin à `undefined`.
 */
export const readSearch =
  <S extends object>(
    keys: (keyof S)[],
    parse: (search: Record<string, unknown>) => S,
  ) =>
  (search: Record<string, unknown>): S => ({
    ...(Object.fromEntries(keys.map((key) => [key, undefined])) as Partial<S>),
    ...parse(search),
  });
