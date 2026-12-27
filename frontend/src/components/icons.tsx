import type { Practice } from '@ou-skier/shared';
import type { ReactNode } from 'react';
import { HOUR_SKY_LABEL, type HourSky } from '../hourSky';

/**
 * Pictogrammes du ciel : leurs couleurs viennent de la surface qui les porte,
 * le ciel de la page ou la neige (`--sun`, `--cloud`… dans index.css).
 */
const SUN = 'var(--sun)';
const CLOUD = 'var(--cloud)';
const CLOUD_EDGE = 'var(--cloud-edge)';
const FLAKE = 'var(--flake)';

const CLOUD_PATH =
  'M7 18h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 9.2 4.4 4.4 0 0 0 7 18z';

const Sun = ({ cx = 12, cy = 12, r = 4 }) => (
  <g stroke={SUN} strokeWidth="1.8" strokeLinecap="round">
    <circle cx={cx} cy={cy} r={r} fill={SUN} />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
      const rad = (angle * Math.PI) / 180;
      return (
        <line
          key={angle}
          x1={cx + Math.cos(rad) * (r + 2)}
          y1={cy + Math.sin(rad) * (r + 2)}
          x2={cx + Math.cos(rad) * (r + 3.8)}
          y2={cy + Math.sin(rad) * (r + 3.8)}
        />
      );
    })}
  </g>
);

/** Petit flocon à six branches. */
const Flake = ({ cx, cy, r = 2.3 }: { cx: number; cy: number; r?: number }) => (
  <g stroke={FLAKE} strokeWidth="1.5" strokeLinecap="round">
    {[0, 60, 120].map((angle) => {
      const rad = (angle * Math.PI) / 180;
      return (
        <line
          key={angle}
          x1={cx - Math.cos(rad) * r}
          y1={cy - Math.sin(rad) * r}
          x2={cx + Math.cos(rad) * r}
          y2={cy + Math.sin(rad) * r}
        />
      );
    })}
  </g>
);

