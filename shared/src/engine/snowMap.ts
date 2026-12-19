import {
  SKY_KINDS,
  type MapGrid,
  type SnowMap,
  type SnowPoint,
} from '../types';
import { skyFromCode } from './sky';

/**
 * Emprise de la carte : des Préalpes de Grenoble au Mont-Blanc et au
 * Briançonnais, en mailles d'environ 3 km. Le quart nord-ouest (avant-pays
 * savoyard, Bauges) n'a aucune station du catalogue : il n'est pas calculé.
 */
export const MAP_GRID: MapGrid = {
  lat0: 44.8,
  lon0: 5.45,
  dLat: 0.03,
  dLon: 0.04,
  rows: 41,
  cols: 41,
  skipNorthWest: { lat: 45.45, lon: 6.25 },
};

/** Centres des mailles calculées, dans l'ordre des tableaux de la carte. */
export const gridPoints = (grid: MapGrid): { lat: number; lon: number }[] =>
  Array.from({ length: grid.rows * grid.cols }, (_, index) => ({
    lat:
      Math.round(
        (grid.lat0 + Math.floor(index / grid.cols) * grid.dLat) * 1000,
      ) / 1000,
    lon:
      Math.round((grid.lon0 + (index % grid.cols) * grid.dLon) * 1000) / 1000,
  })).filter(
    (cell) =>
      !grid.skipNorthWest ||
      cell.lat <= grid.skipNorthWest.lat ||
      cell.lon >= grid.skipNorthWest.lon,
  );

const distanceKm = (
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number => {
  const dLat = (a.lat - b.lat) * 111;
  const dLon = (a.lon - b.lon) * 111 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
};

/** Réglages de l'estimation de la hauteur de neige entre les points de mesure. */
export const DEPTH_ESTIMATE = {
  /** Portée de l'influence d'une mesure (km) */
  rangeKm: 30,
  /** Poids cumulé minimal pour se fier aux mesures voisines */
  minWeight: 1.2,
  /** Au-delà du plus haut point mesuré, on n'extrapole que de cette hauteur (m) */
  maxExtrapolationM: 300,
};

interface Fit {
  slope: number;
  intercept: number;
  weight: number;
}

/** Droite hauteur = f(altitude), ajustée par moindres carrés pondérés. */
const fitDepth = (points: SnowPoint[], weights: number[]): Fit | undefined => {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) return undefined;
  const meanAlt =
    points.reduce((sum, point, i) => sum + point.altM * (weights[i] ?? 0), 0) /
    total;
  const meanDepth =
    points.reduce(
      (sum, point, i) => sum + point.depthCm * (weights[i] ?? 0),
      0,
    ) / total;
  let covariance = 0;
  let variance = 0;
  points.forEach((point, i) => {
    const weight = weights[i] ?? 0;
    covariance += weight * (point.altM - meanAlt) * (point.depthCm - meanDepth);
    variance += weight * (point.altM - meanAlt) ** 2;
  });
  // Sans étagement en altitude, la pente n'est pas mesurable.
  if (variance / total < 150 ** 2) return undefined;
  const slope = covariance / variance;
  return { slope, intercept: meanDepth - slope * meanAlt, weight: total };
};

/**
 * Estime la hauteur de neige au sol en un lieu et à une altitude, d'après les
 * mesures voisines : la neige croît avec l'altitude, et cette relation est
 * ajustée localement (les mesures proches pèsent plus). Renvoie `undefined`
 * s'il n'y a pas assez de mesures autour.
 */
export const estimateDepth = (
  points: SnowPoint[],
  place: { lat: number; lon: number },
  altM: number,
): number | undefined => {
  if (points.length < 3) return undefined;
  const { rangeKm, minWeight, maxExtrapolationM } = DEPTH_ESTIMATE;
  const weights = points.map((point) =>
    Math.exp(-((distanceKm(point, place) / rangeKm) ** 2)),
  );
  const local = fitDepth(points, weights);
  const regional = fitDepth(
    points,
    points.map(() => 1),
  );
  const fit =
    local && local.weight >= minWeight && local.slope >= 0 ? local : regional;
  if (!fit || fit.slope < 0) return undefined;
  if (fit === regional && Math.max(...weights) < 0.05) return undefined;
  const highest = Math.max(...points.map((point) => point.altM));
  const alt = Math.min(altM, highest + maxExtrapolationM);
  return Math.max(0, Math.round(fit.intercept + fit.slope * alt));
};

/** Prévisions journalières du modèle sur chaque maille de la grille. */
export interface GridWeather {
  elevM: number[];
  days: {
    date: string;
    snowfallCm: number[];
    weatherCode: number[];
    sunFrac: number[];
  }[];
}

/** Jours de chute cumulés dans la couche « neige fraîche ». */
const FRESH_DAYS = 3;

/** Assemble les couches de la carte à partir de `today`. */
export const buildSnowMap = (args: {
  grid: MapGrid;
  weather: GridWeather;
  points: SnowPoint[];
  today: string;
  now: Date;
}): SnowMap => {
  const { grid, weather, points, today } = args;
  const cells = gridPoints(grid);
  const days = weather.days.flatMap((day, index) => {
    if (day.date < today) return [];
    const window = weather.days.slice(
      Math.max(0, index - FRESH_DAYS + 1),
      index + 1,
    );
    return [
      {
        date: day.date,
        freshCm: cells.map((_, cell) =>
          Math.round(
            window.reduce((sum, item) => sum + (item.snowfallCm[cell] ?? 0), 0),
          ),
        ),
        sky: cells.map((_, cell) =>
          SKY_KINDS.indexOf(
            skyFromCode(day.weatherCode[cell] ?? 3, day.sunFrac[cell] ?? 0),
          ),
        ),
      },
    ];
  });
  return {
    generatedAt: args.now.toISOString(),
    today,
    grid,
    elevM: weather.elevM.map((value) => Math.round(value)),
    depthCm: cells.map(
      (cell, index) =>
        estimateDepth(points, cell, weather.elevM[index] ?? 0) ?? 0,
    ),
    days,
    points,
  };
};
