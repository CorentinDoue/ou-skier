import { createContext, useContext } from 'react';
import type { WhyDetails } from '../why';

/**
 * Feuilles communes à tout le site, ouvertes de n'importe où. L'élément qui
 * ouvre une feuille est toujours donné : il reprend le focus à la fermeture
 * (Safari ne met pas le focus sur un bouton cliqué, il faut donc le dire).
 */
export interface Dialogs {
  /** « Pourquoi cette note ? » */
  openWhy: (details: WhyDetails, trigger: HTMLElement) => void;
  /** « Comment lire les notes » */
  openHelp: (trigger: HTMLElement) => void;
  /** Choix du point de départ */
  openDeparture: (trigger: HTMLElement) => void;
}

const nothing = (): void => undefined;

export const DialogsContext = createContext<Dialogs>({
  openWhy: nothing,
  openHelp: nothing,
  openDeparture: nothing,
});

export const useDialogs = () => useContext(DialogsContext);
