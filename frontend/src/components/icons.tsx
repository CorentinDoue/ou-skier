import { SKY_LABEL, type Practice, type SkyKind } from '@ski-planner/shared';
import type { ReactNode } from 'react';

const SUN = '#f2a600';
const CLOUD = '#94a3b8';
const SNOW = '#64748b';
const RAIN = '#6a4ce2';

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
  <g stroke={SNOW} strokeWidth="1.5" strokeLinecap="round">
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

const SKY_SHAPES: Record<SkyKind, ReactNode> = {
  sun: <Sun />,
  partly: (
    <>
      <Sun cx={8.5} cy={8.5} r={3.2} />
      <path d={CLOUD_PATH} fill="#e2e8f0" stroke={CLOUD} strokeWidth="1.4" />
    </>
  ),
  cloud: (
    <path
      d={CLOUD_PATH}
      transform="translate(0 -2)"
      fill="#e2e8f0"
      stroke={CLOUD}
      strokeWidth="1.4"
    />
  ),
  snow: (
    <>
      <path
        d={CLOUD_PATH}
        transform="translate(2.4 -4.4) scale(0.8)"
        fill="#e2e8f0"
        stroke={CLOUD}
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
        fill="#cbd5e1"
        stroke="#64748b"
        strokeWidth="1.4"
      />
      {[8.5, 12.5, 16.5].map((x) => (
        <line
          key={x}
          x1={x}
          y1="16"
          x2={x - 1.5}
          y2="20.5"
          stroke={RAIN}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ))}
    </>
  ),
  fog: (
    <g stroke={CLOUD} strokeWidth="2" strokeLinecap="round">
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
        fill="#e2e8f0"
        stroke={CLOUD}
        strokeWidth="1.2"
      />
    </>
  ),
};

/** Pictogramme du ciel dominant. */
export const SkyIcon = ({
  kind,
  size = 24,
}: {
  kind: SkyKind;
  size?: number;
}) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    role="img"
    aria-label={SKY_LABEL[kind]}
    className="shrink-0"
  >
    <title>{SKY_LABEL[kind]}</title>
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

export const WindIcon = () => (
  <Glyph>
    <path d="M1.5 6h8a2 2 0 1 0-2-2" />
    <path d="M1.5 9.5h11a2 2 0 1 1-2 2" />
  </Glyph>
);

const PRACTICE_SHAPES: Record<Practice | 'all', ReactNode> = {
  // Toutes : une montagne.
  all: <path d="M1.5 13.5 6 5l2.6 4 1.9-2.5 4 7z" />,
  // Nordique : deux skis fins parallèles et un bâton.
  nordic: (
    <>
      <line x1="1.5" y1="10" x2="11.5" y2="12.5" />
      <line x1="4.5" y1="7.5" x2="14.5" y2="10" />
      <line x1="10.5" y1="2" x2="8" y2="7.6" />
      <circle cx="10.8" cy="1.8" r="0.6" />
    </>
  ),
  // Piste : une pente damée, striée par la dameuse.
  piste: (
    <>
      <path d="M1.5 4.5 14.5 12v2h-13z" />
      <line x1="4.5" y1="8.6" x2="4.5" y2="11.6" />
      <line x1="7.5" y1="10.3" x2="7.5" y2="11.6" />
    </>
  ),
  // Poudreuse : une trace sinueuse dans la pente.
  powder: (
    <>
      <path d="M11 1.5c-5 1.5-5 3.5-2.5 5s2.5 3.5-3.5 6.5" />
      <line x1="12.5" y1="9" x2="12.5" y2="13" />
      <line x1="10.8" y1="10" x2="14.2" y2="12" />
      <line x1="10.8" y1="12" x2="14.2" y2="10" />
    </>
  ),
};

/** Pictogramme d'une discipline (ou de toutes). */
export const PracticeIcon = ({ practice }: { practice: Practice | 'all' }) => (
  <Glyph>{PRACTICE_SHAPES[practice]}</Glyph>
);
