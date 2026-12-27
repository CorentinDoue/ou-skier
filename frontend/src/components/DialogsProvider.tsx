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
import {
  markOffered,
  useInstallBrowser,
  useInstallOffer,
} from '../installStore';
import { usePrefs } from '../prefs';
import type { InstallBrowser } from '../install';
import type { Plan, PlanStart } from '../plans';
import type { WhyDetails } from '../why';
import { DeparturePicker } from './DeparturePicker';
import { DialogsContext, type Dialogs } from './dialogs';
import { InstallSheet } from './InstallSheet';
import { Modal } from './Modal';
import { OpenLinkSheet } from './OpenLink';
import { PlanForm } from './PlanForm';
import { SharePlansSheet } from './SharePlans';
import { ScoreHelp } from './ScoreHelp';
import { WhyContent } from './WhySheet';
import { WhyTip } from './WhyTip';

type DialogId =
  'why' | 'help' | 'departure' | 'plan' | 'share' | 'link' | 'install';

/** Durée d'affichage d'une confirmation (départ changé, sortie ajoutée…). */
const TOAST_MS = 3000;

/**
 * Attente avant la bulle d'une note : la souris qui ne fait que passer sur
 * une liste n'en fait pas clignoter une à chaque ligne.
 */
const TIP_DELAY_MS = 150;

