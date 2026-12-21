import {
  PRACTICES,
  WORTH_IT_SCORE,
  type DayPlan,
  type RankedStation,
} from '@ou-skier/shared';

/** Station à désigner d'office sur la carte : la recommandation, si elle vaut la sortie. */
export const recommendedId = (plan: DayPlan): string | undefined =>
  plan.best && plan.best.result.score >= WORTH_IT_SCORE
    ? plan.best.station.id
    : undefined;

/** Mieux noté que la recommandation, mais que la route ne justifie pas. */
export const topElsewhere = (plan: DayPlan): RankedStation | undefined =>
  plan.best &&
  plan.topConditions &&
  plan.topConditions.result.score > plan.best.result.score
    ? plan.topConditions
    : undefined;

/**
 * Meilleure option de chaque autre discipline, la mieux notée d'abord. Celle
 * qui est déjà montrée comme « mieux notée, mais plus loin » n'est pas répétée.
 */
export const otherPractices = (plan: DayPlan): RankedStation[] => {
  const top = topElsewhere(plan);
  return PRACTICES.flatMap((practice) => {
    const entry = plan.byPractice[practice];
    const isTop =
      top?.practice === practice && top.station.id === entry?.station.id;
    return entry && practice !== plan.best?.practice && !isTop ? [entry] : [];
  }).sort((a, b) => b.result.score - a.result.score);
};
