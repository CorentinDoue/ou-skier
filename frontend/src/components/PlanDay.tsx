import type { ReactNode } from 'react';
import { capitalize, formatDay } from '../format';
import { whenLabel } from '../moment';

/** Un jour du planning : son titre, un bouton au besoin, et ses sorties. */
export const PlanDay = ({
  date,
  today,
  action,
  children,
}: {
  date: string;
  today: string;
  action?: ReactNode;
  children: ReactNode;
}) => {
  const label = whenLabel(date, undefined, today);
  return (
    <section className="space-y-2" aria-label={formatDay(date)}>
      <div className="flex items-center justify-between gap-3 border-b border-base-300 pb-1">
        <h2 className="card-heading">
          {date === today || label === 'demain'
            ? `${capitalize(label)}, ${formatDay(date).toLowerCase()}`
            : formatDay(date)}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
};
