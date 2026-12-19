import type { HourlyInput } from '../types';

/**
 * Paramètres du modèle de surface de neige. Volontairement simples et
 * regroupés ici : ils sont à ajuster station par station en comparant le
 * résultat à ce qu'on observe sur place.
 */
export const SNOW_PARAMS = {
  /** En dessous : tout tombe en neige. Au-dessus de `rainAboveC` : tout en pluie. */
  snowBelowC: 0,
  rainAboveC: 2,
  /** La neige tombée au-dessus de cette température est humide, pas de la poudreuse. */
  drySnowMaxC: 0.5,
  /** Au-dessus de cette température de l'air, la surface s'humidifie. */
  thawAboveC: 1,
  /** En dessous, une surface humide regèle… */
  refreezeBelowC: -1,
  /** …au bout de ce nombre d'heures. */
  refreezeHours: 3,
  /** Pluie horaire à partir de laquelle la surface est mouillée (mm). */
  rainWetMm: 0.3,
  /** Tassement de la neige fraîche : part conservée chaque heure (~25 % perdus par jour). */
  settlePerHour: 0.988,
  /** Rafales à partir desquelles la neige fraîche est travaillée par le vent (km/h). */
  windAffectGustKmh: 60,
  /** Rafales en dessous desquelles une nouvelle chute est considérée « au calme ». */
  calmGustKmh: 45,
  /** Chute au calme nécessaire pour recouvrir une neige ventée (cm). */
  calmSnowResetCm: 8,
  /** Neige sèche nécessaire pour recouvrir une croûte ou une surface humide (cm). */
  coverCrustCm: 5,
};

export interface HourlySnow {
  /** Neige tombée dans l'heure (cm) */
  snowCm: number;
  /** Pluie tombée dans l'heure (mm) */
  rainMm: number;
  /** Neige fraîche récente, sèche ou non (cm, tassée au fil du temps) */
  freshCm: number;
  /** Neige fraîche restée sèche et froide depuis sa chute (cm) */
  powderCm: number;
  /** Surface actuellement humide (pluie ou dégel, pas encore regelée) */
  wet: boolean;
  /** Surface humidifiée puis regelée, non recouverte */
  crust: boolean;
  windAffected: boolean;
}

/** Centimètres de neige par millimètre d'eau, selon la température. */
const snowRatio = (tempC: number): number => {
  if (tempC <= -6) return 1.3;
  if (tempC <= -2) return 1.1;
  if (tempC <= 0) return 0.9;
  return 0.6;
};

export const snowFraction = (tempC: number): number => {
  const { snowBelowC, rainAboveC } = SNOW_PARAMS;
  if (tempC <= snowBelowC) return 1;
  if (tempC >= rainAboveC) return 0;
  return 1 - (tempC - snowBelowC) / (rainAboveC - snowBelowC);
};

/**
 * Fait évoluer heure par heure l'état de la surface de neige à une altitude
 * donnée : chutes, pluie, dégel, regel, tassement, vent.
 * Les heures doivent être contiguës et dans l'ordre chronologique.
 */
export const simulateSnowpack = (hours: HourlyInput[]): HourlySnow[] => {
  const p = SNOW_PARAMS;
  let freshCm = 0;
  let powderCm = 0;
  let wet = false;
  let crust = false;
  let windAffected = false;
  let coldHours = 0;
  let drySinceWetCm = 0;
  let calmSnowCm = 0;

  return hours.map((hour) => {
    const fraction = snowFraction(hour.tempC);
    const snowCm = hour.precipMm * fraction * snowRatio(hour.tempC);
    const rainMm = hour.precipMm * (1 - fraction);

    freshCm *= p.settlePerHour;
    powderCm *= p.settlePerHour;

    const rained = rainMm >= p.rainWetMm;
    const thawing = hour.tempC > p.thawAboveC;
    if (rained || thawing) {
      wet = true;
      crust = false;
      coldHours = 0;
      drySinceWetCm = 0;
      powderCm = 0;
      const loss = rained
        ? Math.exp(-0.7 * rainMm)
        : 1 - Math.min(0.3, 0.03 * hour.tempC);
      freshCm *= loss;
    } else if (wet && hour.tempC <= p.refreezeBelowC) {
      coldHours += 1;
      if (coldHours >= p.refreezeHours) {
        wet = false;
        crust = true;
      }
    }

    if (snowCm > 0) {
      freshCm += snowCm;
      if (hour.tempC <= p.drySnowMaxC) {
        powderCm += snowCm;
        drySinceWetCm += snowCm;
        if (drySinceWetCm >= p.coverCrustCm) {
          crust = false;
          wet = false;
        }
        if (hour.gustKmh < p.calmGustKmh) {
          calmSnowCm += snowCm;
          if (calmSnowCm >= p.calmSnowResetCm) windAffected = false;
        }
      }
    }

    if (hour.gustKmh >= p.windAffectGustKmh) {
      calmSnowCm = 0;
      if (powderCm > 2) {
        windAffected = true;
        powderCm *= 0.97;
      }
    }

    return { snowCm, rainMm, freshCm, powderCm, wet, crust, windAffected };
  });
};
