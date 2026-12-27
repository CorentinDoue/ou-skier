import {
  PRACTICE_SHORT,
  STATIONS_BY_ID,
  WORTH_IT_SCORE,
  type Forecast,
} from '@ou-skier/shared';
import { Link } from '@tanstack/react-router';
import { capitalize, driveText, formatAgo, formatDay } from '../format';
import { SLOT_SPOKEN, momentSearch } from '../moment';
import {
  baselineOf,
  conflictsWith,
  openSlots,
  planConditions,
  reviewPlan,
  slotHours,
  slotsLabel,
  type Alternative,
  type Evolution,
  type Plan,
  type PlanChoice,
  type PlanConditions,
  type PlanReview,
} from '../plans';
import { removePlan, savePlan, usePlans } from '../plansStore';
import { usePrefs } from '../prefs';
import { besideNote, isUncertain } from '../warnings';
import { bandFor, whyOf } from '../why';
import { useDialogs } from './dialogs';
import { CheckIcon, PracticeIcon } from './icons';
import {
  Conditions,
  ConfidenceTag,
  ScoreBadge,
  SlotStrip,
  WarningLine,
} from './ui';

const TREND: Record<Evolution['trend'], string> = {
  better: 'Mieux que prévu',
  same: 'Comme prévu',
  worse: 'Moins bien que prévu',
};

/** Ce qui explique l'écart, à la suite de « Moins bien que prévu : ». */
const CAUSE: Record<NonNullable<Evolution['cause']>, string> = {
  weather: 'surtout la météo',
  snow: 'surtout l’état de la neige',
  other: 'surtout l’épaisseur de neige, l’ouverture du domaine ou un risque',
};

