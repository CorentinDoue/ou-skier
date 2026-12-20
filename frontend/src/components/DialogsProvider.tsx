import type { Departure } from '@ou-skier/shared';
import { useLocation } from '@tanstack/react-router';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePrefs } from '../prefs';
import type { WhyDetails } from '../why';
import { DeparturePicker } from './DeparturePicker';
import { DialogsContext, type Dialogs } from './dialogs';
import { Modal } from './Modal';
import { ScoreHelp } from './ScoreHelp';
import { WhyContent } from './WhySheet';

type DialogId = 'why' | 'help' | 'departure';

/** Durée d'affichage de la confirmation d'un changement de départ. */
const TOAST_MS = 3000;

/**
 * Une seule instance de chaque feuille pour tout le site, à la racine : les
 * pages les ouvrent par `useDialogs`.
 */
export const DialogsProvider = ({ children }: { children: ReactNode }) => {
  const { setOrigin } = usePrefs();
  const [open, setOpen] = useState<DialogId>();
  const [trigger, setTrigger] = useState<HTMLElement>();
  // Gardé après la fermeture : la feuille ne se vide pas pendant l'animation.
  const [why, setWhy] = useState<WhyDetails>();
  const [toast, setToast] = useState<{ name: string }>();
  const departureInput = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setOpen(undefined), []);

  const dialogs = useMemo<Dialogs>(() => {
    const show = (id: DialogId, from: HTMLElement): void => {
      setTrigger(from);
      setOpen(id);
    };
    return {
      openWhy: (details, from) => {
        setWhy(details);
        show('why', from);
      },
      openHelp: (from) => show('help', from),
      openDeparture: (from) => show('departure', from),
    };
  }, []);

  // Changer de page (bouton « retour » du téléphone compris) ferme la feuille.
  const pathname = useLocation({ select: (location) => location.pathname });
  useEffect(() => close(), [pathname, close]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(undefined), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const choose = (departure: Departure): void => {
    setOrigin(departure);
    close();
    window.scrollTo({ top: 0 });
    // Une fois la feuille fermée : tant qu'elle est ouverte, le reste de la
    // page est inerte et l'annonce ne serait pas lue.
    setTimeout(() => setToast({ name: departure.name }), 100);
  };

  return (
    <DialogsContext.Provider value={dialogs}>
      {children}
      <Modal
        open={open === 'why'}
        trigger={trigger}
        title="Pourquoi cette note ?"
        onClose={close}
      >
        {why && <WhyContent details={why} onLeave={close} />}
      </Modal>
      <Modal
        open={open === 'help'}
        trigger={trigger}
        title="Comment lire les notes"
        onClose={close}
      >
        {open === 'help' && <ScoreHelp />}
      </Modal>
      {/* Hauteur fixe sur téléphone : la recherche reste en haut, au-dessus du
          clavier, et la feuille ne saute pas pendant la saisie. */}
      <Modal
        open={open === 'departure'}
        trigger={trigger}
        title="D’où partez-vous ?"
        onClose={close}
        initialFocus={departureInput}
        className="h-[85dvh] sm:h-auto sm:min-h-96"
      >
        {open === 'departure' && (
          <DeparturePicker input={departureInput} onChoose={choose} />
        )}
      </Modal>
      <div
        role="status"
        className="toast toast-top toast-center pointer-events-none top-[calc(4rem+env(safe-area-inset-top))] z-tooltip"
      >
        {toast && (
          <p className="alert alert-info">
            Départ : {toast.name} — classement mis à jour
          </p>
        )}
      </div>
    </DialogsContext.Provider>
  );
};
