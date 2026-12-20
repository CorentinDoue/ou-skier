import { describe, expect, it } from 'vitest';
import { readEvent } from './event';

describe('consignes d’une exécution', () => {
  it('suit les créneaux pour l’événement du planificateur', () => {
    expect(
      readEvent({ source: 'aws.events', 'detail-type': 'Scheduled Event' }),
    ).toEqual({ force: false, republish: false });
    expect(readEvent(undefined)).toEqual({ force: false, republish: false });
  });

  it('lit les sources forcées et la republication', () => {
    expect(readEvent({ force: 'all' })).toEqual({
      force: true,
      republish: false,
    });
    expect(readEvent({ force: ['skipass', 'bera'], republish: true })).toEqual({
      force: ['skipass', 'bera'],
      republish: true,
    });
  });

  it('refuse une source inconnue', () => {
    expect(() => readEvent({ force: ['skipas'] })).toThrow('skipas');
    expect(() => readEvent({ force: 'skipass' })).toThrow();
  });
});