/** Comment les conditions ont évolué depuis que la sortie est prévue. */
const EvolutionBlock = ({
  plan,
  review: { evolution, comparesWholeDay },
  now,
}: {
  plan: Plan;
  review: PlanReview;
  now: Date;
}) => {
  if (!plan.baseline) return null;
  if (!evolution) {
    return (
      <p className="text-sm text-base-content/70">
        Pas de nouvelle prévision depuis votre choix.
      </p>
    );
  }
  const { trend, before, after, cause, changes, newWarnings, goneWarnings } =
    evolution;
  return (
    <div className="tile space-y-1.5 p-3 text-sm">
      <p>
        <span className="font-semibold">{TREND[trend]}</span>
        {cause && ` : ${CAUSE[cause]}`}.{' '}
        {before === after ? (
          <>Toujours {after}</>
        ) : (
          <>
            De {before} à <span className="font-semibold">{after}</span>
          </>
        )}
        {comparesWholeDay && ' sur la journée entière'}, depuis votre choix{' '}
        {formatAgo(plan.savedAt, now.getTime())}.
      </p>
      {comparesWholeDay && (
        <p className="text-xs text-base-content/70">
          Votre choix n’a pas de repère pour ce créneau précis.
        </p>
      )}
      {changes.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
          {changes.map((change) => (
            <div key={change.label} className="contents">
              <dt className="text-base-content/70">{change.label}</dt>
              <dd>
                {change.before} <span aria-hidden>→</span>
                <span className="sr-only">, maintenant </span>{' '}
                <span className="font-medium">{change.after}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {newWarnings.length > 0 && (
        <div>
          <p className="font-medium">Nouveau depuis</p>
          <WarningLine warnings={newWarnings} />
        </div>
      )}
      {goneWarnings.length > 0 && (
        <p>
          <span className="font-medium">N’est plus annoncé : </span>
          {goneWarnings.join(' · ')}
        </p>
      )}
    </div>
  );
};

const alternativeText = ({ kind, entry, slots }: Alternative): string =>
  ({
    place: `${entry.station.name}, même discipline`,
    slot: `Plutôt ${SLOT_SPOKEN[slots[0] ?? 0]}, même station`,
    practice: `${capitalize(PRACTICE_SHORT[entry.practice])} à ${entry.station.name}`,
  })[kind];

/** Où, quand, quoi, et la note du moment : le haut de la carte d'une sortie. */
const PlanHead = ({
  plan,
  conditions: { day, detailed },
}: {
  plan: PlanChoice;
  conditions: PlanConditions;
}) => {
  const { origin } = usePrefs();
  const station = STATIONS_BY_ID[plan.stationId];
  if (!station) return null;
  const { practice, slots, date } = plan;
  const drive = origin.min[station.id];
  const why = day && whyOf(station, practice, day);
  // Un seul créneau : le lien et l'explication mènent à lui.
  const search = momentSearch({
    date,
    slot: detailed && slots.length === 1 ? slots[0] : undefined,
  });
  return (
    <div className="flex items-start gap-3">
      <ScoreBadge
        score={day?.practices[practice]?.score}
        size="lg"
        why={
          why && {
            ...why,
            search,
            moment: `${formatDay(date)}${detailed ? ` · ${slotsLabel(slots)}` : ''}`,
          }
        }
      />
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="card-heading">
          <Link
            to="/station/$id"
            params={{ id: station.id }}
            search={search}
            className="link link-hover"
          >
            {station.name}
          </Link>
        </h3>
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
          <PracticeIcon practice={practice} size={18} />
          <span className="font-medium">
            {capitalize(PRACTICE_SHORT[practice])}, {slotsLabel(slots)}
          </span>
          {drive !== undefined && (
            <span className="text-base-content/70">
              {driveText(drive, origin.via?.[station.id])}
            </span>
          )}
        </p>
        {day && (
          <Conditions
            band={bandFor(day, practice)}
            window={detailed ? [0, slotHours(slots)] : undefined}
          />
        )}
      </div>
    </div>
  );
};

/** Fiabilité de la note, et ses créneaux quand il y en a plusieurs. */
const PlanDetail = ({
  plan: { stationId, practice, slots, date },
  conditions: { day, detailed },
  forecast,
}: {
  plan: PlanChoice;
  conditions: PlanConditions;
  forecast: Forecast;
}) => {
  const station = STATIONS_BY_ID[stationId];
  if (!station || !day) return null;
  const whole = forecast.stations
    .find((item) => item.stationId === stationId)
    ?.days.find((item) => item.date === date);
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-base-content/70">
        <ConfidenceTag confidence={day.confidence} />
        {!detailed
          ? 'Note de la journée entière : le détail par créneau arrive l’avant-veille.'
          : slots.length > 1 && 'Note moyenne des créneaux choisis.'}
      </div>
      {detailed && whole && slots.length > 1 && (
        <SlotStrip station={station} day={whole} practice={practice} />
      )}
    </>
  );
};

/** Une sortie d'un planning partagé : à lire, sans rien pouvoir y changer. */
export const SharedPlanCard = ({
  plan,
  forecast,
  mine,
}: {
  plan: PlanChoice;
  forecast: Forecast;
  /** Déjà dans le planning de qui lit */
  mine: boolean;
}) => {
  const conditions = planConditions(plan, forecast);
  const { day } = conditions;
  return (
    <article className="card space-y-3 bg-base-100 p-4 shadow-card">
      <PlanHead plan={plan} conditions={conditions} />
      {day ? (
        <>
          <PlanDetail plan={plan} conditions={conditions} forecast={forecast} />
          <WarningLine
            warnings={besideNote(day.practices[plan.practice]?.warnings ?? [])}
          />
        </>
      ) : (
        <p className="text-sm">Pas de prévision pour cette sortie.</p>
      )}
      {mine && (
        <p className="flex items-center gap-1.5 text-sm text-base-content/70">
          <CheckIcon />
          Déjà dans votre planning
        </p>
      )}
    </article>
  );
};

/** Une sortie à venir : ses conditions, leur évolution, et s'il y a mieux. */
export const PlanCard = ({
  plan,
  forecast,
  now,
  onEdit,
}: {
  plan: Plan;
  forecast: Forecast;
  now: Date;
  onEdit: (trigger: HTMLElement) => void;
}) => {
  const { origin } = usePrefs();
  const { openPlan } = useDialogs();
  const plans = usePlans();
  const station = STATIONS_BY_ID[plan.stationId];
  if (!station) return null;
  const { practice, slots, date } = plan;
  const review = reviewPlan(plan, forecast, origin, now);
  const { day, alternatives } = review;
  const result = day?.practices[practice];
  const partly = slots.some((slot) => !openSlots(date, now).includes(slot));
  const switchTo = (
    { entry, slots: next }: Alternative,
    trigger: HTMLElement,
  ): void => {
    const choice = {
      date,
      slots: next,
      practice: entry.practice,
      stationId: entry.station.id,
    };
    // Le nouveau créneau est déjà pris : la feuille demande quoi faire.
    const taken = conflictsWith(plans, { ...choice, id: plan.id });
    if (taken.some((item) => !conflictsWith(plans, plan).includes(item))) {
      openPlan({ ...choice, plan }, trigger);
      return;
    }
    const baseline = baselineOf(forecast, choice);
    savePlan({
      ...choice,
      id: plan.id,
      savedAt: new Date().toISOString(),
      ...(baseline ? { baseline } : {}),
    });
  };
  return (
    <article className="card space-y-3 bg-base-100 p-4 shadow-card">
      <PlanHead plan={plan} conditions={review} />
      {day ? (
        <>
          <PlanDetail plan={plan} conditions={review} forecast={forecast} />
          <EvolutionBlock plan={plan} review={review} now={now} />
          {/* Les nouveaux sont déjà dits juste au-dessus. */}
          <WarningLine
            warnings={besideNote(result?.warnings ?? []).filter(
              (text) => !review.evolution?.newWarnings.includes(text),
            )}
          />
          {alternatives.length > 0 ? (
            <div className="space-y-1.5">
              <h4 className="text-sm font-semibold">
                Il y a mieux{partly && ' pour la suite'}
              </h4>
              <ul className="space-y-1.5">
                {alternatives.map((item) => (
                  <li
                    key={item.kind}
                    className="tile flex items-center gap-3 py-1.5 pr-1.5 pl-3 text-sm"
                  >
                    <ScoreBadge
                      score={item.entry.result.score}
                      uncertain={isUncertain(item.entry.result)}
                      size="sm"
                    />
                    <p className="min-w-0 flex-1 leading-snug">
                      <span className="font-medium">
                        {alternativeText(item)}
                      </span>
                      {item.entry.station.id !== station.id && (
                        <span className="block text-xs text-base-content/70">
                          {driveText(item.entry.driveMin, item.entry.via)}
                        </span>
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={(event) => switchTo(item, event.currentTarget)}
                      aria-label={`Choisir plutôt : ${alternativeText(item)}`}
                      className="btn btn-outline shrink-0"
                    >
                      Choisir
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            result && (
              <p className="text-sm">
                {result.score >= WORTH_IT_SCORE
                  ? 'Votre choix tient : rien de nettement mieux ce jour-là, route comprise.'
                  : 'Sortie peu conseillée, mais rien de nettement mieux ce jour-là.'}
              </p>
            )
          )}
        </>
      ) : (
        <p className="text-sm">Pas de prévision pour cette sortie.</p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={(event) => onEdit(event.currentTarget)}
          aria-label={`Modifier : ${station.name}, ${formatDay(date)}`}
          className="btn"
        >
          Modifier
        </button>
        <button
          type="button"
          onClick={() => removePlan(plan.id)}
          aria-label={`Supprimer : ${station.name}, ${formatDay(date)}`}
          className="btn btn-ghost"
        >
          Supprimer
        </button>
      </div>
    </article>
  );
};

/** Une sortie passée : ce qui était annoncé, et le lien vers ce qui a eu lieu. */
export const PastPlanRow = ({ plan }: { plan: Plan }) => {
  const station = STATIONS_BY_ID[plan.stationId];
  if (!station) return null;
  const announced = plan.baseline?.slots ?? plan.baseline?.day;
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <ScoreBadge score={announced?.score} />
      <div className="min-w-0 flex-1 text-sm">
        <Link
          to="/station/$id"
          params={{ id: station.id }}
          search={{ v: 'evolution' }}
          className="link link-hover font-medium"
        >
          {station.name}
        </Link>
        <p className="text-base-content/70">
          {formatDay(plan.date)}, {slotsLabel(plan.slots)} ·{' '}
          {PRACTICE_SHORT[plan.practice]}
        </p>
      </div>
      <button
        type="button"
        onClick={() => removePlan(plan.id)}
        aria-label={`Supprimer : ${station.name}, ${formatDay(plan.date)}`}
        className="btn btn-ghost btn-sm"
      >
        Supprimer
      </button>
    </li>
  );
};
