import { useNavigate } from '@tanstack/react-router';
import { useId, useRef, useState } from 'react';
import { findShared } from '../sharedPlans';
import { useDialogs } from './dialogs';
import { Modal } from './Modal';

/**
 * Application installée sur iPhone : un lien reçu s'ouvre dans le navigateur,
 * jamais ici. On le colle donc à la main pour voir le planning partagé.
 */
export const OpenLinkButton = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const fieldId = useId();
  const problemId = useId();

  /** Vrai si le texte contient un planning, qui s'affiche alors. */
  const show = (value: string): boolean => {
    const hash = findShared(value);
    if (hash === undefined) return false;
    void navigate({ to: '/planning', hash });
    return true;
  };
  const paste = async (): Promise<void> => {
    try {
      const value = await navigator.clipboard.readText();
      setText(value);
      if (!show(value)) {
        setProblem('Le texte copié ne contient pas de planning partagé.');
      }
    } catch {
      // Refusé par l'appareil, ou bulle « Coller » ignorée.
      setProblem('Collez le lien dans le champ.');
      field.current?.focus();
    }
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setText('');
          setProblem('');
          setOpen(true);
        }}
        className="btn btn-outline"
      >
        Ouvrir un lien reçu
      </button>
      <Modal
        open={open}
        trigger={button.current ?? undefined}
        title="Ouvrir un lien reçu"
        onClose={() => setOpen(false)}
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!show(text)) {
              setProblem('Ce lien ne contient pas de planning partagé.');
            }
          }}
        >
          <p className="text-sm">
            Sur iPhone et iPad, un lien s’ouvre dans le navigateur et non dans
            l’application. Pour voir ici un planning partagé, copiez son lien
            dans le message reçu, puis collez-le.
          </p>
          <div>
            <label
              htmlFor={fieldId}
              className="mb-1.5 block text-sm font-medium"
            >
              Lien
            </label>
            {/* Texte de 16 px : en dessous, iOS agrandit la page. */}
            <input
              ref={field}
              id={fieldId}
              value={text}
              inputMode="url"
              autoComplete="off"
              aria-describedby={problemId}
              onChange={(event) => {
                setText(event.target.value);
                setProblem('');
              }}
              className="input w-full text-base"
            />
            <p id={problemId} role="status" className="mt-1.5 text-sm">
              {problem}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {text.trim() === '' ? (
              <button
                type="button"
                onClick={() => void paste()}
                className="btn btn-primary flex-auto"
              >
                Coller le lien
              </button>
            ) : (
              <button type="submit" className="btn btn-primary flex-auto">
                Voir le planning
              </button>
            )}
          </div>
        </form>
      </Modal>
    </>
  );
};

/** Dans le navigateur d'un iPhone : comment passer ce planning à l'application. */
export const CopyForApp = () => {
  const { announce } = useDialogs();
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      announce('Lien copié : collez-le dans l’application');
    } catch {
      announce('Copie impossible ici');
    }
  };
  return (
    <details className="collapse collapse-arrow shrink-0 bg-base-100 shadow-card">
      <summary className="collapse-title min-h-0 px-4 py-3 text-sm font-medium">
        Vous avez installé l’application ?
      </summary>
      <div className="collapse-content space-y-3 px-4 text-sm">
        <p>
          Son planning est séparé de celui du navigateur. Copiez ce lien, puis,
          dans l’application, ouvrez Planning et touchez « Ouvrir un lien
          reçu ».
        </p>
        <button
          type="button"
          onClick={() => void copy()}
          className="btn btn-outline"
        >
          Copier le lien
        </button>
      </div>
    </details>
  );
};
