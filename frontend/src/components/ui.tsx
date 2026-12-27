import {
  AVALANCHE_LABEL,
  CONFIDENCE_LABEL,
  skyOf,
  type BandDay,
  type Confidence,
  type DayForecast,
  type HourWindow,
  type Practice,
} from '@ou-skier/shared';
import { formatTemp } from '../format';
import { formatWindow, hoursOf, withDayRisk } from '../moment';
import { scoreBand, scoreFill, scoreName } from '../scoreColor';
import { groupBySeverity, isSevere, isUncertain } from '../warnings';
import { whyOf, type WhyDetails } from '../why';
import { useDialogs } from './dialogs';
import {
  AvalancheIcon,
  SkyIcon,
  SnowDepthIcon,
  SnowflakeIcon,
  ThermometerIcon,
  WarningIcon,
} from './icons';

/**
 * Lien qui couvre toute sa carte (le parent est en position relative). Les
 * notes restent ses voisines, posées au-dessus : un bouton n'a pas le droit
 * d'être dans un lien.
 */
export const COVER_LINK =
  'after:absolute after:inset-0 after:rounded-box focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary';

/** Tailles d'une note. Jamais moins de 24 px de côté : elle se touche du doigt. */
const NOTE_SIZE = {
  sm: 'note-sm',
  md: 'note-md',
  lg: 'note-lg',
  xl: 'note-xl',
};

/** Triangle posé sur le coin d'une note, à l'échelle de sa pastille. */
const UncertainMark = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="note-mark">
    <path d="M8 1.6 1.2 14h13.6z" className="note-mark-body" />
    <path d="M8 6.2v3.6M8 12v.05" className="note-mark-sign" />
  </svg>
);

/**
 * Pastille d'une note. Avec `why`, un bouton qui ouvre l'explication. Un
 * triangle la dit incertaine : les modèles météo sont en désaccord.
 */
