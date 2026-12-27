import type { Station } from '../stations';
import {
  CLOUD_LAYER_LABEL,
  SURFACE_LABEL,
  type BandDay,
  type BandId,
  type Practice,
  type PracticeScore,
  type StationObservation,
  type Surface,
} from '../types';
import { curve, type Curve } from './curve';

/**
 * Barèmes par pratique. Tout ce qui distingue nordique, piste et poudreuse
 * est ici, pour pouvoir l'ajuster facilement.
 */
export const SCORING = {
  /** Qualité de la surface selon la pratique, de 0 à 100. */
  surface: {
    nordic: {
      packed: 100,
      freshPacked: 100,
      powder: 85,
      spring: 60,
      hard: 55,
      // Sans regel, les traces s'effondrent : le fond souffre plus que l'alpin.
      wet: 25,
      rain: 5,
    },
    piste: {
      freshPacked: 100,
      packed: 92,
      // Sur piste, une grosse couche fraîche se bosselle vite : très bon,
      // mais c'est en poudreuse qu'elle donne le meilleur.
      powder: 88,
      spring: 72,
      hard: 60,
      wet: 45,
      rain: 5,
    },
  } satisfies Record<'nordic' | 'piste', Record<Surface, number>>,
  /** Poudreuse : note selon l'épaisseur de neige fraîche sèche (cm). */
  powderDepth: [
    [3, 0],
    [10, 45],
    [18, 80],
    [25, 100],
  ] as Curve,
  /**
   * Poudreuse : une neige froide tassée se skie encore bien, sans valoir une
   * chute récente. Ses centimètres en plus de la fraîche comptent pour cette
   * part. Sans objet en piste et en nordique, où la neige est damée.
   */
  coldSnowWeight: 0.6,
  /** Part de la neige fraîche perdue pour la poudreuse quand le vent l'a travaillée. */
  powderDriftLoss: 0.6,
  /** Nordique : la neige qui tombe en journée recouvre le damage (cm → facteur). */
  nordicDaySnow: [
    [3, 1],
    [15, 0.6],
  ] as Curve,
  /**
   * Poids de la neige dans la note (le reste : la météo). La note est un
   * produit pondéré : une neige ou une météo très mauvaise suffit à la plomber.
   */
  snowWeight: { nordic: 0.6, piste: 0.5, powder: 0.65 },
  /** Poids des tranches basse et haute pour l'alpin. */
  bandWeight: {
    piste: { low: 0.35, high: 0.65 },
    powder: { low: 0.3, high: 0.7 },
  },
  /** Enneigement de base : hauteur de neige estimée (cm) → facteur. */
  base: {
    nordic: [
      [5, 0.1],
      [15, 0.6],
      [30, 1],
    ] as Curve,
    piste: [
      [10, 0.4],
      [30, 0.85],
      [50, 1],
    ] as Curve,
    powder: [
      [30, 0.2],
      [60, 0.75],
      [90, 1],
    ] as Curve,
  },
  /** Part de la note de piste qui dépend de l'ouverture du domaine. */
  openDomainWeight: 0.25,
  /** Les relevés du bulletin ne valent que pour aujourd'hui et demain. */
  observationMaxLeadDays: 1,
  /** Note maximale quand la station déclare son domaine alpin fermé. */
  closedDomainCap: 10,
  /** Risque d'avalanche (sur 5) : alerte, puis forte baisse de la note. */
  avalancheWarnLevel: 3,
  avalancheHighLevel: 4,
  avalancheHighFactor: 0.6,
  /** Rafales (km/h) : alerte, puis fermeture probable des remontées. */
  liftWarnGustKmh: 70,
  liftClosedGustKmh: 90,
  liftClosedCap: 20,
  nordicClosedCap: 10,
};

/**
 * Avertissement d'une note incertaine. Le site le montre sur la pastille de la
 * note, et le détaille dans son explication.
 */
export const MODELS_DISAGREE = 'Modèles météo en désaccord sur cette journée';

