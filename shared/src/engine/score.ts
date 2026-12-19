import type { Station } from '../stations';
import {
  SURFACE_LABEL,
  type BandDay,
  type BandId,
  type Practice,
  type PracticeScore,
  type Surface,
} from '../types';

type Curve = [x: number, y: number][];

/** Interpolation linéaire par morceaux, bornée aux extrémités. */
export const curve = (x: number, points: Curve): number => {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return 0;
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1] as [number, number];
    const [x1, y1] = points[i] as [number, number];
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return last[1];
};

/**
 * Barèmes par pratique. Tout ce qui distingue nordique, piste et poudreuse
 * est ici, pour pouvoir l'ajuster facilement.
 */
export const SCORING = {
  /** Qualité de la surface selon la pratique, de 0 à 100. */
  surface: {
    nordic: {
      packed: 100,
      freshPacked: 95,
      powder: 75,
      windPacked: 75,
      spring: 60,
      hard: 40,
      wet: 35,
      rain: 10,
    },
    piste: {
      freshPacked: 100,
      packed: 90,
      powder: 90,
      windPacked: 80,
      spring: 70,
      hard: 45,
      wet: 40,
      rain: 10,
    },
  } satisfies Record<'nordic' | 'piste', Record<Surface, number>>,
  /** Poudreuse : note selon l'épaisseur de neige fraîche sèche (cm). */
  powderDepth: [
    [3, 0],
    [10, 40],
    [20, 80],
    [30, 100],
  ] as Curve,
  powderWindFactor: 0.6,
  /** Poids neige / météo dans la note. */
  snowWeight: { nordic: 0.6, piste: 0.55, powder: 0.7 },
  /** Poids des tranches basse et haute pour l'alpin. */
  bandWeight: {
    piste: { low: 0.35, high: 0.65 },
    powder: { low: 0.3, high: 0.7 },
  },
  /** Poids visibilité / vent / température dans la note météo. */
  weatherWeight: {
    nordic: { visibility: 0.35, wind: 0.25, temp: 0.4 },
    piste: { visibility: 0.5, wind: 0.3, temp: 0.2 },
    powder: { visibility: 0.55, wind: 0.3, temp: 0.15 },
  },
  wind: {
    alpine: [
      [30, 1],
      [100, 0],
    ] as Curve,
    nordic: [
      [40, 1],
      [110, 0.2],
    ] as Curve,
  },
  temp: {
    alpine: [
      [-18, 0.3],
      [-12, 1],
      [3, 1],
      [8, 0.5],
    ] as Curve,
    nordic: [
      [-18, 0.3],
      [-10, 1],
      [0, 1],
      [5, 0.4],
    ] as Curve,
  },
  /**
   * Enneigement de base d'après la hauteur de neige du modèle (cm → facteur).
   * Provisoire : sera remplacé par les hauteurs des bulletins de station.
   */
  base: {
    nordic: [
      [5, 0.3],
      [20, 1],
    ] as Curve,
    piste: [
      [10, 0.6],
      [40, 1],
    ] as Curve,
    powder: [
      [15, 0.4],
      [50, 1],
    ] as Curve,
  },
  rainCap: 25,
  /** Rafales (km/h) : alerte, puis fermeture probable des remontées. */
  liftWarnGustKmh: 70,
  liftClosedGustKmh: 90,
  liftClosedCap: 20,
};

const visibility = (band: BandDay): number =>
  Math.max(
    0,
    Math.min(1, 0.35 + 0.65 * band.sunFrac) -
      0.25 * Math.min(1, band.precipDayMm / 5),
  );

const weatherScore = (practice: Practice, band: BandDay): number => {
  const kind = practice === 'nordic' ? 'nordic' : 'alpine';
  const weights = SCORING.weatherWeight[practice];
  return (
    100 *
    (weights.visibility * visibility(band) +
      weights.wind * curve(band.gustMaxKmh, SCORING.wind[kind]) +
      weights.temp * curve(band.tMeanDayC, SCORING.temp[kind]))
  );
};

const snowScore = (practice: Practice, band: BandDay): number => {
  if (practice !== 'powder') return SCORING.surface[practice][band.surface];
  if (band.surface === 'rain' || band.surface === 'wet') return 0;
  const depthScore = curve(band.powderCm, SCORING.powderDepth);
  return band.windAffected ? depthScore * SCORING.powderWindFactor : depthScore;
};

const skyReason = (band: BandDay): string => {
  if (band.sunFrac >= 0.7) return 'Grand soleil';
  if (band.sunFrac >= 0.35) return 'Éclaircies';
  return 'Couvert';
};

