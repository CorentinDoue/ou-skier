import type { Station } from '@ski-planner/shared';
import { fetchOpenMeteo } from './openMeteo';

export interface Source {
  id: string;
  /**
   * Heures (de Paris) à partir desquelles une nouvelle lecture est utile.
   * À caler sur le rythme réel de mise à jour de la source : inutile de lire
   * toutes les heures une information publiée une fois par jour.
   */
  refreshAtHours: number[];
  fetch: (stations: Station[], fetchImpl?: typeof fetch) => Promise<unknown>;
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
  // À venir, chacun avec son propre rythme :
  // - bulletin d'avalanche Météo-France : publié une fois par jour vers 16 h → [17]
  // - bulletins des stations : mis à jour le matin → [7, 9], plus [18] pour le lendemain
} satisfies Record<string, Source>;
