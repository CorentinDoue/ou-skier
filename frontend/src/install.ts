/*
 * Installer le site comme une application, sur téléphone et tablette. Selon le
 * navigateur : son propre bouton d'installation, ou les gestes à faire, car
 * aucun navigateur d'iPhone ne permet à une page de lancer l'installation.
 */

export type InstallBrowser =
  | 'ios-safari'
  | 'ios-chrome'
  | 'ios-firefox'
  | 'ios-other'
  | 'ios-embedded'
  | 'android-chromium'
  | 'android-samsung'
  | 'android-firefox'
  | 'android-embedded';

/** Navigateurs logés dans une autre application : aucun ne sait installer. */
const EMBEDDED =
  /FBAN|FBAV|Instagram|Line\/|LinkedInApp|Snapchat|musical_ly|TikTok|GSA\/|; wv\)/;

/** Navigateur mobile en cours ; absent sur ordinateur. */
export const installBrowser = (
  userAgent: string,
  touchPoints: number,
): InstallBrowser | undefined => {
  // L'iPad se présente comme un Mac ; aucun Mac n'a d'écran tactile.
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) ||
    (userAgent.includes('Macintosh') && touchPoints > 1);
  if (ios) {
    if (EMBEDDED.test(userAgent)) return 'ios-embedded';
    if (userAgent.includes('CriOS/')) return 'ios-chrome';
    if (userAgent.includes('FxiOS/')) return 'ios-firefox';
    if (/EdgiOS\/|OPT\/|OPiOS\/|DuckDuckGo\/|Ddg\//.test(userAgent)) {
      return 'ios-other';
    }
    // Une vue web sans nom de navigateur n'annonce pas « Safari ».
    return userAgent.includes('Safari/') ? 'ios-safari' : 'ios-embedded';
  }
  if (!userAgent.includes('Android')) return undefined;
  if (EMBEDDED.test(userAgent)) return 'android-embedded';
  if (userAgent.includes('SamsungBrowser/')) return 'android-samsung';
  if (userAgent.includes('Firefox/')) return 'android-firefox';
  return 'android-chromium';
};

export interface InstallStep {
  icon: 'share' | 'menu' | 'add' | 'check' | 'open';
  text: string;
}

const IOS_END: InstallStep[] = [
  {
    icon: 'add',
    text: 'Faites défiler la liste et choisissez « Sur l’écran d’accueil ».',
  },
  { icon: 'check', text: 'Touchez « Ajouter ».' },
];

/** Gestes à faire dans chaque navigateur. */
export const INSTALL_STEPS: Record<InstallBrowser, InstallStep[]> = {
  'ios-safari': [
    {
      icon: 'share',
      text: 'Touchez le bouton « Partager » de Safari. S’il n’est pas visible, il est dans le menu « ••• ».',
    },
    ...IOS_END,
  ],
  'ios-chrome': [
    {
      icon: 'share',
      text: 'Touchez le bouton « Partager », à droite de la barre d’adresse de Chrome.',
    },
    ...IOS_END,
  ],
  'ios-firefox': [
    {
      icon: 'share',
      text: 'Touchez le bouton « Partager », dans la barre d’adresse de Firefox.',
    },
    ...IOS_END,
  ],
  'ios-other': [
    {
      icon: 'share',
      text: 'Touchez « Partager », dans la barre d’adresse ou le menu du navigateur.',
    },
    ...IOS_END,
  ],
  'ios-embedded': [
    {
      icon: 'open',
      text: 'Ouvrez ou-skier.fr dans Safari ou Chrome : l’application où vous êtes ne permet pas l’installation.',
    },
    {
      icon: 'add',
      text: 'En bas de page, touchez de nouveau « Installer l’application ».',
    },
  ],
  'android-chromium': [
    { icon: 'menu', text: 'Ouvrez le menu du navigateur.' },
    {
      icon: 'add',
      text: 'Choisissez « Ajouter à l’écran d’accueil » ou « Installer l’application ».',
    },
    { icon: 'check', text: 'Confirmez l’installation.' },
  ],
  'android-samsung': [
    { icon: 'menu', text: 'Ouvrez le menu du navigateur.' },
    {
      icon: 'add',
      text: 'Choisissez « Ajouter page à », puis « Écran d’accueil ».',
    },
    { icon: 'check', text: 'Confirmez l’ajout.' },
  ],
  'android-firefox': [
    { icon: 'menu', text: 'Ouvrez le menu de Firefox.' },
    {
      icon: 'add',
      text: 'Choisissez « Ajouter l’application à l’écran d’accueil ». Si la ligne n’est pas visible, elle est sous « Plus ».',
    },
    { icon: 'check', text: 'Confirmez l’ajout.' },
  ],
  'android-embedded': [
    {
      icon: 'open',
      text: 'Ouvrez ou-skier.fr dans Chrome : l’application où vous êtes ne permet pas l’installation.',
    },
    {
      icon: 'add',
      text: 'En bas de page, touchez de nouveau « Installer l’application ».',
    },
  ],
};

/** Ce que le navigateur retient de la proposition d'installer. */
export interface InstallMemory {
  /** Jour de la première visite (YYYY-MM-DD) */
  firstVisit: string;
  /** Proposition déjà faite : plus jamais d'elle-même */
  offered: boolean;
}

/** Relit la mémoire ; illisible ou absente, la visite compte pour la première. */
export const parseInstallMemory = (
  stored: string | null,
  today: string,
): InstallMemory => {
  try {
    const value = JSON.parse(stored ?? 'null') as InstallMemory | null;
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value.firstVisit)) {
      return {
        firstVisit: value.firstVisit,
        offered: value.offered === true,
      };
    }
  } catch {
    // Valeur illisible : on repart d'une première visite.
  }
  return { firstVisit: today, offered: false };
};

/**
 * Le site propose de lui-même l'installation une seule fois, à qui revient un
 * autre jour que celui de sa première visite.
 */
export const shouldOffer = (
  memory: InstallMemory,
  today: string,
  {
    browser,
    canPrompt,
  }: {
    browser: InstallBrowser | undefined;
    /** Le navigateur a donné son bouton d'installation */
    canPrompt: boolean;
  },
): boolean => {
  if (memory.offered || today <= memory.firstVisit) return false;
  switch (browser) {
    case undefined:
    // Rien à y installer : l'explication attend en pied de page.
    case 'ios-embedded':
    case 'android-embedded':
      return false;
    // Sans son bouton, l'application est sans doute déjà installée.
    case 'android-chromium':
      return canPrompt;
    default:
      return true;
  }
};
