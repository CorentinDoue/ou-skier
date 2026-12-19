import type { Station } from '@ski-planner/shared';
import { fetchOpenMeteo } from './openMeteo';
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
  // À venir : bulletin d'avalanche Météo-France, publié vers 16 h → [17]
} satisfies Record<string, Source>;
