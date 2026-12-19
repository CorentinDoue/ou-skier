import type { Station } from '@ski-planner/shared';
import { fetchMeteoFranceObs } from './meteoFranceObs';
import { fetchOpenMeteo } from './openMeteo';
import { fetchOpenMeteoMap } from './openMeteoMap';
import { fetchSkipass } from './skipass';

export interface Source<T = unknown> {
  id: string;
  /**
   * Heures (de Paris) à partir desquelles une nouvelle lecture est utile.
   * À caler sur le rythme réel de mise à jour de la source : inutile de lire
   * toutes les heures une information publiée une fois par jour.
   */
  refreshAtHours: number[];
  fetch: (
    stations: Station[],
    fetchImpl?: typeof fetch,
    now?: Date,
    /** Attente entre deux requêtes, remplaçable dans les tests */
    pause?: (ms: number) => Promise<void>,
  ) => Promise<T>;
}

export const SOURCES = {
  /**
   * Prévisions météo. Les modèles sont recalculés quelques fois par jour :
   * quatre lectures suffisent, calées sur les moments où l'on décide
   * (tôt le matin, midi, fin d'après-midi, soir).
   */
  openMeteo: {
    id: 'open-meteo',
    refreshAtHours: [5, 11, 17, 21],
    fetch: fetchOpenMeteo,
  },
  /**
   * Bulletin d'enneigement (hauteurs, ouverture, risque d'avalanche). Publié
   * par les stations une fois par jour, en général dans la matinée : une
   * lecture tôt, une en fin de matinée pour les retardataires.
   */
  skipass: {
    id: 'skipass',
    refreshAtHours: [8, 11],
    fetch: fetchSkipass,
  },
  /**
   * Relevés horaires réels des postes Météo-France (open data, sans clé).
   * Les fichiers ne sont régénérés qu'une fois par jour, tôt le matin : une
   * seule lecture, d'autant qu'ils pèsent une vingtaine de Mo par département.
   */
  meteoFranceObs: {
    id: 'meteo-france-obs',
    refreshAtHours: [8],
    fetch: fetchMeteoFranceObs,
  },
  /**
   * Grille de la carte (chutes de neige et ciel par jour). Une vue d'ensemble
   * à l'échelle du jour : deux lectures suffisent.
   */
  openMeteoMap: {
    id: 'open-meteo-map',
    refreshAtHours: [6, 17],
    fetch: fetchOpenMeteoMap,
  },
  // À venir : bulletin d'avalanche Météo-France, publié vers 16 h → [17]
} satisfies Record<string, Source>;
