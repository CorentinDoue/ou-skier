import type { StationBandWeather } from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import { readOpenMeteoData, toModelRun } from './openMeteo';

describe('heure de calcul des modèles', () => {
  it('lit le départ du dernier calcul, en secondes UTC', () => {
    expect(
      toModelRun('ICON', {
        last_run_initialisation_time: Date.parse('2026-12-20T15:00:00Z') / 1000,
      }),
    ).toEqual({ label: 'ICON', runAt: '2026-12-20T15:00:00.000Z' });
  });

  it('ignore des métadonnées sans heure de calcul', () => {
    expect(toModelRun('ECMWF', {})).toBeUndefined();
  });

  it('relit une lecture enregistrée avant l’ajout des heures de calcul', () => {
    const bands: StationBandWeather[] = [];
    expect(readOpenMeteoData(bands)).toEqual({ bands, runs: [] });
    const data = { bands, runs: [{ label: 'ICON', runAt: 'x' }] };
    expect(readOpenMeteoData(data)).toBe(data);
  });
});