const SKY_SHAPES: Record<HourSky, ReactNode> = {
  sun: <Sun />,
  partly: (
    <>
      <Sun cx={8.5} cy={8.5} r={3.2} />
      <path d={CLOUD_PATH} fill={CLOUD} stroke={CLOUD_EDGE} strokeWidth="1.4" />
    </>
  ),
  cloud: (
    <path
      d={CLOUD_PATH}
      transform="translate(0 -2)"
      fill={CLOUD}
      stroke={CLOUD_EDGE}
      strokeWidth="1.4"
    />
  ),
  snow: (
    <>
      <path
        d={CLOUD_PATH}
        transform="translate(2.4 -4.4) scale(0.8)"
        fill={CLOUD}
        stroke={CLOUD_EDGE}
        strokeWidth="1.6"
      />
      <Flake cx={7.5} cy={18.5} r={3.4} />
      <Flake cx={16.5} cy={18.5} r={3.4} />
    </>
  ),
  rain: (
    <>
      <path
        d={CLOUD_PATH}
        transform="translate(0 -5)"
        fill="var(--cloud-dark)"
        stroke={CLOUD_EDGE}
        strokeWidth="1.4"
      />
      {[8.5, 12.5, 16.5].map((x) => (
        <line
          key={x}
          x1={x}
          y1="16"
          x2={x - 1.5}
          y2="20.5"
          stroke="var(--rain)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ))}
    </>
  ),
  fog: (
    <g stroke={CLOUD_EDGE} strokeWidth="2" strokeLinecap="round">
      <line x1="4" y1="8" x2="20" y2="8" />
      <line x1="6" y1="12" x2="18" y2="12" />
      <line x1="4" y1="16" x2="20" y2="16" />
    </g>
  ),
  above: (
    <>
      <Sun cx={12} cy={8} r={3.4} />
      <path
        d="M2 19c2-2.5 4-2.5 6 0 2-2.5 4-2.5 6 0 2-2.5 4-2.5 6 0h2v3H2z"
        fill={CLOUD}
        stroke={CLOUD_EDGE}
        strokeWidth="1.2"
      />
    </>
  ),
  night: (
    <path
      d="M19.5 14.3A8 8 0 0 1 9.7 4.5a8 8 0 1 0 9.8 9.8z"
      stroke="var(--moon)"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  ),
};

/** Pictogramme du ciel dominant, ou de la nuit. */
export const SkyIcon = ({
  kind,
  size = 24,
}: {
  kind: HourSky;
  size?: number;
}) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    role="img"
    aria-label={HOUR_SKY_LABEL[kind]}
    className="shrink-0"
  >
    <title>{HOUR_SKY_LABEL[kind]}</title>
    {SKY_SHAPES[kind]}
  </svg>
);

const Glyph = ({ children }: { children: ReactNode }) => (
  <svg
    viewBox="0 0 16 16"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    className="shrink-0"
  >
    {children}
  </svg>
);

export const ThermometerIcon = () => (
  <Glyph>
    <path d="M6.5 9.2V3a1.5 1.5 0 0 1 3 0v6.2a3 3 0 1 1-3 0z" />
    <line x1="8" y1="6" x2="8" y2="11" />
  </Glyph>
);

/** Hauteur de neige au sol : un manteau sur une pente. */
export const SnowDepthIcon = () => (
  <Glyph>
    <path d="M1.5 13.5 6 6l2.5 3.5L10.5 7l4 6.5z" />
    <path d="M4.6 8.4 6 9.5l1.2-1.6" />
  </Glyph>
);

/** Neige fraîche : un flocon. */
export const SnowflakeIcon = () => (
  <Glyph>
    <line x1="8" y1="1.5" x2="8" y2="14.5" />
    <line x1="2.4" y1="4.75" x2="13.6" y2="11.25" />
    <line x1="2.4" y1="11.25" x2="13.6" y2="4.75" />
  </Glyph>
);

/** Risque d'avalanche : une pente et la coulée qui la dévale. */
export const AvalancheIcon = () => (
  <Glyph>
    <path d="M1.5 3.5 14.5 13.5h-13z" />
    <path d="M6.5 5.5c1.5.3 2.2 1.2 2.4 2.4M10 7.5c1.4.4 2 1.2 2.2 2.4" />
  </Glyph>
);

/** Logo : deux sommets, leur versant à l'ombre, le soleil. */
export const Mark = () => (
  <svg viewBox="0 0 36 28" width="36" height="28" aria-hidden>
    <circle cx="26.6" cy="6" r="3.8" fill="var(--color-sunlight)" />
    <path
      d="M1 26 14.4 6.6l6 8.6 3.2-3L35 26z"
      fill="var(--color-masthead-content)"
    />
    <path
      d="m14.4 6.6 6 8.6-1.4 5.6-2.2-3.6-2-1.4zM23.6 12.2 35 26l-7-3-2-4.8z"
      fill="var(--color-crest-shade)"
    />
  </svg>
);

/** Avertissement : un triangle et son point d'exclamation. */
export const WarningIcon = () => (
  <Glyph>
    <path d="M8 2 1.4 13.6h13.2z" />
    <path d="M8 6.6v3M8 11.6v.05" />
  </Glyph>
);

/** Pictogrammes de l'interface, au trait, dans une même boîte de 24. */
const UiGlyph = ({
  children,
  size = 20,
}: {
  children: ReactNode;
  size?: number;
}) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    className="shrink-0"
  >
    {children}
  </svg>
);

export const BackIcon = () => (
  <UiGlyph size={22}>
    <path d="M15 5 8 12l7 7" />
  </UiGlyph>
);

export const CloseIcon = () => (
  <UiGlyph>
    <path d="M6 6l12 12M18 6 6 18" />
  </UiGlyph>
);

/** Chevron d'un détail à déplier ; tourné d'un quart, celui d'un lien. */
export const ChevronIcon = ({
  size = 20,
  className = '',
}: {
  size?: number;
  className?: string;
}) => (
  <span className={`inline-flex ${className}`}>
    <UiGlyph size={size}>
      <path d="m6 9.5 6 6 6-6" />
    </UiGlyph>
  </span>
);

/** Lien vers un autre site. */
export const ExternalIcon = ({ size = 16 }: { size?: number }) => (
  <UiGlyph size={size}>
    <path d="M6.5 17.5 17.5 6.5M8.5 6.5h9v9" />
  </UiGlyph>
);

/** Logo de GitHub. */
export const GitHubIcon = () => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="currentColor"
    aria-hidden
    className="shrink-0"
  >
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
  </svg>
);

/** Partager, tel que l'iPhone le dessine : une flèche sort d'un carré. */
export const ShareIcon = () => (
  <UiGlyph>
    <path d="M12 15V3.5M8 7l4-4 4 4M8 10.5H5.5v10h13v-10H16" />
  </UiGlyph>
);

/** Recevoir : le pendant de `ShareIcon`, la flèche entre dans le carré. */
export const ReceiveIcon = () => (
  <UiGlyph>
    <path d="M12 3.5V15M8 11.5l4 4 4-4M8 10.5H5.5v10h13v-10H16" />
  </UiGlyph>
);