export const ScoreBadge = ({
  score,
  size = 'md',
  why,
  uncertain = isUncertain(why?.result),
}: {
  score: number | undefined;
  size?: keyof typeof NOTE_SIZE;
  /** Explication de la note (voir `whyOf`) */
  why?: WhyDetails;
  /** Modèles en désaccord ; à donner quand il n'y a pas de `why` */
  uncertain?: boolean;
}) => {
  const { openWhy, showTip, hideTip } = useDialogs();
  const className = `note ${NOTE_SIZE[size]}`;
  if (score === undefined) {
    return (
      <span data-palier="none" className={className}>
        <span aria-hidden>–</span>
        <span className="sr-only">Pas de note</span>
      </span>
    );
  }
  const { id: palier } = scoreBand(score);
  const name = `${scoreName(score)}${uncertain ? ', modèles météo en désaccord' : ''}`;
  if (!why) {
    return (
      <span data-palier={palier} className={className} style={scoreFill(score)}>
        <span aria-hidden>{score}</span>
        <span className="sr-only">{name}</span>
        {uncertain && <UncertainMark />}
      </span>
    );
  }
  return (
    <button
      type="button"
      data-palier={palier}
      aria-haspopup="dialog"
      aria-label={`${name} — pourquoi ?`}
      onClick={(event) => openWhy(why, event.currentTarget)}
      // À la souris seulement : au doigt, l'appui ouvre la feuille.
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') showTip(why, event.currentTarget);
      }}
      onPointerLeave={hideTip}
      className={`${className} z-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
      style={scoreFill(score)}
    >
      {score}
      {uncertain && <UncertainMark />}
    </button>
  );
};

/** Couleurs officielles de l'échelle européenne du risque d'avalanche. */
export const AVALANCHE_COLOR: Record<
  number,
  { background: string; color: string }
> = {
  1: { background: '#ccff66', color: '#1f2937' },
  2: { background: '#ffff00', color: '#1f2937' },
  3: { background: '#ff9900', color: '#1f2937' },
  // Noir pur : le blanc, comme un gris foncé, se lit mal sur ce rouge.
  4: { background: '#ff0000', color: '#000000' },
  5: { background: '#7a0000', color: '#ffffff' },
};

/** Risque d'avalanche, tel qu'il se lit à voix haute. */
export const avalancheName = (risk: number): string =>
  `Risque d’avalanche ${risk} sur 5${AVALANCHE_LABEL[risk] ? `, ${AVALANCHE_LABEL[risk]}` : ''}`;

/** Risque d'avalanche sur 5, à la couleur de son niveau. */
export const AvalancheTag = ({ risk }: { risk: number }) => (
  <span
    className="flex items-center gap-0.5 rounded px-1 font-semibold"
    style={AVALANCHE_COLOR[risk]}
  >
    <AvalancheIcon />
    <span aria-hidden>{risk}/5</span>
    <span className="sr-only">{avalancheName(risk)}</span>
  </span>
);

/**
 * Risque d'avalanche et son mot : « 3/5 avalanche : marqué ». Avec l'altitude
 * dont il vient, « 2/5 avalanche à 1850 m : limité » : le bulletin du massif
 * peut annoncer plus haut, au-dessus de son altitude charnière.
 */
export const AvalancheLabel = ({
  risk,
  altM,
}: {
  risk: number;
  altM?: number;
}) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
    <AvalancheTag risk={risk} />
    {/* Le mot est déjà dans le nom du badge, pour les lecteurs d'écran. */}
    <span aria-hidden>
      avalanche
      {altM !== undefined && ` à ${altM}\u00a0m`} :{' '}
      {AVALANCHE_LABEL[risk] ?? 'risque signalé'}
    </span>
    {altM !== undefined && <span className="sr-only">, à {altM} m</span>}
  </span>
);

/**
 * Avertissements du moteur, dans son ordre et ses mots. Un risque d'avalanche
 * de 4 ou 5 ressort en rouge et en gras.
 */
export const Warnings = ({
  warnings,
  scope,
}: {
  warnings: string[];
  /** À qui s'adresse l'avertissement, s'il ne vaut pas pour tout le monde */
  scope?: (warning: string) => string | undefined;
}) =>
  warnings.length > 0 && (
    <div className="space-y-1.5">
      {groupBySeverity(warnings).map(({ severe, items }) => (
        <ul
          key={items[0]}
          className={`alert alert-soft block space-y-0.5 px-3 py-2 text-sm ${
            severe
              ? 'alert-error border-error font-semibold'
              : 'alert-warning border-warning text-base-content'
          }`}
        >
          {items.map((warning) => (
            <li key={warning}>
              {scope?.(warning) && (
                <span className="font-semibold">{scope(warning)} · </span>
              )}
              {/* Pas de ligne qui commence par « : » ou « % ». */}
              {warning.replace(/ (?=[:%])/g, '\u00a0')}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );

/**
 * Avertissements d'une ligne de liste, en petit, sans rien déplier : chacun sa
 * ligne, un risque d'avalanche de 4 ou 5 en rouge et en gras.
 */
export const WarningLine = ({ warnings }: { warnings: string[] }) =>
  warnings.length > 0 && (
    <ul className="mt-1 space-y-0.5 text-xs text-base-content">
      {warnings.map((warning) => {
        const severe = isSevere(warning);
        return (
          <li
            key={warning}
            className={`flex items-baseline gap-1.5 ${severe ? 'font-semibold text-error' : ''}`}
          >
            {/* Un triangle : se lit sans la couleur. */}
            <span
              aria-hidden
              className={`shrink-0 self-start pt-px ${severe ? '' : 'text-caution'}`}
            >
              <WarningIcon />
            </span>
            <span className="sr-only">Attention : </span>
            {/* Pas de ligne qui commence par « : » ou « % ». */}
            {warning.replace(/ (?=[:%])/g, '\u00a0')}
          </li>
        );
      })}
    </ul>
  );

/** Ciel, température, hauteur de neige et fraîche, d'un coup d'œil. */
export const Conditions = ({
  band,
  window,
  showSky = true,
  aligned = false,
}: {
  band: BandDay | undefined;
  /** Créneau résumé par cette tranche ; la journée entière sinon */
  window?: HourWindow;
  showSky?: boolean;
  /**
   * Une colonne par mesure, à la même place d'une ligne à l'autre d'une liste ;
   * une valeur absente laisse sa case vide. Demande environ 350 px.
   */
  aligned?: boolean;
}) => {
  if (!band) return null;
  return (
    // Hors grille, les numéros de colonne posés plus bas sont sans effet.
    <div
      className={`items-center gap-x-3 text-xs tabular-nums ${
        aligned
          ? 'grid grid-cols-[22px_2.75rem_4rem_3.5rem_3rem_auto] justify-start'
          : 'flex flex-wrap gap-y-1'
      }`}
    >
      {showSky && <SkyIcon kind={skyOf(band, hoursOf(window))} size={22} />}
      <span className="col-start-2 flex items-center gap-0.5">
        <ThermometerIcon />
        <span className="sr-only">Température en journée : </span>
        {formatTemp(band.tMeanDayC)}
      </span>
      {band.depthCm !== null && (
        <span className="col-start-3 flex items-center gap-1">
          <SnowDepthIcon />
          <span className="sr-only">Neige au sol : </span>
          {band.depthCm} cm
        </span>
      )}
      <span
        className={`col-start-4 flex items-center gap-0.5 ${
          band.powderCm >= 5
            ? 'font-semibold text-secondary'
            : 'text-base-content/70'
        }`}
      >
        <SnowflakeIcon />
        <span className="sr-only">Neige fraîche encore skiable : </span>
        {Math.round(band.powderCm)} cm
      </span>
      {band.avalancheRisk !== undefined && (
        <span className="col-start-5">
          <AvalancheTag risk={band.avalancheRisk} />
        </span>
      )}
      <span className="col-start-6 text-base-content/70">
        <span className="sr-only">Altitude : </span>
        {band.altM} m
      </span>
    </div>
  );
};

/** Notes d'une pratique sur les trois créneaux de la journée. */
export const SlotStrip = ({
  station,
  day,
  practice,
}: {
  station: { id: string; name: string };
  day: DayForecast;
  practice: Practice;
}) => {
  if (!day.slots || day.slots.length === 0) return null;
  return (
    // Sous 320 px de large (téléphone de 360 px), la note passe sous l'heure :
    // côte à côte, elle sortirait de sa case.
    <div className="@container mt-2">
      <div className="grid grid-cols-3 gap-1.5">
        {day.slots.map((slot, index) => (
          <div
            key={slot.window[0]}
            className="tile flex items-center justify-between gap-1 px-2 py-1 @max-xs:flex-col"
          >
            <span className="text-xs">{formatWindow(slot.window)}</span>
            <ScoreBadge
              score={slot.practices[practice]?.score}
              size="sm"
              why={whyOf(
                station,
                practice,
                {
                  ...day,
                  practices: slot.practices,
                  bands: withDayRisk(slot.bands, day),
                },
                { slot: index, window: slot.window },
              )}
            />
          </div>
        ))}
      </div>
    </div>
  );
};

const CONFIDENCE_BARS: Record<Confidence, number> = {
  high: 4,
  medium: 3,
  low: 2,
  trend: 1,
};

/**
 * Quatre barres, comme la réception d'un téléphone : le niveau se lit sans la
 * couleur.
 */
const Signal = ({ level }: { level: number }) => (
  <svg
    viewBox="0 0 16 12"
    width="16"
    height="12"
    fill="currentColor"
    aria-hidden
    // En contraste élevé, un SVG garde sa couleur : on lui rend celle du texte.
    className="shrink-0 text-primary forced-colors:text-[CanvasText]"
  >
    {[4, 6.5, 9, 12].map((height, index) => (
      <rect
        key={height}
        x={index * 4.2}
        y={12 - height}
        width="3"
        height={height}
        rx="1"
        opacity={index < level ? 1 : 0.28}
      />
    ))}
  </svg>
);

export const ConfidenceTag = ({ confidence }: { confidence: Confidence }) => (
  <span className="tag">
    <Signal level={CONFIDENCE_BARS[confidence]} />
    {CONFIDENCE_LABEL[confidence]}
  </span>
);
