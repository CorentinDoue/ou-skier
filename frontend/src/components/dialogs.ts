import { createContext, useContext } from 'react';
import type { PlanStart } from '../plans';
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
  /** Planifier une sortie, ou en modifier une */
  openPlan: (start: PlanStart, trigger: HTMLElement) => void;
  /** Installer le site comme une application (téléphone et tablette) */
  openInstall: (trigger: HTMLElement) => void;
  /**
   * Bulle de résumé d'une note, au survol de la souris : le détail reste dans
   * la feuille, au clic. `hint` dit ce que fait le clic, s'il ne l'ouvre pas.
   */
  showTip: (details: WhyDetails, anchor: HTMLElement, hint?: string) => void;
  hideTip: () => void;
  /** Confirmation brève, en haut de l'écran */
  announce: (text: string) => void;
}

const nothing = (): void => undefined;

export const DialogsContext = createContext<Dialogs>({
  openWhy: nothing,
  openHelp: nothing,
  openDeparture: nothing,
  openPlan: nothing,
  openInstall: nothing,
  showTip: nothing,
  hideTip: nothing,
  announce: nothing,
});

export const useDialogs = () => useContext(DialogsContext);
