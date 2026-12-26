import {
  SLOTS,
  planDay,
  rankStations,
  type DayForecast,
  type Forecast,
  type Practice,
} from '@ou-skier/shared';
import { useId, useState } from 'react';
import { formatDay, formatDrive } from '../format';
import { SLOT_SHORT, formatWindow } from '../moment';
import {
  baselineOf,
  forecastAtSlots,
  openSlots,
  slotHours,
  type Plan,
} from '../plans';
import { newPlanId, savePlan } from '../plansStore';
import { usePrefs } from '../prefs';
import { bandFor } from '../why';
import { Modal } from './Modal';
import { SinglePracticeSwitch } from './RadioTabs';
import { ConfidenceTag, Conditions, ScoreBadge } from './ui';

/** Ce que la feuille prépare : une nouvelle sortie, ou une à modifier. */
export interface PlanDraft {
  date: string;
  plan?: Plan;
  trigger: HTMLElement;
  /** Change à chaque ouverture : la feuille repart de zéro */
  opening: number;
}

const Fields = ({
  draft: { date, plan },
  forecast,
  now,
  onDone,
}: {
  draft: PlanDraft;
  forecast: Forecast;
  now: Date;
  onDone: () => void;
}) => {
  const { origin, practice: preferred, favorites } = usePrefs();
  const open = openSlots(date, now);
  const [slots, setSlots] = useState(plan?.slots ?? open);
  const shown = forecastAtSlots(forecast, date, slots) ?? forecast;
  const [practice, setPractice] = useState<Practice>(
    () =>
      plan?.practice ??
      (preferred === 'all'
        ? (planDay(shown, date, origin).best?.practice ?? 'piste')
        : preferred),
  );
  // Sans choix, la station conseillée : elle suit les créneaux et la discipline.
  const [chosen, setChosen] = useState(plan?.stationId);
  const stationField = useId();

  const ranked = rankStations(shown, date, practice, origin);
  const entry =
    ranked.find(({ station }) => station.id === chosen) ?? ranked[0];
  const mine = ranked.filter(({ station }) => favorites.includes(station.id));
  const toggle = (slot: number): void =>
    setSlots(
      slots.includes(slot)
        ? slots.filter((item) => item !== slot)
        : [...slots, slot].sort(),
    );
  const save = (): void => {
    if (!entry || slots.length === 0) return;
    const choice = { date, slots, practice, stationId: entry.station.id };
    // Rien de changé : le repère de départ reste, et avec lui l'évolution.
    const same =
      plan?.practice === practice &&
      plan.stationId === choice.stationId &&
      plan.slots.join() === slots.join();
    if (!same) {
      const baseline = baselineOf(forecast, choice);
      savePlan({
        ...choice,
        id: plan?.id ?? newPlanId(),
        savedAt: new Date().toISOString(),
        ...(baseline ? { baseline } : {}),
      });
    }
    onDone();
  };
  const option = ({ station, result, driveMin }: (typeof ranked)[number]) => (
    <option key={station.id} value={station.id}>
      {station.name} · {result.score} · {formatDrive(driveMin)}
    </option>
  );
  const day: DayForecast | undefined = entry?.day;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Quand ?</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {SLOT_SHORT.map((label, slot) => (
            <label
              key={label}
              className="tile flex min-h-14 cursor-pointer items-center gap-2 px-2.5 py-1.5 has-checked:bg-primary/12 has-disabled:cursor-not-allowed has-disabled:opacity-50"
            >
              <input
                type="checkbox"
                className="checkbox checkbox-primary checkbox-sm"
                checked={slots.includes(slot)}
                // Un créneau terminé peut encore être retiré, pas ajouté.
                disabled={!open.includes(slot) && !slots.includes(slot)}
                onChange={() => toggle(slot)}
              />
              <span className="min-w-0 leading-tight">
                <span className="block text-sm font-semibold font-stretch-88%">
                  {label}
                </span>
                <span className="block text-xs text-base-content/70">
                  {SLOTS[slot] && formatWindow(SLOTS[slot])}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <SinglePracticeSwitch value={practice} onChange={setPractice} />
      <div>
        <label
          htmlFor={stationField}
          className="mb-1.5 block text-sm font-medium"
        >
          Où ?
        </label>
        {/* Texte de 16 px : en dessous, iOS agrandit la page au choix. */}
        <select
          id={stationField}
          value={entry?.station.id ?? ''}
          onChange={(event) => setChosen(event.target.value)}
          className="select w-full text-base"
        >
          {mine.length > 0 && (
            <optgroup label="Mes stations">{mine.map(option)}</optgroup>
          )}
          <optgroup label="Du meilleur compromis au moins bon">
            {ranked.filter((item) => !mine.includes(item)).map(option)}
          </optgroup>
        </select>
      </div>
      {slots.length === 0 ? (
        <p className="tile p-3 text-sm">Choisissez au moins un créneau.</p>
      ) : entry && day ? (
        <div className="tile flex items-center gap-3 p-3">
          <ScoreBadge score={entry.result.score} size="lg" />
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium">
              {entry === ranked[0]
                ? 'La station conseillée pour ce moment'
                : `La station conseillée serait ${ranked[0]?.station.name} (${ranked[0]?.result.score})`}
            </p>
            <Conditions
              band={bandFor(day, practice)}
              window={shown === forecast ? undefined : [0, slotHours(slots)]}
            />
            <ConfidenceTag confidence={day.confidence} />
          </div>
        </div>
      ) : (
        <p className="tile p-3 text-sm">
          Pas encore de prévision pour cette discipline ce jour-là.
        </p>
      )}
      <button
        type="submit"
        className="btn btn-primary w-full"
        disabled={!entry || slots.length === 0}
      >
        {plan ? 'Enregistrer' : 'Ajouter au planning'}
      </button>
    </form>
  );
};

/** Feuille « Planifier une sortie », pour un jour donné. */
export const PlanForm = ({
  draft,
  open,
  forecast,
  now,
  onClose,
}: {
  /** Gardé pendant la fermeture, pour que la feuille ne se vide pas */
  draft: PlanDraft | undefined;
  open: boolean;
  forecast: Forecast;
  now: Date;
  onClose: () => void;
}) => (
  <Modal
    open={open}
    trigger={draft?.trigger}
    title={draft ? formatDay(draft.date) : 'Planifier'}
    onClose={onClose}
  >
    {draft && (
      <Fields
        key={draft.opening}
        draft={draft}
        forecast={forecast}
        now={now}
        onDone={onClose}
      />
    )}
  </Modal>
);
