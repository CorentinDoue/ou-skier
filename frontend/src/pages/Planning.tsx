import { STATIONS_BY_ID, parisDate } from '@ou-skier/shared';
import { useLocation } from '@tanstack/react-router';
import { useDialogs } from '../components/dialogs';
import { OpenLinkButton } from '../components/OpenLink';
import { Page, Waiting } from '../components/Page';
import { PastPlanRow, PlanCard } from '../components/PlanCard';
import { PlanDay } from '../components/PlanDay';
import { SharePlansButton } from '../components/SharePlans';
import { PLANNING_SKELETON } from '../components/states';
import { useForecast } from '../data';
import { formatDay } from '../format';
import { useNow, useReplayed } from '../hooks';
import { isPlanOver, openSlots, planDates } from '../plans';
import { useIosApp } from '../installStore';
import { usePlans } from '../plansStore';
import { parseShared } from '../sharedPlans';
import { SharedPlanning } from './SharedPlanning';

/**
 * Sorties prévues sur les sept prochains jours. Chacune dit comment les
 * conditions ont évolué depuis le choix, et s'il y a mieux à faire. Tout reste
 * dans le navigateur (plansStore.ts). Un lien de partage montre à la place les
 * sorties qu'il contient (SharedPlanning.tsx).
 */
export const PlanningPage = () => {
  const query = useForecast();
  const forecast = query.data;
  const plans = usePlans();
  const now = useNow();
  const replayed = useReplayed();
  const { openPlan } = useDialogs();
  const iosApp = useIosApp();
  const hash = useLocation({ select: (location) => location.hash });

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
  if (replayed) {
    return (
      <Page title="Planning" forecast={forecast} wide>
        <p className="text-sm">
          Le planning ne s’utilise qu’au présent : revenez-y pour retrouver vos
          sorties, telles que vous les avez laissées.
        </p>
      </Page>
    );
  }

  const shared = parseShared(hash, (id) => Object.hasOwn(STATIONS_BY_ID, id));
  if (shared) return <SharedPlanning shared={shared} forecast={forecast} />;

  const today = parisDate(now);
  const past = plans.filter((plan) => isPlanOver(plan, now)).reverse();
  const coming = plans.filter((plan) => !isPlanOver(plan, now));
  return (
    <Page
      title="Planning"
      // Court : sur téléphone, les icônes et l'âge des prévisions tiennent à côté.
      heading={
        <>
          <span className="sr-only">Planning des </span>7 prochains jours
        </>
      }
      action={
        <div className="flex">
          {coming.length > 0 && <SharePlansButton plans={coming} />}
          {iosApp && <OpenLinkButton />}
        </div>
      }
      forecast={forecast}
      wide
    >
      {/* Une fois une sortie prévue, sa carte montre à quoi sert la page. */}
      {coming.length === 0 && (
        <p className="text-sm">
          Notez où vous comptez skier : vous verrez ici si les conditions
          changent et s’il y a mieux. Vos sorties restent sur cet appareil.
        </p>
      )}
      <div className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-2">
        {planDates(today).map((date) => {
          const planned = coming.filter((plan) => plan.date === date);
          // La journée de ski est finie : plus rien à y prévoir.
          if (planned.length === 0 && openSlots(date, now).length === 0) {
            return null;
          }
          return (
            <PlanDay
              key={date}
              date={date}
              today={today}
              action={
                openSlots(date, now).length > 0 && (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`Planifier une sortie : ${formatDay(date)}`}
                    onClick={(event) => openPlan({ date }, event.currentTarget)}
                    className="btn btn-ghost text-primary"
                  >
                    Planifier
                  </button>
                )
              }
            >
              {planned.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  forecast={forecast}
                  now={now}
                  onEdit={(trigger) => openPlan({ date, plan }, trigger)}
                />
              ))}
            </PlanDay>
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
    </Page>
  );
};
