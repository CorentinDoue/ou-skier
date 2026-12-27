import {
  STATIONS_BY_ID,
  scorePractice,
  type BandDay,
  type PracticeScore,
} from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import {
  besideNote,
  groupBySeverity,
  isSevere,
  isUncertain,
  sharedWarnings,
  warningsOf,
} from './warnings';

const band: BandDay = {
  altM: 2000,
  surface: 'powder',
  powderCm: 40,
  coldCm: 0,
  drift: 0,
  wetness: 0,
  snow24hCm: 20,
  snow72hCm: 40,
  snowDayCm: 0,
  rainDayMm: 0,
  precipDayMm: 0,
  tMinNightC: -8,
  tMaxDayC: -2,
  tMeanDayC: -4,
  gustMaxKmh: 15,
  windMeanKmh: 8,
  sunFrac: 1,
  depthCm: 120,
  freezingLevelM: 1200,
  weather: { alpine: 95, nordic: 95 },
  bestWindow: { alpine: [9, 13], nordic: [9, 13] },
  modelsDisagree: true,
};
/** Ce que le moteur écrit vraiment pour un risque donné. */
const written = (avalancheRisk: number): string[] =>
  scorePractice({
    practice: 'powder',
    station: STATIONS_BY_ID['chamrousse']!,
    date: '2026-12-20',
    leadDays: 0,
    bands: { low: band, high: band, nordic: band },
    avalancheRisk,
  })!.warnings;
const practice = (warnings: string[]) => ({ warnings }) as PracticeScore;

describe('avertissements', () => {
  it('reconnaît un risque fort dans le texte du moteur', () => {
    const severity = (risk: number) =>
      written(risk)
        .filter((text) => /avalanche/.test(text))
        .map(isSevere);
    expect(severity(3)).toEqual([false]);
    expect(severity(4)).toEqual([true]);
    expect(severity(5)).toEqual([true]);
  });

  it('garde l’ordre et les mots du moteur', () => {
    const warnings = written(4);
    const groups = groupBySeverity(warnings);
    expect(groups.map((group) => group.severe)).toEqual([false, true]);
    expect(groups.flatMap((group) => group.items)).toEqual(warnings);
    expect(groupBySeverity([])).toEqual([]);
  });

  it('laisse à la pastille le désaccord entre modèles', () => {
    const warnings = written(4);
    expect(isUncertain({ warnings })).toBe(true);
    expect(besideNote(warnings)).toHaveLength(warnings.length - 1);
    expect(isUncertain({ warnings: besideNote(warnings) })).toBe(false);
    expect(isUncertain(undefined)).toBe(false);
    expect(
      warningsOf({ practices: { piste: practice(warnings) } }, ['piste']),
    ).toHaveLength(warnings.length - 1);
  });

  it('réunit les disciplines qui partagent un avertissement', () => {
    const day = {
      practices: {
        piste: practice(['Domaine ouvert à 45 %', 'Vent']),
        powder: practice(['Domaine ouvert à 45 %', 'Avalanche']),
      },
    };
    expect(warningsOf(day, ['powder', 'piste', 'nordic'])).toEqual([
      { text: 'Domaine ouvert à 45 %', practices: ['powder', 'piste'] },
      { text: 'Avalanche', practices: ['powder'] },
      { text: 'Vent', practices: ['piste'] },
    ]);
  });

  it('ne sort des lignes que ce qu’elles ont toutes', () => {
    expect(sharedWarnings([['a', 'b'], ['b', 'a', 'c'], ['b']])).toEqual(['b']);
    expect(sharedWarnings([['a'], []])).toEqual([]);
    // Une ligne seule garde ses avertissements.
    expect(sharedWarnings([['a']])).toEqual([]);
    expect(sharedWarnings([])).toEqual([]);
  });
});
