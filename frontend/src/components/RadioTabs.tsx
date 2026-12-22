import { PRACTICES, type Practice } from '@ou-skier/shared';
import { useId, type CSSProperties, type ReactNode } from 'react';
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
      className="tabs tabs-box w-full flex-nowrap"
      // Place du curseur qui glisse sous l'option choisie (index.css).
      style={
        {
          '--n': options.length,
          '--i': options.findIndex((option) => option.id === value),
        } as CSSProperties
      }
    >
      {options.map((option) => (
        <label
          key={option.id}
          className="tab flex-1 flex-nowrap gap-1.5 whitespace-nowrap px-0.5 font-semibold has-disabled:cursor-not-allowed has-disabled:opacity-50"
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