/** Ce que fait le clic sur une note, dit au bas de sa bulle. */
const TIP_HINT = 'Cliquez pour le détail';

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
  // `opening` change à chaque ouverture : la feuille repart de zéro.
  const [plan, setPlan] = useState<{ start: PlanStart; opening: number }>();
  // Gardé après la fermeture, comme `why`.
  const [shared, setShared] = useState<Plan[]>();
  const [toast, setToast] = useState<{ text: string }>();
  const [tip, setTip] = useState<{
    details: WhyDetails;
    anchor: DOMRect;
    hint: string;
  }>();
  const tipTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const browser = useInstallBrowser();
  // Gardé après la fermeture, comme `why`, même une fois installée.
  const [install, setInstall] = useState<{
    browser: InstallBrowser;
    automatic: boolean;
  }>();
  const departureInput = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setOpen(undefined), []);
  // Une feuille qui laisse la place à une autre ne doit pas la fermer.
  const closed = (id: DialogId): void =>
    setOpen((current) => (current === id ? undefined : current));
  const hideTip = useCallback(() => {
    clearTimeout(tipTimer.current);
    setTip(undefined);
  }, []);

  // Une fois la feuille fermée : tant qu'elle est ouverte, le reste de la
  // page est inerte et l'annonce ne serait pas lue.
  const announce = useCallback((text: string): void => {
    setTimeout(() => setToast({ text }), 100);
  }, []);

  const dialogs = useMemo<Dialogs>(() => {
    const show = (id: DialogId, from: HTMLElement): void => {
      setTrigger(from);
      setOpen(id);
    };
    return {
      openWhy: (details, from) => {
        hideTip();
        setWhy(details);
        show('why', from);
      },
      openHelp: (from) => show('help', from),
      openDeparture: (from) => show('departure', from),
      openPlan: (start, from) => {
        setPlan((last) => ({ start, opening: (last?.opening ?? 0) + 1 }));
        show('plan', from);
      },
      openShare: (plans, from) => {
        setShared(plans);
        show('share', from);
      },
      openLink: (from) => show('link', from),
      openInstall: (from) => {
        if (!browser) return;
        markOffered();
        setInstall({ browser, automatic: false });
        show('install', from);
      },
      showTip: (details, anchor, hint = TIP_HINT) => {
        clearTimeout(tipTimer.current);
        tipTimer.current = setTimeout(() => {
          // L'élément a pu quitter la page pendant l'attente.
          if (!anchor.isConnected) return;
          setTip({ details, anchor: anchor.getBoundingClientRect(), hint });
        }, TIP_DELAY_MS);
      },
      hideTip,
      announce,
    };
  }, [hideTip, browser, announce]);

  const offerInstall = useCallback(() => {
    if (!browser) return;
    hideTip();
    setInstall({ browser, automatic: true });
    setTrigger(undefined);
    setOpen('install');
  }, [browser, hideTip]);
  useInstallOffer(open !== undefined, offerInstall);

  // La bulle est posée d'après la place de la note : elle part au défilement.
  useEffect(() => {
    if (!tip) return undefined;
    const options = { capture: true, passive: true };
    window.addEventListener('scroll', hideTip, options);
    return () => window.removeEventListener('scroll', hideTip, options);
  }, [tip, hideTip]);

  // Changer de page (bouton « retour » du téléphone compris) ferme la feuille.
  const pathname = useLocation({ select: (location) => location.pathname });
  useEffect(() => {
    close();
    hideTip();
  }, [pathname, close, hideTip]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(undefined), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const choose = (departure: Departure): void => {
    setOrigin(departure);
    close();
    window.scrollTo({ top: 0 });
    announce(`Départ : ${departure.name} — classement mis à jour`);
  };

  return (
    <DialogsContext.Provider value={dialogs}>
      {children}
      <Modal
        open={open === 'why'}
        trigger={trigger}
        title="Pourquoi cette note ?"
        onClose={() => closed('why')}
      >
        {why && (
          <WhyContent
            details={why}
            onLeave={close}
            // La note d'où l'on vient reprendra le focus, pas cette feuille.
            onPlan={(start) => trigger && dialogs.openPlan(start, trigger)}
          />
        )}
      </Modal>
      <Modal
        open={open === 'help'}
        trigger={trigger}
        title="Comment lire les notes"
        onClose={() => closed('help')}
      >
        {open === 'help' && <ScoreHelp />}
      </Modal>
      {/* Hauteur fixe sur téléphone : la recherche reste en haut, au-dessus du
          clavier, et la feuille ne saute pas pendant la saisie. */}
      <Modal
        open={open === 'departure'}
        trigger={trigger}
        title="D’où partez-vous ?"
        onClose={() => closed('departure')}
        initialFocus={departureInput}
        className="h-[85dvh] sm:h-auto sm:min-h-96"
      >
        {open === 'departure' && (
          <DeparturePicker input={departureInput} onChoose={choose} />
        )}
      </Modal>
      <Modal
        open={open === 'plan'}
        trigger={trigger}
        title={plan?.start.plan ? 'Modifier la sortie' : 'Planifier une sortie'}
        onClose={() => closed('plan')}
      >
        {plan && (
          <PlanForm
            key={plan.opening}
            start={plan.start}
            onDone={(text) => {
              close();
              if (text) announce(text);
            }}
          />
        )}
      </Modal>
      <Modal
        open={open === 'share'}
        trigger={trigger}
        title="Partager mon planning"
        onClose={() => closed('share')}
      >
        {open === 'share' && shared && (
          <SharePlansSheet plans={shared} onDone={close} />
        )}
      </Modal>
      <Modal
        open={open === 'link'}
        trigger={trigger}
        title="Ouvrir un lien reçu"
        onClose={() => closed('link')}
      >
        {open === 'link' && <OpenLinkSheet onDone={close} />}
      </Modal>
      <Modal
        open={open === 'install'}
        trigger={trigger}
        title="Installer l’application"
        onClose={() => closed('install')}
      >
        {install && <InstallSheet {...install} onDone={close} />}
      </Modal>
      {tip && (
        <WhyTip details={tip.details} anchor={tip.anchor} hint={tip.hint} />
      )}
      <div
        role="status"
        className="toast toast-top toast-center pointer-events-none top-[calc(4rem+env(safe-area-inset-top))] z-tooltip"
      >
        {toast && <p className="alert alert-info">{toast.text}</p>}
      </div>
    </DialogsContext.Provider>
  );
};
