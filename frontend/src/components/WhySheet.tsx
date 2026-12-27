import { AVALANCHE_LABEL, PRACTICE_LABEL } from '@ou-skier/shared';
import { Link, useLocation } from '@tanstack/react-router';
import { lineSafe } from '../format';
import { useNow, useReplayed } from '../hooks';
import { plannableSlots, type PlanStart } from '../plans';
import { scoreBand } from '../scoreColor';
import { besideNote, isUncertain } from '../warnings';
import { LOWERS_SCORE, type WhyDetails } from '../why';
import { Disagreements } from './Disagreements';
import { AvalancheTag, ConfidenceTag, ScoreBadge, Warnings } from './ui';

const SubScore = ({
  name,
  word,
  value,
}: {
  name: string;
  word: string;
  value: number;
}) => (
  <div>
    <p className="flex items-baseline justify-between gap-3">
      <span>
        <span className="font-semibold">{name}</span> · {word}
      </span>
      <span className="shrink-0 tabular-nums">{value}/100</span>
    </p>
    <progress
      className="gauge"
      value={value}
      max={100}
      aria-label={`${name} : ${value} sur 100`}
    />
  </div>
);

/** Contenu de la feuille « Pourquoi cette note ? ». */
export const WhyContent = ({
  details,
  onLeave,
  onPlan,
}: {
  details: WhyDetails;
  /** Ferme la feuille quand on part vers la station */
  onLeave: () => void;
  /** Passe à la feuille du planning, remplie avec cette note */
  onPlan: (start: PlanStart) => void;
}) => {
  const { station, practice, result, avalancheRisk } = details;
  const pathname = useLocation({ select: (location) => location.pathname });
  const now = useNow();
  const replayed = useReplayed();
  const { d: date, c: slot } = details.search;
  // Une note vue sur le planning est déjà celle d'une sortie prévue ; rien ne
  // se prévoit depuis une version passée du site.
  const slots =
    date === undefined || pathname === '/planning' || replayed
      ? undefined
      : plannableSlots({ date, slot }, now);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <ScoreBadge
          score={result.score}
          uncertain={isUncertain(result)}
          size="lg"
        />
        <div className="min-w-0">
          <p className="text-lg font-bold leading-snug">{station.name}</p>
          <p className="text-sm text-base-content/70">
            {PRACTICE_LABEL[practice]} · {details.moment}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {/* Le mot est déjà dans le nom de la note, pour les lecteurs d'écran. */}
        <span className="font-semibold" aria-hidden>
          {scoreBand(result.score).label}
        </span>
        <ConfidenceTag confidence={details.confidence} />
        {avalancheRisk !== undefined && (
          <span className="flex items-center gap-1.5 text-sm">
            <AvalancheTag risk={avalancheRisk} />
            <span aria-hidden>
              avalanche : {AVALANCHE_LABEL[avalancheRisk] ?? 'risque signalé'}
            </span>
          </span>
        )}
      </div>
      <div className="space-y-3">
        <SubScore name="Neige" word={details.snow} value={result.snowScore} />
        <SubScore
          name="Météo"
          word={details.weather}
          value={result.weatherScore}
        />
        <p className="text-xs text-base-content/70">
          La note combine la neige et la météo. {LOWERS_SCORE[practice]}
        </p>
      </div>
      {isUncertain(result) && (
        <Disagreements items={details.disagreements ?? []} />
      )}
      {result.reasons.length > 0 && (
        <ul className="list-disc space-y-1 pl-5">
          {result.reasons.map((reason) => (
            <li key={reason}>{lineSafe(reason)}</li>
          ))}
        </ul>
      )}
      <Warnings warnings={besideNote(result.warnings)} />
      <div className="flex flex-wrap gap-2 empty:hidden">
        {pathname !== `/station/${station.id}` && (
          <Link
            to="/station/$id"
            params={{ id: station.id }}
            search={details.search}
            onClick={onLeave}
            className="btn btn-primary flex-auto"
          >
            Voir la station
          </Link>
        )}
        {date !== undefined && slots && (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() =>
              onPlan({ date, slots, practice, stationId: station.id })
            }
            className="btn btn-outline flex-auto"
          >
            Ajouter au planning
          </button>
        )}
      </div>
    </div>
  );
};
