import { PRACTICE_SHORT } from '@ou-skier/shared';
import { scoreBand } from '../scoreColor';
import { isUncertain } from '../warnings';
import type { WhyDetails } from '../why';

/** Largeur de la bulle (px), pour la garder dans l'écran. */
const WIDTH = 256;
/** Écart entre la bulle et la note qu'elle résume (px). */
const GAP = 8;
/** Place qu'il faut au-dessus de la note pour y poser la bulle (px). */
const ROOM_ABOVE = 150;

/**
 * Résumé d'une note au survol de la souris : sa neige et sa météo, comme la
 * feuille « Pourquoi cette note ? » en plus court. Posée au-dessus de la page
 * (couche des bulles), elle n'est jamais coupée par une carte ou une liste.
 * Muette pour les lecteurs d'écran : le bouton dit déjà ce qu'il ouvre, et la
 * feuille dit tout.
 */
export const WhyTip = ({
  details: { result, practice, snow, weather },
  anchor,
  hint,
}: {
  details: WhyDetails;
  /** Place de la note dans la fenêtre */
  anchor: DOMRect;
  hint: string;
}) => {
  const center = anchor.left + anchor.width / 2;
  const left = Math.min(
    Math.max(GAP, center - WIDTH / 2),
    window.innerWidth - WIDTH - GAP,
  );
  const place =
    anchor.top >= ROOM_ABOVE
      ? { bottom: window.innerHeight - anchor.top + GAP }
      : { top: anchor.bottom + GAP };
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed z-tooltip space-y-0.5 rounded-box bg-neutral px-3 py-2 text-sm text-neutral-content shadow-float"
      style={{ left, width: WIDTH, ...place }}
    >
      <p className="font-semibold">
        {result.score} · {scoreBand(result.score).label}
        <span className="font-normal opacity-80">
          {' '}
          en {PRACTICE_SHORT[practice]}
        </span>
      </p>
      <p>
        Neige : {snow} ({result.snowScore}/100)
      </p>
      <p>
        Météo : {weather} ({result.weatherScore}/100)
      </p>
      {isUncertain(result) && <p>Modèles météo en désaccord</p>}
      <p className="text-xs opacity-80">{hint}</p>
    </div>
  );
};
