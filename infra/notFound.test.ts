import { describe, expect, it } from 'vitest';
import { listedPaths } from '../frontend/src/seo';
import { NOT_FOUND_MAX_BYTES, notFoundInjection } from './notFound';

const code = notFoundInjection(
  listedPaths().filter((path) => /^\/(station|massif)\//.test(path)),
);
/** Statut répondu, ou rien si la requête suit son chemin. */
const statusOf = (uri: string): number | undefined =>
  (
    new Function('event', code) as (
      event: unknown,
    ) => { statusCode: number } | undefined
  )({ request: { uri } })?.statusCode;

describe('réponse 404', () => {
  it('laisse passer toutes les pages du plan du site', () => {
    for (const path of listedPaths())
      expect(statusOf(path), path).toBe(undefined);
  });

  it.each([
    '/',
    '/stations/',
    '/planning',
    '/archives',
    '/jour/2026-12-27',
    '/data/forecast.json',
    '/data/stations/chamrousse.json',
    '/assets/index-CqhTO5gb.js',
    '/robots.txt',
    '/sitemap.xml',
    '/llms.txt',
    '/skill.md',
    '/.well-known/ard.json',
  ])('laisse passer %s', (uri) => expect(statusOf(uri)).toBe(undefined));

  it.each([
    '/page-inexistante',
    '/station',
    '/station/inexistante',
    '/station/chamrousse/autre',
    '/massif/inexistant',
    '/jour/demain',
    '/stationschamrousse',
  ])('refuse %s', (uri) => expect(statusOf(uri)).toBe(404));

  it('tient dans la place laissée par SST', () => {
    expect(new TextEncoder().encode(code).length).toBeLessThanOrEqual(
      NOT_FOUND_MAX_BYTES,
    );
  });
});
