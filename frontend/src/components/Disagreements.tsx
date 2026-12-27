import type { ModelDisagreement } from '@ou-skier/shared';
import { formatSun } from '../format';
import { formatWindow } from '../moment';

const KIND: Record<
  ModelDisagreement['kind'],
  { label: string; format: (value: number) => string }
> = {
  sun: { label: 'Soleil', format: formatSun },
  precip: {
    label: 'Précipitations',
    format: (value) => `${Math.round(value)}\u00a0mm`,
  },
};

/**
 * Ce que chaque modèle météo annonce là où ils divergent, et la valeur dont la
 * note se sert. Une version passée du site peut ne pas avoir ce détail.
 */
export const Disagreements = ({ items }: { items: ModelDisagreement[] }) => (
  <section className="alert alert-warning alert-soft block justify-items-stretch space-y-2 border-warning px-3 py-2 text-sm text-base-content">
    <h3 className="font-semibold">Modèles météo en désaccord</h3>
    {items.map(({ kind, window, models, used }) => {
      const { label, format } = KIND[kind];
      return (
        <div key={`${kind}-${window[0]}`}>
          <p className="font-medium">
            {label}, {formatWindow(window)}
          </p>
          <dl className="tabular-nums">
            {models.map(({ name, value }) => (
              <div key={name} className="flex justify-between gap-3">
                <dt>{name}</dt>
                <dd>{format(value)}</dd>
              </div>
            ))}
            <div className="mt-0.5 flex justify-between gap-3 border-t border-warning pt-0.5 font-semibold">
              <dt>Retenu pour la note</dt>
              <dd>{format(used)}</dd>
            </div>
          </dl>
        </div>
      );
    })}
    <p>
      La note peut donc changer nettement&nbsp;: à revérifier avant de partir.
    </p>
  </section>
);
