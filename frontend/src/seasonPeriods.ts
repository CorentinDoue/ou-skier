import { SEASON_EVENTS, type SeasonBand } from '@ou-skier/shared';

/** Ce qui résume une période de la saison à une altitude. */
export type PeriodKind = 'snow' | 'rain' | 'warm' | 'cold';

export const PERIOD_LABEL: Record<PeriodKind, string> = {
  snow: 'Neige',
  rain: 'Pluie',
  warm: 'Chaud',
  cold: 'Froid',
};

/** Jours `from` à `to` compris, en indices depuis le début de la saison. */
export interface SeasonPeriod {
  kind: PeriodKind;
  from: number;
  to: number;
}

/**
 * Réglages du regroupement : assez long pour se lire d'un coup d'œil, sans
 * perdre une grosse chute ou un épisode de pluie.
 */
export const PERIODS = {
  /** Durée minimale d'une période (jours) */
  minDays: 4,
  /** Jours secs admis à l'intérieur d'un épisode de pluie, puis de neige */
  rainGap: 3,
  snowGap: 2,
};

const isWarm = (kind: PeriodKind): boolean =>
  kind === 'warm' || kind === 'rain';

/** Suites de valeurs égales. */
const toPeriods = (kinds: PeriodKind[]): SeasonPeriod[] => {
  const periods: SeasonPeriod[] = [];
  kinds.forEach((kind, index) => {
    const last = periods.at(-1);
    if (last?.kind === kind) last.to = index;
    else periods.push({ kind, from: index, to: index });
  });
  return periods;
};

/**
 * Fond les périodes trop courtes dans une voisine, la plus courte d'abord : du
 * même côté si possible (un jour chaud va à la pluie, un jour froid à la
 * neige), sinon la plus longue.
 */
const dropShort = (kinds: PeriodKind[]): PeriodKind[] => {
  const result = [...kinds];
  for (;;) {
    const periods = toPeriods(result);
    if (periods.length < 2) return result;
    const days = ({ from, to }: SeasonPeriod): number => to - from + 1;
    const [at] = periods
      .map((_, index) => index)
      .sort((a, b) => days(periods[a]!) - days(periods[b]!));
    const short = periods[at!]!;
    if (days(short) >= PERIODS.minDays) return result;
    const [into] = [periods[at! - 1], periods[at! + 1]]
      .filter((period) => period !== undefined)
      .sort(
        (a, b) =>
          Number(isWarm(b.kind) === isWarm(short.kind)) -
            Number(isWarm(a.kind) === isWarm(short.kind)) || days(b) - days(a),
      );
    result.fill(into!.kind, short.from, short.to + 1);
  }
};

/** Épisodes marquants : jours arrosés rapprochés, au total suffisant. */
const episodes = (
  values: (number | null)[],
  rules: { day: number; total: number; gap: number },
): { from: number; to: number }[] => {
  const found: { from: number; to: number; total: number }[] = [];
  values.forEach((value, index) => {
    if (value === null || value < rules.day) return;
    const last = found.at(-1);
    if (last && index - last.to <= rules.gap + 1) {
      last.to = index;
      last.total += value;
    } else found.push({ from: index, to: index, total: value });
  });
  return found.filter((episode) => episode.total >= rules.total);
};

/**
 * Résume la saison en quelques périodes. Le fond est chaud ou froid, selon la
 * température moyenne ; un épisode marquant de pluie ou de neige passe devant.
 * Une alternance de pluie et de chaud devient donc de la pluie, et quelques
 * flocons dans le froid restent du froid. Les seuils sont ceux des moments
 * marquants, les mêmes pour les trois pratiques.
 */
export const seasonPeriods = (
  band: Pick<SeasonBand, 'snowCm' | 'rainMm' | 'tMinC' | 'tMaxC'>,
): SeasonPeriod[] => {
  const count = band.snowCm.length;
  const means = band.tMinC.map((min, index) => {
    const max = band.tMaxC[index] ?? null;
    return min === null || max === null ? null : (min + max) / 2;
  });
  // Un jour sans mesure suit le précédent.
  let last = means.find((mean) => mean !== null);
  if (last === undefined || last === null) return [];
  const base = dropShort(
    means.map((mean) => {
      last = mean ?? last;
      return (last as number) > 0 ? 'warm' : 'cold';
    }),
  );

  const rules = SEASON_EVENTS;
  const wet = [
    ...episodes(band.snowCm, {
      day: rules.snowDayCm,
      total: rules.snowTotalCm,
      gap: PERIODS.snowGap,
    }).map((episode) => ({ ...episode, kind: 'snow' as const })),
    ...episodes(band.rainMm, {
      day: rules.rainDayMm,
      total: rules.rainTotalMm,
      gap: PERIODS.rainGap,
    }).map((episode) => ({ ...episode, kind: 'rain' as const })),
  ];
  // Là où pluie et neige se croisent, la plus forte des jours voisins l'emporte
  // (un centimètre de neige pèse environ un millimètre) : une grosse chute ne
  // cache pas la pluie qui l'a précédée.
  const around = (values: (number | null)[], index: number): number =>
    values
      .slice(Math.max(0, index - 1), index + 2)
      .reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const covered = new Set<number>();
  const kinds = [...base];
  for (const { kind, from, to } of wet) {
    // Un épisode bref est élargi pour rester visible.
    const missing = Math.max(0, PERIODS.minDays - (to - from + 1));
    const begin = Math.max(
      0,
      Math.min(from - Math.floor(missing / 2), count - PERIODS.minDays),
    );
    const end = Math.max(to, begin + PERIODS.minDays - 1);
    for (let index = begin; index <= end; index += 1) {
      const snowier = around(band.snowCm, index) >= around(band.rainMm, index);
      kinds[index] = covered.has(index) ? (snowier ? 'snow' : 'rain') : kind;
      covered.add(index);
    }
  }
  return toPeriods(dropShort(kinds));
};