const formatTemp = (tempC: number): string => {
  const rounded = Math.round(tempC);
  return `${rounded > 0 ? '+' : ''}${rounded} °C`.replace('-', '−');
};

const buildReasons = (band: BandDay): string[] => {
  const reasons: string[] = [SURFACE_LABEL[band.surface]];
  if (band.powderCm >= 3) {
    reasons.push(`${Math.round(band.powderCm)} cm de fraîche à ${band.altM} m`);
  }
  if (band.snow24hCm >= 2) {
    reasons.push(`+${Math.round(band.snow24hCm)} cm en 24 h`);
  }
  if (band.snowDayCm >= 2) {
    reasons.push(`Neige en journée (${Math.round(band.snowDayCm)} cm)`);
  }
  reasons.push(skyReason(band));
  if (band.gustMaxKmh >= 40) reasons.push(`Rafales ${band.gustMaxKmh} km/h`);
  reasons.push(formatTemp(band.tMeanDayC));
  return reasons;
};

const formatDate = (date: string): string => {
  const [, month, day] = date.split('-');
  return `${day}/${month}`;
};

/**
 * Note une pratique pour une station et un jour donnés. Renvoie `undefined`
 * si la station ne propose pas la pratique ou si la météo manque.
 */
export const scorePractice = (args: {
  practice: Practice;
  station: Station;
  date: string;
  bands: Partial<Record<BandId, BandDay>>;
}): PracticeScore | undefined => {
  const { practice, station, date, bands } = args;
  if (!station.practices.includes(practice)) return undefined;

  let snow: number;
  let weather: number;
  let reference: BandDay;
  if (practice === 'nordic') {
    if (!bands.nordic) return undefined;
    reference = bands.nordic;
    snow = snowScore(practice, reference);
    weather = weatherScore(practice, reference);
  } else {
    const { low, high } = bands;
    if (!low || !high) return undefined;
    const weights = SCORING.bandWeight[practice];
    reference = high;
    snow =
      weights.low * snowScore(practice, low) +
      weights.high * snowScore(practice, high);
    weather =
      weights.low * weatherScore(practice, low) +
      weights.high * weatherScore(practice, high);
  }

  const warnings: string[] = [];
  // La hauteur du modèle varie beaucoup d'une lecture à l'autre : on retient
  // la plus favorable des tranches de la station.
  const depths = Object.values(bands)
    .map((band) => band.modelSnowDepthCm)
    .filter((value): value is number => value !== null);
  const depth = depths.length === 0 ? null : Math.max(...depths);
  const baseFactor = depth === null ? 1 : curve(depth, SCORING.base[practice]);
  if (depth !== null && baseFactor < 0.8) {
    warnings.push(
      `Enneigement peut-être insuffisant (${depth} cm selon le modèle météo, peu fiable)`,
    );
  }

  const snowWeight = SCORING.snowWeight[practice];
  let score = baseFactor * (snowWeight * snow + (1 - snowWeight) * weather);

  // En poudreuse, pas de neige fraîche = pas de sortie, quelle que soit la météo.
  if (practice === 'powder')
    score *= curve(snow, [
      [0, 0.15],
      [40, 1],
    ]);

  if (reference.surface === 'rain') {
    score = Math.min(score, SCORING.rainCap);
    warnings.push(`Pluie à ${reference.altM} m (${reference.rainDayMm} mm)`);
  }

  if (practice !== 'nordic') {
    if (reference.gustMaxKmh >= SCORING.liftClosedGustKmh) {
      score = Math.min(score, SCORING.liftClosedCap);
      warnings.push(
        `Rafales ${reference.gustMaxKmh} km/h : remontées probablement fermées`,
      );
    } else if (reference.gustMaxKmh >= SCORING.liftWarnGustKmh) {
      warnings.push(
        `Rafales ${reference.gustMaxKmh} km/h : remontées hautes menacées`,
      );
    }
    if (station.opensOn && date < station.opensOn) {
      score = 0;
      warnings.push(
        `Domaine fermé, ouverture le ${formatDate(station.opensOn)}`,
      );
    }
    if (practice === 'powder' && score >= 40) {
      warnings.push('Risque d’avalanche non pris en compte : consulter le BRA');
    }
  }

  return {
    score: Math.round(score),
    snowScore: Math.round(snow),
    weatherScore: Math.round(weather),
    baseFactor: Math.round(baseFactor * 100) / 100,
    surface: reference.surface,
    reasons: buildReasons(reference),
    warnings,
  };
};
