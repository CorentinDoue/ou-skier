import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { CloseIcon } from './icons';

/**
 * Feuille qui monte du bas sur téléphone, fenêtre centrée au-delà. L'élément
 * `<dialog>` natif apporte la touche Échap, le focus gardé à l'intérieur et
 * le reste de la page rendu inerte.
 */
export const Modal = ({
  open,
  trigger,
  title,
  onClose,
  initialFocus,
  className = '',
  children,
}: {
  open: boolean;
  /** Élément qui reprend le focus à la fermeture */
  trigger: HTMLElement | undefined;
  title: string;
  onClose: () => void;
  /** Champ à activer dès l'ouverture, plutôt que le bouton de fermeture */
  initialFocus?: RefObject<HTMLElement | null>;
  className?: string;
  children: ReactNode;
}) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      initialFocus?.current?.focus();
    } else if (!open && element.open) {
      element.close();
    }
  }, [open, initialFocus]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="modal modal-bottom sm:modal-middle"
      onClose={() => {
        // Sans défilement : la page reste où l'on était.
        if (trigger?.isConnected) trigger.focus({ preventScroll: true });
        onClose();
      }}
    >
      <div
        className={`modal-box px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 ${className}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          <form method="dialog">
            <button
              type="submit"
              aria-label="Fermer"
              className="btn btn-circle btn-ghost -mr-2"
            >
              <CloseIcon />
            </button>
          </form>
        </div>
        {children}
      </div>
      {/* Toucher à côté ferme aussi ; au clavier, Échap et « Fermer » suffisent. */}
      <form method="dialog" className="modal-backdrop" aria-hidden>
        <button type="submit" tabIndex={-1}>
          Fermer
        </button>
      </form>
    </dialog>
  );
};
