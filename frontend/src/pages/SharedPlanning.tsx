import {
  PRACTICE_SHORT,
  STATIONS_BY_ID,
  parisDate,
  type Forecast,
} from '@ou-skier/shared';
import { Link, useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { CopyForApp } from '../components/OpenLink';
import { useDialogs } from '../components/dialogs';
import { Modal } from '../components/Modal';
import { Page } from '../components/Page';
import { SharedPlanCard } from '../components/PlanCard';
import { PlanDay } from '../components/PlanDay';
import { formatDay } from '../format';
import { useNow } from '../hooks';
import {
  conflictsWith,
  isPlanOver,
  isPlanned,
  slotsLabel,
  type Plan,
  type PlanChoice,
} from '../plans';
import { useInstallBrowser } from '../installStore';
import { importPlans, usePlans } from '../plansStore';
import { usePrefs } from '../prefs';
import { sameChoice, upcomingShared, type SharedPlans } from '../sharedPlans';

/** Même page sans le `#` : le lien vers son planning n'est pas « actif ». */
const SAME_HASH = { includeHash: true };

/** Reprendre les sorties partagées : à côté des siennes, ou à leur place. */
const ImportCard = ({
  shared,
  coming,
  forecast,
}: {
  shared: PlanChoice[];
  /** Ses propres sorties à venir */
  coming: Plan[];
  forecast: Forecast;
}) => {
  const { announce } = useDialogs();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const replaceButton = useRef<HTMLButtonElement>(null);
  const added = shared.filter((choice) => !isPlanned(coming, choice));
  const clashing = added.filter(
    (choice) => conflictsWith(coming, choice).length > 0,
  ).length;
  const lost = coming.filter(
    (plan) => !shared.some((choice) => sameChoice(plan, choice)),
  );
  const run = (replacing: boolean): void => {
    importPlans(shared, forecast, { replacing });
    announce(
      replacing
        ? 'Planning remplacé'
        : added.length > 1
          ? `${added.length} sorties ajoutées au planning`
          : 'Sortie ajoutée au planning',
    );
    void navigate({ to: '/planning' });
  };
  return (
    <>
      <section
        aria-label="Reprendre ces sorties"
        className="card space-y-3 bg-base-100 p-4 text-sm shadow-card"
      >
        <p>
          {added.length === 0
            ? 'Ces sorties sont déjà dans votre planning.'
            : 'Vous consultez le planning de quelqu’un d’autre : le vôtre ne change pas tant que vous n’ajoutez rien.'}
          {clashing > 0 &&
            (clashing > 1
              ? ` ${clashing} de ces sorties tombent en même temps que les vôtres : ajouter garde les deux.`
              : ' Une de ces sorties tombe en même temps qu’une des vôtres : ajouter garde les deux.')}
        </p>
        <div className="flex flex-wrap gap-2">
          {added.length > 0 && (
            <button
              type="button"
              onClick={() => run(false)}
              className="btn btn-primary max-sm:flex-auto"
            >
              Ajouter à mon planning
            </button>
          )}
          {lost.length > 0 && (
            <button
              ref={replaceButton}
              type="button"
              aria-haspopup="dialog"
              onClick={() => setConfirming(true)}
              className="btn btn-outline max-sm:flex-auto"
            >
              Remplacer mon planning
            </button>
          )}
          <Link
            to="/planning"
            activeOptions={SAME_HASH}
            className="btn btn-ghost max-sm:flex-auto"
          >
            Voir mon planning
          </Link>
        </div>
      </section>
      <Modal
        open={confirming}
        trigger={replaceButton.current ?? undefined}
        title="Remplacer mon planning ?"
        onClose={() => setConfirming(false)}
      >
        <div className="space-y-4 text-sm">
          <div className="space-y-1.5">
            <p>
              {lost.length > 1
                ? `Ces ${lost.length} sorties seront supprimées de votre planning :`
                : 'Cette sortie sera supprimée de votre planning :'}
            </p>
            <ul className="tile space-y-1 p-3">
              {lost.map((plan) => (
                <li key={plan.id}>
                  <span className="font-medium">
                    {STATIONS_BY_ID[plan.stationId]?.name}
                  </span>
                  , {PRACTICE_SHORT[plan.practice]},{' '}
                  {formatDay(plan.date).toLowerCase()}, {slotsLabel(plan.slots)}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => run(true)}
              className="btn btn-primary flex-auto"
            >
              Remplacer
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="btn btn-outline flex-auto"
            >
              Garder le mien
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
};

/**
 * Planning reçu par un lien : en consultation, avec les prévisions du moment et
 * les temps de route de qui lit. Rien n'est enregistré sans son accord.
 */
export const SharedPlanning = ({
  shared: { plans, damaged },
  forecast,
}: {
  shared: SharedPlans;
  forecast: Forecast;
}) => {
  const now = useNow();
  const { origin } = usePrefs();
  const inIosBrowser = useInstallBrowser()?.startsWith('ios-') === true;
  const coming = usePlans().filter((plan) => !isPlanOver(plan, now));
  const today = parisDate(now);
  const shown = upcomingShared(plans, today, now);
  return (
    <Page
      title="Planning partagé"
      heading="Planning partagé avec vous"
      forecast={forecast}
      wide
    >
      {damaged && (
        <p className="text-sm">
          {plans.length > 0
            ? 'Une partie du lien n’a pas pu être lue : il manque peut-être des sorties.'
            : 'Ce lien n’a pas pu être lu : il a sans doute été coupé. Demandez qu’on vous le renvoie.'}
        </p>
      )}
      {shown.length > 0 ? (
        <>
          <ImportCard shared={shown} coming={coming} forecast={forecast} />
          {inIosBrowser && <CopyForApp />}
          <p className="text-sm">
            Notes d’après les prévisions actuelles, temps de route depuis{' '}
            {origin.name}.
          </p>
          <div className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-2">
            {[...new Set(shown.map(({ date }) => date))].map((date) => (
              <PlanDay key={date} date={date} today={today}>
                {shown
                  .filter((plan) => plan.date === date)
                  .map((plan) => (
                    <SharedPlanCard
                      key={`${plan.stationId} ${plan.practice} ${plan.slots.join('')}`}
                      plan={plan}
                      forecast={forecast}
                      mine={isPlanned(coming, plan)}
                    />
                  ))}
              </PlanDay>
            ))}
          </div>
        </>
      ) : (
        <>
          {plans.length > 0 && (
            <p className="text-sm">Les sorties de ce lien sont passées.</p>
          )}
          <Link
            to="/planning"
            activeOptions={SAME_HASH}
            className="btn btn-primary self-start"
          >
            Voir mon planning
          </Link>
        </>
      )}
    </Page>
  );
};
