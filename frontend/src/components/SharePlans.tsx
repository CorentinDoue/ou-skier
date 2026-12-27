import { useId, useRef, useState } from 'react';
import type { Plan } from '../plans';
import { shareUrl } from '../sharedPlans';
import { useDialogs } from './dialogs';
import { ShareIcon } from './icons';

/** Partager ses sorties : icône dans le ciel, à côté du titre. */
export const SharePlansButton = ({ plans }: { plans: Plan[] }) => {
  const { openShare } = useDialogs();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label="Partager mon planning"
      onClick={(event) => openShare(plans, event.currentTarget)}
      className="btn btn-ghost btn-masthead px-2.5"
    >
      <ShareIcon />
      <span className="max-lg:hidden">Partager</span>
    </button>
  );
};

/** Contenu de la feuille « Partager mon planning » : le lien de ces sorties. */
export const SharePlansSheet = ({
  plans,
  onDone,
}: {
  plans: Plan[];
  onDone: () => void;
}) => {
  const { announce } = useDialogs();
  const [refused, setRefused] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const fieldId = useId();
  const url = shareUrl(plans, window.location.origin);

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(url);
      onDone();
      announce('Lien copié');
    } catch {
      // Copie refusée par le navigateur : le lien reste à copier à la main.
      setRefused(true);
      field.current?.select();
    }
  };
  const send = async (): Promise<void> => {
    try {
      await navigator.share({ title: 'Mon planning de ski', url });
      onDone();
    } catch {
      // Envoi abandonné : la feuille reste ouverte.
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm">
        {plans.length > 1
          ? `Ce lien contient vos ${plans.length} sorties à venir.`
          : 'Ce lien contient votre sortie à venir.'}{' '}
        Qui l’ouvre peut les consulter, puis les reprendre dans son propre
        planning. Si vous changez vos sorties, envoyez un nouveau lien.
      </p>
      <div>
        <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium">
          Lien
        </label>
        {/* Texte de 16 px : en dessous, iOS agrandit la page. */}
        <input
          ref={field}
          id={fieldId}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="input w-full text-base"
        />
        <p role="status" className="text-sm">
          {refused && 'Copie impossible ici : copiez le lien à la main.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void copy()}
          className="btn btn-primary flex-auto"
        >
          Copier le lien
        </button>
        {'share' in navigator && (
          <button
            type="button"
            onClick={() => void send()}
            className="btn btn-outline flex-auto"
          >
            Envoyer…
          </button>
        )}
      </div>
    </div>
  );
};