const snowScore = (practice: Practice, band: BandDay): number => {
  if (practice === 'powder') {
    if (band.surface === 'rain' || band.surface === 'wet') return 0;
    const cold = Math.max(0, band.coldCm - band.powderCm);
    const loose = band.powderCm + SCORING.coldSnowWeight * cold;
    const skiable = loose * (1 - SCORING.powderDriftLoss * band.drift);
    return curve(skiable, SCORING.powderDepth);
  }
  const surface = SCORING.surface[practice][band.surface];
  return practice === 'nordic'
    ? surface * curve(band.snowDayCm, SCORING.nordicDaySnow)
    : surface;
};

const formatTemp = (tempC: number): string => {
  const rounded = Math.round(tempC);
  return `${rounded > 0 ? '+' : ''}${rounded} °C`.replace('-', '−');
};

const skyReason = (band: BandDay, kind: 'alpine' | 'nordic'): string => {
  if (band.cloudLayer === 'in' || band.cloudLayer === 'above') {
    return CLOUD_LAYER_LABEL[band.cloudLayer];
  }
  if (band.sunFrac >= 0.7) return 'Grand soleil';
  const [from, to] = band.bestWindow[kind];
  if (band.sunFrac >= 0.2) {
    // Sur un créneau court, la fenêtre est le créneau lui-même : rien à préciser.
    return to - from < 4
      ? 'Éclaircies'
      : `Éclaircies, plutôt ${from} h–${to} h`;
  }
  return band.snowDayCm >= 1 ? 'Jour blanc' : 'Couvert';
};

const buildReasons = (band: BandDay, practice: Practice): string[] => {
  const kind = practice === 'nordic' ? 'nordic' : 'alpine';
  const reasons: string[] = [SURFACE_LABEL[band.surface]];
  if (band.powderCm >= 3) {
    reasons.push(`${Math.round(band.powderCm)} cm de fraîche à ${band.altM} m`);
  }
  if (practice === 'powder' && band.coldCm - band.powderCm >= 3) {
    reasons.push(
      `${Math.round(band.coldCm)} cm de neige froide à ${band.altM} m`,
    );
  }
  // Une fois la fraîche tassée, le vent ne se voit plus que hors des pistes.
  const windMatters = practice === 'powder' || band.powderCm > 2;
  if (windMatters && band.drift >= 0.3)
    reasons.push('Neige travaillée par le vent');
  if (band.snow24hCm >= 2) {
    reasons.push(`+${Math.round(band.snow24hCm)} cm en 24 h`);
  }
  if (band.snowDayCm >= 2) {
    reasons.push(`Neige en journée (${Math.round(band.snowDayCm)} cm)`);
  }
  reasons.push(skyReason(band, kind));
  if (band.gustMaxKmh >= 40) reasons.push(`Rafales ${band.gustMaxKmh} km/h`);
  reasons.push(formatTemp(band.tMeanDayC));
  return reasons;
};

const formatDate = (date: string): string => {
  const [, month, day] = date.split('-');
  return `${day}/${month}`;
};

/** Moyenne pondérée qui ignore les valeurs absentes. */
const blend = (
  parts: { value: number | null; weight: number }[],
): number | null => {
  const known = parts.filter(
    (part): part is { value: number; weight: number } => part.value !== null,
  );
  const total = known.reduce((acc, part) => acc + part.weight, 0);
  if (total === 0) return null;
  return known.reduce((acc, part) => acc + part.value * part.weight, 0) / total;
};

/**
 * Note une pratique pour une station et un jour donnés. Renvoie `undefined`
 * si la station ne propose pas la pratique ou si la météo manque.
 */
