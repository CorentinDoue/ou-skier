import type { Practice } from '@ou-skier/shared';
import { Link } from '@tanstack/react-router';
import { useNow, useReplayed } from '../hooks';
import type { When } from '../moment';
import { isPlanned, plannableSlots } from '../plans';
import { usePlans } from '../plansStore';
import { useDialogs } from './dialogs';

/**
 * Raccourci vers le planning, posé à côté de ce qu'il reprend : la station, la
 * discipline et le moment déjà à l'écran. Déjà prévu, il mène au planning ; pour
 * un moment terminé, au-delà de sept jours ou vu dans une version passée du site,
 * il s'efface.
 */
export const PlanButton = ({
  station,
  practice,
  when,
  className = '',
}: {
  station: { id: string; name: string };
  practice: Practice;
  when: Pick<When, 'date' | 'slot'>;
  className?: string;
}) => {
  const { openPlan } = useDialogs();
  const plans = usePlans();
  const slots = plannableSlots(when, useNow());
  const replayed = useReplayed();
  if (!slots || replayed) return null;
  const choice = { date: when.date, slots, practice, stationId: station.id };
  if (isPlanned(plans, choice)) {
    return (
      <Link to="/planning" className={`btn ${className}`}>
        Voir au planning
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`Ajouter au planning : ${station.name}`}
      onClick={(event) => openPlan(choice, event.currentTarget)}
      className={`btn ${className}`}
    >
      Ajouter au planning
    </button>
  );
};
