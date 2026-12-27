import { parisDate } from '@ou-skier/shared';
import { useEffect, useSyncExternalStore } from 'react';
import {
  installBrowser,
  parseInstallMemory,
  shouldOffer,
  type InstallBrowser,
  type InstallMemory,
} from './install';

const INSTALL_KEY = 'ou-skier.install';

/** Temps passé sur une page, sans feuille ouverte, avant la proposition. */
const OFFER_DELAY_MS = 10_000;

/** Événement de Chrome, absent des types du DOM. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Pas de fenêtre au build, où les pages sont écrites en HTML (`seo/`) : rien à y
// installer, le lien du pied de page n'arrive que dans le navigateur.
const IN_BROWSER = typeof window !== 'undefined';

const STANDALONE = IN_BROWSER
  ? window.matchMedia('(display-mode: standalone)')
  : undefined;

/** La page est déjà ouverte comme une application. */
const isStandalone = (): boolean =>
  STANDALONE?.matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const browser = IN_BROWSER
  ? installBrowser(navigator.userAgent, navigator.maxTouchPoints)
  : undefined;

let promptEvent: InstallPromptEvent | undefined;
let installed = false;
const listeners = new Set<() => void>();
const notifyAll = (): void => listeners.forEach((notify) => notify());

const onPrompt = (event: Event): void => {
  if (!browser) return;
  // La bannière de Chrome ferait une deuxième proposition.
  event.preventDefault();
  promptEvent = event as InstallPromptEvent;
  // Chrome ne l'envoie pas quand l'application est installée.
  installed = false;
  notifyAll();
};
const onInstalled = (): void => {
  promptEvent = undefined;
  installed = true;
  notifyAll();
};
// Dès le chargement : Chrome peut l'envoyer avant le premier affichage.
if (IN_BROWSER) {
  window.addEventListener('beforeinstallprompt', onPrompt);
  window.addEventListener('appinstalled', onInstalled);
}

const subscribe = (notify: () => void): (() => void) => {
  listeners.add(notify);
  STANDALONE?.addEventListener('change', notify);
  return () => {
    listeners.delete(notify);
    STANDALONE?.removeEventListener('change', notify);
  };
};

/** Navigateur où installer ; absent sur ordinateur ou une fois installé. */
export const useInstallBrowser = (): InstallBrowser | undefined =>
  useSyncExternalStore(
    subscribe,
    () => (installed || isStandalone() ? undefined : browser),
    () => undefined,
  );

/**
 * Vrai dans l'application installée sur iPhone ou iPad. Aucun lien ne l'ouvre
 * (il va au navigateur), et son stockage est séparé de celui du navigateur.
 */
export const useIosApp = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => isStandalone() && browser?.startsWith('ios-') === true,
    () => false,
  );

/** Vrai quand un bouton de la page peut lancer l'installation. */
export const useCanPrompt = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => promptEvent !== undefined,
    () => false,
  );

/** Ouvre la demande du navigateur ; vrai si elle est acceptée. */
export const promptInstall = async (): Promise<boolean> => {
  const event = promptEvent;
  if (!event) return false;
  // Elle ne sert qu'une fois ; ensuite, les gestes à faire la remplacent.
  promptEvent = undefined;
  try {
    await event.prompt();
    return (await event.userChoice).outcome === 'accepted';
  } finally {
    notifyAll();
  }
};

const readMemory = (today: string): InstallMemory =>
  parseInstallMemory(localStorage.getItem(INSTALL_KEY), today);

const writeMemory = (memory: InstallMemory): void =>
  localStorage.setItem(INSTALL_KEY, JSON.stringify(memory));

const isTyping = (): boolean =>
  document.activeElement?.matches('input, textarea, select') ?? false;

/**
 * Propose l'installation au bon moment (`shouldOffer`), après quelques
 * secondes de lecture. `busy` : une feuille est ouverte, on attend.
 */
export const useInstallOffer = (busy: boolean, offer: () => void): void => {
  const target = useInstallBrowser();
  const canPrompt = useCanPrompt();
  useEffect(() => {
    if (busy || !target) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wait = (): void => {
      clearTimeout(timer);
      if (document.visibilityState === 'hidden') return;
      const today = parisDate(new Date());
      const memory = readMemory(today);
      if (!shouldOffer(memory, today, { browser: target, canPrompt })) {
        // Retient le jour de la première visite.
        writeMemory(memory);
        return;
      }
      timer = setTimeout(() => {
        // Proposée entre-temps dans un autre onglet, ou saisie en cours.
        if (readMemory(today).offered) return;
        if (isTyping()) {
          wait();
          return;
        }
        writeMemory({ ...memory, offered: true });
        offer();
      }, OFFER_DELAY_MS);
    };
    wait();
    // L'onglet d'un téléphone reste ouvert d'un jour à l'autre.
    document.addEventListener('visibilitychange', wait);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wait);
    };
  }, [busy, target, canPrompt, offer]);
};

/** Installation demandée depuis le pied de page : ne plus la proposer. */
export const markOffered = (): void =>
  writeMemory({ ...readMemory(parisDate(new Date())), offered: true });
