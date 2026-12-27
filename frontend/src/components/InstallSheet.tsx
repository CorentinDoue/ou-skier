import type { ReactNode } from 'react';
import {
  INSTALL_STEPS,
  type InstallBrowser,
  type InstallStep,
} from '../install';
import { promptInstall, useCanPrompt } from '../installStore';
import { usePlans } from '../plansStore';
import { usePrefs } from '../prefs';
import {
  AddToHomeIcon,
  CheckIcon,
  ExternalIcon,
  MenuDotsIcon,
  ShareIcon,
} from './icons';

const STEP_ICON: Record<InstallStep['icon'], ReactNode> = {
  share: <ShareIcon />,
  menu: <MenuDotsIcon />,
  add: <AddToHomeIcon />,
  check: <CheckIcon />,
  open: <ExternalIcon size={20} />,
};

/** Contenu de la feuille « Installer l'application ». */
export const InstallSheet = ({
  browser,
  automatic,
  onDone,
}: {
  browser: InstallBrowser;
  /** Ouverte par le site, pas par un bouton : dire où la retrouver */
  automatic: boolean;
  /** Installation acceptée, ou refusée dans la demande du navigateur */
  onDone: () => void;
}) => {
  const canPrompt = useCanPrompt();
  const { favorites } = usePrefs();
  const plans = usePlans();
  // Sur iPhone, l'application installée a son propre stockage, vide.
  const startsEmpty =
    browser.startsWith('ios-') && (favorites.length > 0 || plans.length > 0);
  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-center gap-3">
        <img
          src="/apple-touch-icon.png"
          alt=""
          width={56}
          height={56}
          className="size-14 rounded-box"
        />
        <p>
          Gardez Où skier sur votre écran d’accueil : il s’ouvre en plein écran,
          et les dernières prévisions vues restent lisibles hors connexion.
        </p>
      </div>
      {canPrompt ? (
        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={() => void promptInstall().finally(onDone)}
        >
          Installer
        </button>
      ) : (
        <ol className="space-y-2">
          {INSTALL_STEPS[browser].map(({ icon, text }, index) => (
            <li key={text} className="tile flex items-center gap-3 p-3">
              <span className="text-primary">{STEP_ICON[icon]}</span>
              <span>
                <span className="font-semibold">{index + 1}. </span>
                {text}
              </span>
            </li>
          ))}
        </ol>
      )}
      {startsEmpty && (
        <p>
          Vos favoris et votre planning restent dans ce navigateur : ils sont à
          refaire dans l’application.
        </p>
      )}
      {automatic && (
        <p className="text-xs text-base-content/70">
          Cette proposition ne reviendra pas. Vous la retrouverez en bas de
          page, sous « Installer l’application ».
        </p>
      )}
    </div>
  );
};