export const scorePractice = (args: {
  practice: Practice;
  station: Station;
  date: string;
  leadDays: number;
  bands: Partial<Record<BandId, BandDay>>;
  observation?: StationObservation;
  /** Risque d'avalanche du bulletin du massif pour ce jour, s'il est connu */
  avalancheRisk?: number;
}): PracticeScore | undefined => {
  const { practice, station, date, leadDays, bands } = args;
  if (!station.practices.includes(practice)) return undefined;
  const observation =
    leadDays <= SCORING.observationMaxLeadDays ? args.observation : undefined;

  let snow: number;
  let weather: number;
  let depth: number | null;
  let reference: BandDay;
  const kind = practice === 'nordic' ? 'nordic' : 'alpine';
  if (practice === 'nordic') {
    if (!bands.nordic) return undefined;
    reference = bands.nordic;
    snow = snowScore(practice, reference);
    weather = reference.weather.nordic;
    depth = reference.depthCm;
  } else {
    const { low, high } = bands;
    if (!low || !high) return undefined;
    const weights = SCORING.bandWeight[practice];
    reference = high;
    snow =
      weights.low * snowScore(practice, low) +
      weights.high * snowScore(practice, high);
    weather =
      weights.low * low.weather.alpine + weights.high * high.weather.alpine;
    depth =
      practice === 'powder'
        ? high.depthCm
        : blend([
            { value: low.depthCm, weight: weights.low },
            { value: high.depthCm, weight: weights.high },
          ]);
  }

  const warnings: string[] = [];
  let baseFactor = 1;
  if (depth === null) {
    warnings.push(
      'Hauteur de neige inconnue : pas de bulletin pour cette station',
    );
  } else {
    baseFactor = curve(depth, SCORING.base[practice]);
    if (baseFactor < 0.8) {
      warnings.push(`Enneigement limité : environ ${Math.round(depth)} cm`);
    }
  }

  const snowWeight = SCORING.snowWeight[practice];
  let score =
    100 *
    baseFactor *
    (snow / 100) ** snowWeight *
    (weather / 100) ** (1 - snowWeight);

  if (reference.rainDayMm >= 1) {
    warnings.push(
      `${reference.surface === 'rain' ? 'Pluie' : 'Faible pluie'} à ${reference.altM} m (${reference.rainDayMm} mm)`,
    );
  }
  if (reference.modelsDisagree) {
    warnings.push(MODELS_DISAGREE);
  }

  if (practice === 'nordic') {
    const slopes = observation?.nordicSlopes;
    if (leadDays === 0 && slopes && slopes.total > 0 && slopes.open === 0) {
      score = Math.min(score, SCORING.nordicClosedCap);
      warnings.push('Pistes de fond fermées d’après le bulletin');
    }
  } else {
    if (practice === 'piste' && observation?.openPct !== undefined) {
      score *=
        1 -
        SCORING.openDomainWeight +
        (SCORING.openDomainWeight * observation.openPct) / 100;
      if (observation.openPct < 60) {
        warnings.push(`Domaine ouvert à ${observation.openPct} %`);
      }
    }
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
    if (observation?.closed) {
      score = Math.min(score, SCORING.closedDomainCap);
      warnings.push('Domaine alpin fermé d’après le bulletin de la station');
    }
    if (station.opensOn && date < station.opensOn) {
      score = 0;
      warnings.push(
        `Domaine fermé, ouverture le ${formatDate(station.opensOn)}`,
      );
    }
    if (practice === 'powder') {
      const risk = args.avalancheRisk ?? observation?.avalancheRisk?.max;
      if (risk !== undefined && risk >= SCORING.avalancheHighLevel) {
        score *= SCORING.avalancheHighFactor;
        warnings.push(
          `Risque d’avalanche fort (${risk}/5) : hors-piste déconseillé`,
        );
      } else if (risk !== undefined && risk >= SCORING.avalancheWarnLevel) {
        warnings.push(`Risque d’avalanche marqué (${risk}/5)`);
      } else if (risk === undefined && score >= 40) {
        warnings.push(
          'Risque d’avalanche non connu à cette échéance : consulter le BRA',
        );
      }
    }
  }

  return {
    score: Math.round(score),
    snowScore: Math.round(snow),
    weatherScore: Math.round(weather),
    baseFactor: Math.round(baseFactor * 100) / 100,
    surface: reference.surface,
    reasons: buildReasons(reference, practice),
    warnings,
  };
};
