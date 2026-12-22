import { PRACTICES, type Practice } from '@ou-skier/shared';
import { useId, type ReactNode } from 'react';
import type { PracticeFilter } from '../prefs';
import { PracticeIcon } from './icons';

/**
 * Choix exclusif, toutes les options visibles : des boutons radio, donc les
 * flèches du clavier passent de l'une à l'autre. Largeurs égales, sans
 * défilement horizontal dès 360 px.
 */
export const RadioTabs = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** Ce que l'on choisit, pour les lecteurs d'écran */
  label: string;
  options: {
    id: T;
    label: string;
    icon?: ReactNode;
    /** Montrée, mais pas choisissable */
    disabled?: boolean;
  }[];
  value: T;
  onChange: (id: T) => void;
}) => {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="tabs tabs-box w-full flex-nowrap border border-base-300 bg-base-100"
    >
      {options.map((option) => (
        <label
          key={option.id}
          // daisyUI trace le contour du clavier dans la couleur du texte : blanc
          // sur blanc pour l'option choisie, sans celle-ci.
          className="tab min-w-0 flex-1 flex-nowrap gap-1.5 whitespace-nowrap px-1 font-medium text-base-content has-checked:bg-primary has-checked:text-primary-content has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-primary"
        >
          <input
            type="radio"
            name={name}
            value={option.id}
            checked={option.id === value}
            disabled={option.disabled}
            onChange={() => onChange(option.id)}
          />
          {option.icon && (
            <span className="hidden sm:inline-flex">{option.icon}</span>
          )}
          {option.label}
        </label>
      ))}
    </div>
  );
};

const PRACTICE_TAB: Record<PracticeFilter, string> = {
  all: 'Toutes',
  nordic: 'Nordique',
  piste: 'Piste',
  powder: 'Poudreuse',
};

const practiceOptions = <T extends PracticeFilter>(ids: T[]) =>
  ids.map((id) => ({
    id,
    label: PRACTICE_TAB[id],
    icon: <PracticeIcon practice={id} />,
  }));

/** Le choix de la discipline, le même sur toutes les pages. */
export const PracticeSwitch = ({
  value,
  onChange,
}: {
  value: PracticeFilter;
  onChange: (practice: PracticeFilter) => void;
}) => (
  // Sur grand écran, étiré d'un bord à l'autre, il écraserait la page.
  <div className="w-full lg:max-w-2xl">
    <RadioTabs<PracticeFilter>
      label="Discipline"
      options={practiceOptions<PracticeFilter>(['all', ...PRACTICES])}
      value={value}
      onChange={onChange}
    />
  </div>
);

/** Sans « Toutes », pour un classement : il porte sur une seule discipline. */
export const SinglePracticeSwitch = ({
  value,
  onChange,
}: {
  value: Practice;
  onChange: (practice: Practice) => void;
}) => (
  <RadioTabs<Practice>
    label="Discipline"
    options={practiceOptions(PRACTICES)}
    value={value}
    onChange={onChange}
  />
);
