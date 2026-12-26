import { parisDate } from '@ou-skier/shared';
import { useState } from 'react';
import { Page, Waiting } from '../components/Page';
import { PastPlanRow, PlanCard } from '../components/PlanCard';
import { PlanForm, type PlanDraft } from '../components/PlanForm';
import { PLANNING_SKELETON } from '../components/states';
import { useForecast } from '../data';
import { capitalize, formatDay } from '../format';
import { useNow } from '../hooks';
import { whenLabel } from '../moment';
import { isPlanOver, openSlots, planDates } from '../plans';
import { usePlans } from '../plansStore';
import { REPLAYED } from '../replay';

/**
 * Sorties prévues sur les sept prochains jours. Chacune dit comment les
 * conditions ont évolué depuis le choix, et s'il y a mieux à faire. Tout reste
 * dans le navigateur (plansStore.ts).
 */
export const PlanningPage = () => {
  const query = useForecast();
  const forecast = query.data;
  const plans = usePlans();
  const now = useNow();
  const [draft, setDraft] = useState<PlanDraft>();
  const [open, setOpen] = useState(false);

  if (!forecast) {
    return (
      <Waiting
        query={query}
        skeleton={PLANNING_SKELETON}
        title="Planning"
        wide
      />
    );
  }

  // Une sortie choisie ici serait enregistrée avec les conditions d'alors.
  if (REPLAYED) {
    return (
      <Page title="Planning" forecast={forecast} wide>
        <p className="text-sm">
          Le planning ne s’utilise qu’au présent : revenez à maintenant pour
          retrouver vos sorties, telles que vous les avez laissées.
        </p>
      </Page>
    );
  }

  const today = parisDate(now);
  const edit = (next: Omit<PlanDraft, 'opening'>): void => {
    setDraft({ ...next, opening: (draft?.opening ?? 0) + 1 });
    setOpen(true);
  };
  const past = plans.filter((plan) => isPlanOver(plan, now)).reverse();
  const coming = plans.filter((plan) => !isPlanOver(plan, now));
  return (
    <Page
      title="Planning"
      heading="Planning des 7 prochains jours"
      forecast={forecast}
      wide
    >
      <p className="text-sm">
        Notez où vous comptez skier. En revenant ici, vous verrez si les
        conditions ont changé et s’il y a mieux. Vos sorties restent sur cet
        appareil.
      </p>
      <div className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-2">
        {planDates(today).map((date) => {
          const planned = coming.filter((plan) => plan.date === date);
          // La journée de ski est finie : plus rien à y prévoir.
          if (planned.length === 0 && openSlots(date, now).length === 0) {
            return null;
          }
          const label = whenLabel(date, undefined, today);
          return (
            <section
              key={date}
              className="space-y-2"
              aria-label={formatDay(date)}
            >
              <div className="flex items-center justify-between gap-3 border-b border-base-300 pb-1">
                <h2 className="card-heading">
                  {date === today || label === 'demain'
                    ? `${capitalize(label)}, ${formatDay(date).toLowerCase()}`
                    : formatDay(date)}
                </h2>
                {openSlots(date, now).length > 0 && (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`Planifier une sortie : ${formatDay(date)}`}
                    onClick={(event) =>
                      edit({ date, trigger: event.currentTarget })
                    }
                    className="btn btn-ghost text-primary"
                  >
                    Planifier
                  </button>
                )}
              </div>
              {planned.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  forecast={forecast}
                  now={now}
                  onEdit={(trigger) => edit({ date, plan, trigger })}
                />
              ))}
            </section>
          );
        })}
      </div>
      {past.length > 0 && (
        <details className="collapse collapse-arrow shrink-0 bg-base-100 shadow-card">
          <summary className="collapse-title min-h-0 px-4 py-3 text-sm font-medium">
            Sorties passées · {past.length}
          </summary>
          <div className="collapse-content px-0 pb-0!">
            <p className="px-4 pb-2 text-xs text-base-content/70">
              Avec la note annoncée quand vous les avez prévues. La fiche de la
              station montre ce qui a été relevé depuis.
            </p>
            <ul className="divide-y divide-base-300 border-t border-base-300">
              {past.map((plan) => (
                <PastPlanRow key={plan.id} plan={plan} />
              ))}
            </ul>
          </div>
        </details>
      )}
      <PlanForm
        draft={draft}
        open={open}
        forecast={forecast}
        now={now}
        onClose={() => setOpen(false)}
      />
    </Page>
  );
};
