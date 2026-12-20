import { describe, expect, it } from 'vitest';
import { readAt, staleWarning } from './freshness';

const forecast = {
  generatedAt: '2026-12-20T16:00:00Z',
  // 5 h à Paris.
  sources: { 'open-meteo': { fetchedAt: '2026-12-20T04:00:00Z' } },
};

describe('fraîcheur des prévisions', () => {
  it('se lit sur la météo, à défaut sur la date du fichier', () => {
    expect(readAt(forecast)).toBe('2026-12-20T04:00:00Z');
    expect(readAt({ ...forecast, sources: {} })).toBe('2026-12-20T16:00:00Z');
  });

  it('ne dit rien jusqu’à douze heures', () => {
    const at = new Date('2026-12-20T16:00:00Z');
    expect(staleWarning(forecast, true, at)).toBeUndefined();
  });

  it('signale une lecture manquée, avec son jour et son heure à Paris', () => {
    const at = new Date('2026-12-20T16:01:00Z');
    expect(staleWarning(forecast, true, at)).toBe(
      'Prévisions du dimanche 20 décembre à 5\u00a0h : elles ont pu changer depuis.',
    );
  });

  it('signale l’absence de connexion, même avec des prévisions récentes', () => {
    const at = new Date('2026-12-20T05:00:00Z');
    expect(staleWarning(forecast, false, at)).toBe(
      'Vous êtes hors connexion. Prévisions du dimanche 20 décembre à 5\u00a0h.',
    );
  });
});
