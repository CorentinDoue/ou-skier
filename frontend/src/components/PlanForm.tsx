import {
  PRACTICE_SHORT,
  SLOTS,
  STATIONS_BY_ID,
  parisDate,
  planDay,
  rankStations,
  type DayForecast,
  type Forecast,
  type Practice,
} from '@ou-skier/shared';
import { useId, useState } from 'react';
import { useForecast } from '../data';
import { driveText, formatDay } from '../format';
import { useNow } from '../hooks';
import { SLOT_SHORT, formatWindow } from '../moment';
import {
  baselineOf,
  conflictsWith,
  forecastAtSlots,
  openSlots,
  slotHours,
  planDates,
  slotsLabel,
  type PlanStart,
} from '../plans';
import { newPlanId, savePlan, usePlans } from '../plansStore';
import { usePrefs } from '../prefs';
import { bandFor } from '../why';
import { SinglePracticeSwitch } from './RadioTabs';
import { ConfidenceTag, Conditions, ScoreBadge } from './ui';
import { isUncertain } from '../warnings';

const Fields = ({
  start,
  forecast,
  now,
  onDone,
}: {
  start: PlanStart;
  forecast: Forecast;
  now: Date;
  onDone: (confirmation?: string) => void;
}) => {
  const { origin, practice: preferred, favorites } = usePrefs();
  const { plan } = start;
  // Fixé à l'ouverture : une fois ajoutée, la sortie n'est pas en conflit avec
  // elle-même pendant que la feuille se ferme.
  const [id] = useState(() => plan?.id ?? newPlanId());
  const [date, setDate] = useState(start.date);
  const open = openSlots(date, now);
  const [slots, setSlots] = useState(start.slots ?? plan?.slots ?? open);
  const shown = forecastAtSlots(forecast, date, slots) ?? forecast;
  const [practice, setPractice] = useState<Practice>(
    () =>
      start.practice ??
      plan?.practice ??
      (preferred === 'all'
        ? (planDay(shown, date, origin).best?.practice ?? 'piste')
        : preferred),
  );
  // Sans choix, la station conseillée : elle suit les créneaux et la discipline.
  const [chosen, setChosen] = useState(start.stationId ?? plan?.stationId);
  const stationField = useId();
  const dayField = useId();

  const ranked = rankStations(shown, date, practice, origin);
  const entry =
    ranked.find(({ station }) => station.id === chosen) ?? ranked[0];
  const mine = ranked.filter(({ station }) => favorites.includes(station.id));
  // Demandée depuis sa fiche, mais sans note ici : le dire plutôt que d'en
  // choisir une autre en silence.
  const missing =
    chosen !== undefined && entry && entry.station.id !== chosen
      ? STATIONS_BY_ID[chosen]?.name
      : undefined;
  const changeDay = (next: string): void => {
    setDate(next);
    const available = openSlots(next, now);
    const kept = slots.filter((slot) => available.includes(slot));
    setSlots(kept.length > 0 ? kept : available);
  };
  const toggle = (slot: number): void =>
    setSlots(
      slots.includes(slot)
        ? slots.filter((item) => item !== slot)
        : [...slots, slot].sort(),
    );
  const conflicts = conflictsWith(usePlans(), { id, date, slots });
  const save = (replacing = false): void => {
    if (!entry || slots.length === 0) return;
    const choice = { date, slots, practice, stationId: entry.station.id };
    // Rien de changé : le repère de départ reste, et avec lui l'évolution.
    const same =
      plan?.date === date &&
      plan.practice === practice &&
      plan.stationId === choice.stationId &&
      plan.slots.join() === slots.join();
    if (!same || replacing) {
      const baseline = baselineOf(forecast, choice);
      savePlan(
        {
          ...choice,
          id,
          savedAt: same ? plan.savedAt : new Date().toISOString(),
          ...(same && plan.baseline
            ? { baseline: plan.baseline }
            : baseline
              ? { baseline }
              : {}),
        },
        replacing,
      );
    }
    onDone(
      plan
        ? undefined
        : `Ajouté au planning : ${entry.station.name}, ${formatDay(date).toLowerCase()}, ${slotsLabel(slots)}`,
    );
  };
  const option = ({ station }: (typeof ranked)[number]) => (
    <option key={station.id} value={station.id}>
      {station.name}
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
      <div>
        <label htmlFor={dayField} className="mb-1.5 block text-sm font-medium">
          Quand ?
        </label>
        <select
          id={dayField}
          value={date}
          onChange={(event) => changeDay(event.target.value)}
          className="select w-full text-base"
        >
          {planDates(parisDate(now))
            .filter((item) => item === date || openSlots(item, now).length > 0)
            .map((item) => (
              <option key={item} value={item}>
                {formatDay(item)}
              </option>
            ))}
        </select>
      </div>
      <fieldset className="@container">
        <legend className="sr-only">Créneaux</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {SLOT_SHORT.map((label, slot) => (
            <label
              key={label}
              className="tile flex min-h-14 cursor-pointer items-center gap-2 px-2.5 py-1.5 @max-xs:flex-col @max-xs:gap-1 has-checked:bg-primary/12 has-disabled:cursor-not-allowed has-disabled:opacity-50"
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
        {missing && (
          <p className="mt-1.5 text-sm" role="status">
            {missing} n’est pas proposée pour cette discipline à ce moment-là.
          </p>
        )}
      </div>
      {slots.length === 0 ? (
        <p className="tile p-3 text-sm">Choisissez au moins un créneau.</p>
      ) : entry && day ? (
        <div className="tile flex items-center gap-3 p-3">
          <ScoreBadge
            score={entry.result.score}
            uncertain={isUncertain(entry.result)}
            size="lg"
          />
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium">
              {entry === ranked[0]
                ? 'La station conseillée pour ce moment'
                : `La station conseillée serait ${ranked[0]?.station.name} (${ranked[0]?.result.score})`}
            </p>
            <p className="text-sm text-base-content/70">
              {driveText(entry.driveMin, entry.via)}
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
      {entry && conflicts.length > 0 ? (
        <div className="space-y-2">
          <div className="text-sm" role="status">
            <p className="font-semibold">Déjà prévu à ce moment</p>
            <ul>
              {conflicts.map((item) => {
                const left = item.slots.filter((slot) => !slots.includes(slot));
                return (
                  <li key={item.id}>
                    {STATIONS_BY_ID[item.stationId]?.name},{' '}
                    {PRACTICE_SHORT[item.practice]}, {slotsLabel(item.slots)}
                    {left.length > 0 &&
                      `. Remplacer garde le reste : ${slotsLabel(left)}`}
                    .
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => save(true)}
              className="btn btn-primary flex-auto"
            >
              Remplacer
            </button>
            <button type="submit" className="btn btn-outline flex-auto">
              {conflicts.length > 1 ? 'Garder tout' : 'Garder les deux'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="submit"
          className="btn btn-primary w-full"
          disabled={!entry || slots.length === 0}
        >
          {plan ? 'Enregistrer' : 'Ajouter au planning'}
        </button>
      )}
    </form>
  );
};

/** Contenu de la feuille « Planifier une sortie ». */
export const PlanForm = ({
  start,
  onDone,
}: {
  start: PlanStart;
  /** Ferme la feuille ; avec un texte, ce qui vient d'être ajouté */
  onDone: (confirmation?: string) => void;
}) => {
  const forecast = useForecast().data;
  const now = useNow();
  if (!forecast) return null;
  return <Fields start={start} forecast={forecast} now={now} onDone={onDone} />;
};