/** Menu d'un navigateur : trois points. */
export const MenuDotsIcon = () => (
  <UiGlyph>
    <path strokeWidth="3.5" d="M12 5h.01M12 12h.01M12 19h.01" />
  </UiGlyph>
);

/** Ajouter à l'écran d'accueil : un plus dans un carré. */
export const AddToHomeIcon = () => (
  <UiGlyph>
    <rect x="4" y="4" width="16" height="16" rx="3.5" />
    <path d="M12 8.5v7M8.5 12h7" />
  </UiGlyph>
);

export const CheckIcon = () => (
  <UiGlyph>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </UiGlyph>
);

export const SearchIcon = () => (
  <UiGlyph size={18}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </UiGlyph>
);

/** Âge d'une information : une horloge. */
export const ClockIcon = () => (
  <UiGlyph size={18}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </UiGlyph>
);

/** Prévisions passées : une horloge que l'on remonte. */
export const HistoryIcon = () => (
  <UiGlyph>
    <path d="M4 4.5v4.5h4.5M4.4 9a8.3 8.3 0 1 1-.6 4.5M12 7.5V12l3 2" />
  </UiGlyph>
);

/** Mode d'emploi : un point d'interrogation cerclé. */
export const HelpIcon = () => (
  <UiGlyph>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1.8-1.1 1.6M12 16.4v.05" />
  </UiGlyph>
);

/** Point de départ : une épingle. */
export const PinIcon = () => (
  <UiGlyph size={16}>
    <path d="M12 21.5s7-6.2 7-11.5a7 7 0 1 0-14 0c0 5.3 7 11.5 7 11.5z" />
    <circle cx="12" cy="10" r="2.5" />
  </UiGlyph>
);

/** Carte dépliée. */
export const MapIcon = ({ size }: { size?: number }) => (
  <UiGlyph size={size}>
    <path d="M9 4.5 3.5 7v12.5L9 17l6 2.5 5.5-2.5V4.5L15 7 9 4.5zM9 4.5V17M15 7v12.5" />
  </UiGlyph>
);

/** Planning : une page de calendrier, un jour coché. */
export const PlanningIcon = ({ size }: { size?: number }) => (
  <UiGlyph size={size}>
    <path d="M4 6.5h16v13.5H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4M9 15.2l2.2 2.2 4-4" />
  </UiGlyph>
);

export const ListIcon = ({ size }: { size?: number }) => (
  <UiGlyph size={size}>
    <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
  </UiGlyph>
);

export const WindIcon = () => (
  <Glyph>
    <path d="M1.5 6h8a2 2 0 1 0-2-2" />
    <path d="M1.5 9.5h11a2 2 0 1 1-2 2" />
  </Glyph>
);

/**
 * Pictogrammes des disciplines, dans un même style : silhouette au trait,
 * tête pleine. Le fondeur en pas alternatif, le skieur alpin en recherche de
 * vitesse, et pour la poudreuse la trace en S laissée dans la pente.
 */
const PRACTICE_SHAPES: Record<Practice | 'all', ReactNode> = {
  all: <path d="M2 20 9 7.5l4 6 3-3.8 6 10.3z" />,
  nordic: (
    <>
      <circle cx="16" cy="4" r="1.9" fill="currentColor" stroke="none" />
      <path d="M15 7.2 11.5 13" />
      <path d="M14.6 8.2 19 10.2 20.5 20" />
      <path d="M11.5 13 15.2 16 15 20.8" />
      <path d="M11.5 13 8.8 17 5.5 19.8" />
      <path d="M11 21.2H22" />
      <path d="M2 19.6 9.5 21" />
    </>
  ),
  piste: (
    <>
      <circle cx="14.2" cy="4.4" r="1.9" fill="currentColor" stroke="none" />
      <path d="M12.8 7.4 8 10.6 13 13 10.6 17" />
      <path d="M12.2 8.4 16.6 10.6 18.6 18" />
      <path d="M4.5 14.7 19.6 20.5Q21.4 21 22 19.4" />
    </>
  ),
  powder: (
    <>
      <path d="M14.5 2C6.5 4 5.5 8 11.5 11S16.5 17 9 19.4" />
      <path d="M18.5 3C11.5 4.8 10.5 7.6 15.5 10.2S20.5 17.6 12.2 20.4" />
      <circle cx="8.6" cy="21" r="1.9" fill="currentColor" stroke="none" />
    </>
  ),
};

/** Pictogramme d'une discipline (ou de toutes). */
export const PracticeIcon = ({
  practice,
  size = 20,
}: {
  practice: Practice | 'all';
  size?: number;
}) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    className="shrink-0"
  >
    {PRACTICE_SHAPES[practice]}
  </svg>
);
