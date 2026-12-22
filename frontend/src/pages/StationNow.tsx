import {
  AVALANCHE_LABEL,
  CLOUD_LAYER_LABEL,
  SLOPE_LEVELS,
  STATIONS_BY_ID,
  addDays,
  parisParts,
  type Forecast,
  type ModelRun,
  type BandId,
  type DetailSeries,
  type MassifBulletin,
  type SlopeLevel,
  type StationDetail,
  type StationFacts,
  type StationForecast,
  type StationObservation,
} from '@ou-skier/shared';
import { useState, type ReactNode } from 'react';
import {
  STICKY_LEFT,
  TimeChart,
  type ChartZone,
  type ColorSteps,
} from '../components/charts';
import {
  ExternalIcon,
  SkyIcon,
  SnowDepthIcon,
  SnowflakeIcon,
  WindIcon,
} from '../components/icons';
import { AVALANCHE_COLOR, avalancheName } from '../components/ui';
import { formatDay, formatTemp } from '../format';
import { hourSky, type HourSky } from '../hourSky';
import { WIND } from '../weatherColors';

/** Onglet « Aujourd'hui » d'une station : avalanche, ouverture, relevés, fiche. */

const DAY_MONTH = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
/** « dim. 20 déc. » : là où la place manque, « 20 déc. » reste d'un bloc. */
const dayMonth = (date: string): string =>
  DAY_MONTH.format(new Date(`${date}T00:00:00Z`)).replace(/(\d) /, '$1\u00a0');

const Card = ({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) => (
  <section className="card space-y-3 border border-base-300 bg-base-100 p-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);

const Source = ({ name, href }: { name: string; href?: string }) => (
  <p className="text-xs text-base-content/70">
    Source : {name}
    {href && (
      <>
        {' '}
        (
        <a href={href} target="_blank" rel="noreferrer" className="underline">
          fiche skiradar.fr
        </a>
        )
      </>
    )}
  </p>
);

const Chip = ({ href, children }: { href: string; children: ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-flex items-center gap-1 rounded-full bg-base-200 px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-base-300 active:bg-base-300"
  >
    {children} <ExternalIcon size={14} />
  </a>
);

type Tone = 'slate' | 'sky' | 'emerald' | 'teal' | 'amber' | 'violet';
const TONE: Record<Tone, string> = {
  slate: 'bg-base-200 text-base-content',
  sky: 'bg-sky-50 text-sky-950',
  emerald: 'bg-emerald-50 text-emerald-950',
  teal: 'bg-teal-50 text-teal-950',
  amber: 'bg-amber-50 text-amber-950',
  violet: 'bg-violet-50 text-violet-950',
};

/** Chiffre clé : une valeur en grand, ce qu'elle mesure, un complément. */
const Tile = ({
  value,
  label,
  sub,
  icon,
  tone = 'slate',
}: {
  value: ReactNode;
  label: string;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
}) => (
  <div className={`rounded-xl p-3 ${TONE[tone]}`}>
    <p className="flex items-center gap-1.5 text-xl font-semibold tabular-nums leading-tight">
      {icon}
      {value}
    </p>
    <p className="text-xs">{label}</p>
    {sub && <p className="mt-0.5 text-xs opacity-80">{sub}</p>}
  </div>
);

/** Jauge : part ouverte d'un total, dans une couleur donnée. */
const Meter = ({
  open,
  total,
  color,
}: {
  open: number;
  total: number;
  color: string;
}) => (
  <div className="h-2 w-full overflow-hidden rounded-full bg-base-300">
    <div
      className="h-full rounded-full"
      style={{
        width: `${total > 0 ? Math.round((100 * open) / total) : 0}%`,
        background: color,
      }}
    />
  </div>
);

const CountRow = ({
  label,
  open,
  total,
  color,
  dot = false,
}: {
  label: string;
  open: number;
  total: number;
  color: string;
  dot?: boolean;
}) => (
  <div className="space-y-1">
    <div className="flex items-baseline justify-between gap-2 text-xs">
      <span className="flex items-center gap-1.5 font-medium text-base-content">
        {dot && (
          <span
            className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
            style={{ background: color }}
          />
        )}
        {label}
      </span>
      <span className="tabular-nums text-base-content/70">
        <span className="font-semibold text-base-content">{open}</span>/{total}
      </span>
    </div>
    <Meter open={open} total={total} color={color} />
  </div>
);

/** Pistes ou remontées ouvertes, en grand. */
const BigCount = ({
  label,
  open,
  total,
  percent = false,
}: {
  label: string;
  open: number;
  total: number;
  /** `open` est déjà un pourcentage : dit une fois, sans total */
  percent?: boolean;
}) => {
  const pct = total > 0 ? Math.round((100 * open) / total) : 0;
  return (
    <div className="space-y-1.5 rounded-xl bg-base-200 p-3">
      <p className="text-xs text-base-content/70">{label}</p>
      <p className="tabular-nums">
        {percent ? (
          <span className="text-2xl font-semibold">{open}&nbsp;%</span>
        ) : (
          <>
            <span className="text-2xl font-semibold">{open}</span>
            <span className="text-base-content/70"> / {total}</span>
            <span className="ml-2 text-xs font-medium">{pct}&nbsp;%</span>
          </>
        )}
      </p>
      {/* Une seule couleur : la longueur dit déjà la part ouverte. */}
      <Meter open={open} total={total} color="#059669" />
    </div>
  );
};

/** Couleurs officielles des pistes. */
const LEVEL: Record<SlopeLevel, { label: string; color: string }> = {
  green: { label: 'Vertes', color: '#16a34a' },
  blue: { label: 'Bleues', color: '#2563eb' },
  red: { label: 'Rouges', color: '#dc2626' },
  black: { label: 'Noires', color: '#0f172a' },
};

const STATUS: Record<
  NonNullable<StationObservation['status']>,
  { label: string; className: string }
> = {
  open: { label: 'Ouvert', className: 'badge-success' },
  partial: {
    label: 'Partiellement ouvert',
    className: 'badge-soft badge-warning border-warning text-base-content',
  },
  closed: { label: 'Fermé', className: 'badge-neutral' },
};

const RiskSquare = ({
  risk,
  size = 'md',
}: {
  risk: number;
  size?: 'md' | 'lg';
}) => (
  <span
    className={`inline-flex shrink-0 items-center justify-center rounded-lg font-bold tabular-nums ${size === 'lg' ? 'h-14 w-14 text-2xl' : 'h-7 min-w-7 px-1 text-sm'}`}
    style={AVALANCHE_COLOR[risk]}
  >
    <span aria-hidden>{risk}</span>
    <span className="sr-only">{avalancheName(risk)}</span>
  </span>
);

const OpeningCard = ({
  observation,
  hasBulletin,
}: {
  observation: StationObservation;
  /** Le bulletin du massif est sur la page : lui seul fait foi */
  hasBulletin: boolean;
}) => {
  const { slopes, lifts, nordicSlopes, grooming, avalancheRisk } = observation;
  const levels = observation.slopesByLevel;
  const status =
    observation.status ?? (observation.closed ? 'closed' : undefined);
  const snowTiles = [
    observation.depthTopCm !== undefined && (
      <Tile
        key="top"
        tone="sky"
        icon={<SnowDepthIcon />}
        value={`${observation.depthTopCm} cm`}
        label={`en haut${observation.altTopM ? ` · ${observation.altTopM} m` : ''}`}
      />
    ),
    observation.depthBottomCm !== undefined && (
      <Tile
        key="bottom"
        tone="sky"
        icon={<SnowDepthIcon />}
        value={`${observation.depthBottomCm} cm`}
        label={`en bas${observation.altBottomM ? ` · ${observation.altBottomM} m` : ''}`}
      />
    ),
    observation.snowLabel && (
      <Tile
        key="quality"
        tone="violet"
        value={
          observation.snowLabel.charAt(0).toUpperCase() +
          observation.snowLabel.slice(1).toLowerCase()
        }
        label="qualité de la neige"
      />
    ),
    observation.lastSnowfall && (
      <Tile
        key="last"
        tone="sky"
        icon={<SnowflakeIcon />}
        value={
          <span className="text-lg leading-tight">
            {dayMonth(observation.lastSnowfall)}
          </span>
        }
        label="dernière chute"
      />
    ),
  ].filter(Boolean);
  return (
    <Card
      title="Ouverture"
      aside={
        <span className="flex items-center gap-2 text-xs text-base-content/70">
          {formatDay(observation.date).toLowerCase()}
          {status && (
            <span
              className={`badge text-xs font-semibold whitespace-nowrap ${STATUS[status].className}`}
            >
              {STATUS[status].label}
            </span>
          )}
        </span>
      }
    >
      {(slopes || lifts) && (
        <div className="grid grid-cols-2 gap-2">
          {slopes && (
            <BigCount
              label="Pistes ouvertes"
              open={slopes.open}
              total={slopes.total}
            />
          )}
          {lifts && (
            <BigCount
              label="Remontées ouvertes"
              open={lifts.open}
              total={lifts.total}
            />
          )}
        </div>
      )}
      {!slopes && observation.openPct !== undefined && !observation.closed && (
        <BigCount
          label="Domaine ouvert"
          open={observation.openPct}
          total={100}
          percent
        />
      )}
      {levels && (
        <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
          {SLOPE_LEVELS.map((level) => {
            const value = levels[level];
            return value ? (
              <CountRow
                key={level}
                dot
                label={LEVEL[level].label}
                open={value.open}
                total={value.total}
                color={LEVEL[level].color}
              />
            ) : null;
          })}
        </div>
      )}
      {(nordicSlopes || grooming) && (
        <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
          {nordicSlopes && (
            <CountRow
              label="Pistes de fond"
              open={nordicSlopes.open}
              total={nordicSlopes.total}
              color="#0d9488"
            />
          )}
          {grooming && (
            <CountRow
              label="Pistes damées"
              open={grooming.groomed}
              total={grooming.declared}
              color="#64748b"
            />
          )}
        </div>
      )}
      {snowTiles.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{snowTiles}</div>
      )}
      {avalancheRisk && (
        <p className="flex items-center gap-2 text-xs text-base-content/70">
          {hasBulletin
            ? 'En complément du bulletin Météo-France, la station annonce\u00a0:'
            : 'Risque d’avalanche annoncé par la station\u00a0:'}
          <RiskSquare risk={avalancheRisk.min} />
          {avalancheRisk.max !== avalancheRisk.min && (
            <>
              à
              <RiskSquare risk={avalancheRisk.max} />
            </>
          )}
        </p>
      )}
      <Source name={observation.source} href={observation.sourceUrl} />
    </Card>
  );
};

/** Prix : sans centimes s'il est rond, avec deux sinon (41,60 €). */
const EUROS = {
  format: (value: number): string =>
    new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value),
};

const formatKm = (km: number): string =>
  `${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}\u00a0km`;

/** « COL-DES-SAISIES » → « Col des Saisies ». */
const prettyName = (name: string): string =>
  name
    .toLowerCase()
    .split(/[-\s]+/)
    .map((word, index) =>
      index > 0 &&
      ['de', 'des', 'du', 'la', 'le', 'les', 'd', 'l'].includes(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');

const FactsCard = ({
  facts,
  stationName,
}: {
  facts: StationFacts;
  stationName: string;
}) => {
  const { pass, skiableDays, skiSchool } = facts;
  // Un « domaine relié » du nom de la station elle-même n'apprend rien.
  const linked =
    facts.linked &&
    !stationName.toLowerCase().includes(facts.linked.name.toLowerCase())
      ? facts.linked
      : undefined;
  return (
    <Card title="La station">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {facts.slopesKm !== undefined && (
          <Tile
            tone="emerald"
            value={formatKm(facts.slopesKm)}
            label="de pistes alpines"
            sub={linked && `${linked.name}\u00a0: ${formatKm(linked.km)}`}
          />
        )}
        {facts.lifts !== undefined && (
          <Tile tone="slate" value={facts.lifts} label="remontées" />
        )}

        {pass?.dayAdult !== undefined && (
          <Tile
            tone="amber"
            value={EUROS.format(pass.dayAdult)}
            label={`forfait journée${pass.season ? ` ${pass.season}` : ''}`}
            sub={[
              pass.dayChild !== undefined &&
                `enfant ${EUROS.format(pass.dayChild)}`,
              pass.sixDaysAdult !== undefined &&
                `6 jours ${EUROS.format(pass.sixDaysAdult)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        )}
        {skiableDays && (
          <Tile
            tone="sky"
            value={skiableDays.mean}
            label="jours skiables par hiver"
            sub={[
              skiableDays.post && prettyName(skiableDays.post),
              skiableDays.period,
            ]
              .filter(Boolean)
              .join(', ')}
          />
        )}
      </div>
      {(facts.trailMapUrl || skiSchool?.url || pass?.url) && (
        <div className="flex flex-wrap gap-2">
          {facts.trailMapUrl && (
            <Chip href={facts.trailMapUrl}>Plan des pistes</Chip>
          )}
          {pass?.url && <Chip href={pass.url}>Tarifs des forfaits</Chip>}
          {skiSchool?.url && <Chip href={skiSchool.url}>{skiSchool.name}</Chip>}
        </div>
      )}
      <Source name={facts.source} href={facts.sourceUrl} />
    </Card>
  );
};

const BAND_LABEL: Record<BandId, string> = {
  high: 'Haut du domaine',
  low: 'Bas du domaine',
  nordic: 'Pistes de fond',
};
const BAND_ORDER: BandId[] = ['high', 'low', 'nordic'];

// Espace insécable : « 6 h » ne se coupe pas en fin de ligne.
const hourOf = (time: string): string => `${Number(time.slice(11, 13))}\u00a0h`;

/** Heure de Paris en cours, au format des séries : `YYYY-MM-DDTHH:00`. */
const parisHourNow = (): string => {
  const { date, hour } = parisParts(new Date());
  return `${date}T${String(hour).padStart(2, '0')}:00`;
};

/** Moment d'un relevé (heure de Paris) : « aujourd'hui 6 h », « hier 18 h »… */
const readingWhen = (time: string): string => {
  const today = parisParts(new Date()).date;
  const date = time.slice(0, 10);
  const day =
    date === today
      ? 'aujourd’hui'
      : date === addDays(today, -1)
        ? 'hier'
        : formatDay(date).toLowerCase();
  return `${day} ${hourOf(time)}`;
};

/** Heures écoulées depuis un relevé, les deux à l'heure de Paris. */
const hoursSince = (time: string): number =>
  Math.round(
    (Date.parse(`${parisHourNow()}:00Z`) - Date.parse(`${time}:00Z`)) /
      3_600_000,
  );

/** Calcul d'un modèle, à l'heure de Paris : « de 13 h », « d’hier 19 h ». */
const runWhen = (iso: string): string => {
  const { date, hour } = parisParts(new Date(iso));
  const today = parisParts(new Date()).date;
  const time = `${hour}\u00a0h`;
  if (date === today) return `de ${time}`;
  if (date === addDays(today, -1)) return `d’hier ${time}`;
  return `du ${formatDay(date).toLowerCase()} ${time}`;
};

/** « Météo-France de 13 h, ICON de 16 h et ECMWF de 7 h » */
const runsText = (runs: ModelRun[]): string => {
  const parts = runs.map((run) => `${run.label} ${runWhen(run.runAt)}`);
  return parts.length > 1
    ? `${parts.slice(0, -1).join(', ')} et ${parts.at(-1)}`
    : (parts[0] ?? '');
};

const nowIndexOf = (series: DetailSeries): number => {
  const { date, hour } = parisParts(new Date());
  const start = Date.parse(`${series.start}:00Z`);
  const now = Date.parse(`${date}T${String(hour).padStart(2, '0')}:00:00Z`);
  return Math.max(
    0,
    Math.min(series.tempC.length - 1, Math.round((now - start) / 3_600_000)),
  );
};

const tempClass = (tempC: number): string =>
  tempC < 0
    ? 'text-sky-700'
    : tempC > 3
      ? 'text-orange-700'
      : 'text-base-content';

const Reading = ({
  title,
  sub,
  sky,
  tempC,
  lines,
}: {
  title: string;
  sub: string;
  sky?: HourSky;
  tempC?: number;
  lines: ReactNode[];
}) => (
  <div className="rounded-xl bg-base-200 p-3">
    <p className="text-xs font-medium text-base-content">{title}</p>
    <p className="text-xs text-base-content/70">{sub}</p>
    <div className="mt-1.5 flex items-center gap-2">
      {sky && <SkyIcon kind={sky} size={30} />}
      {tempC !== undefined && (
        <span
          className={`text-2xl font-semibold tabular-nums ${tempClass(tempC)}`}
        >
          {formatTemp(tempC)}
        </span>
      )}
    </div>
    <ul className="mt-1.5 space-y-0.5 text-xs text-base-content/70">
      {lines.map((line, index) => (
        <li key={index} className="flex items-center gap-1.5">
          {line}
        </li>
      ))}
    </ul>
  </div>
);

/**
 * Dernières mesures réelles, puis prévision de l'heure en cours. Les deux ne
 * sont pas du même moment : chaque bloc dit l'heure qu'il décrit et quand ses
 * données ont été lues.
 */
const NowCard = ({
  detail,
  weatherRuns,
}: {
  detail: StationDetail;
  /** Heures de calcul des modèles moyennés */
  weatherRuns: ModelRun[] | undefined;
}) => {
  const posts = detail.posts.filter((post) => post.latest);
  const bands = BAND_ORDER.filter((id) => detail.series[id]);
  if (posts.length === 0 && bands.length === 0) return null;
  const hourNow = Number(parisHourNow().slice(11, 13));
  return (
    <Card title="Dernières mesures et prévision de l’heure">
      {bands.length > 0 && (
        <div>
          <p className="text-xs font-medium text-base-content/70">
            Prévision pour {hourNow} h–{(hourNow + 1) % 24} h, par altitude
          </p>
          <p className="mb-1.5 text-xs text-base-content/70">
            {weatherRuns && weatherRuns.length > 0
              ? `Moyenne des modèles ${runsText(weatherRuns)}.`
              : 'Moyenne des modèles Météo-France, ICON et ECMWF.'}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {bands.map((id) => {
              const series = detail.series[id]!;
              const index = nowIndexOf(series);
              const layer = series.cloudLayer[index];
              const depth = series.depthCm[index];
              const fresh = series.freshCm?.[index] ?? series.powderCm[index];
              return (
                <Reading
                  key={id}
                  title={BAND_LABEL[id]}
                  sub={`${series.altM} m`}
                  sky={hourSky(series, index)}
                  tempC={series.tempC[index]}
                  lines={[
                    <>
                      <WindIcon /> rafales {series.gustKmh[index]} km/h
                    </>,
                    layer && <>{CLOUD_LAYER_LABEL[layer]}</>,
                    depth !== null && depth !== undefined && (
                      <>
                        <SnowDepthIcon /> ≈ {depth} cm
                        {(fresh ?? 0) > 0 && `, dont ${fresh} de fraîche`}
                      </>
                    ),
                  ].filter(Boolean)}
                />
              );
            })}
          </div>
        </div>
      )}
      {posts.length > 0 && (
        <div>
          <p className="text-xs font-medium text-base-content/70">
            Derniers relevés des postes Météo-France
          </p>
          <p className="mb-1.5 text-xs text-base-content/70">
            Mesures réelles, heure par heure. Météo-France ne publie ces
            fichiers qu’une fois par jour, tôt le matin&nbsp;: les dernières
            mesures datent du petit matin.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {posts.map((post) => {
              const latest = post.latest!;
              return (
                <Reading
                  key={post.name}
                  title={prettyName(post.name)}
                  sub={`${post.altM} m · ${readingWhen(latest.time)} (il y a ${hoursSince(latest.time)}\u00a0h)`}
                  tempC={latest.tempC}
                  lines={[
                    latest.windKmh !== undefined && (
                      <>
                        <WindIcon /> {latest.windKmh} km/h
                        {latest.gustKmh !== undefined &&
                          `, rafales ${latest.gustKmh}`}
                      </>
                    ),
                    latest.snowDepthCm !== undefined && (
                      <>
                        <SnowDepthIcon /> {latest.snowDepthCm} cm au sol
                      </>
                    ),
                  ].filter(Boolean)}
                />
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
};

const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const shortDay = (date: string): string =>
  SHORT_DAY.format(new Date(`${date}T00:00:00Z`)).replace('.', '');

/** Neige au sol par altitude, versants nord et sud, en barres. */
const DepthBars = ({ depths }: { depths: MassifBulletin['depths'] }) => {
  const max = Math.max(
    1,
    ...depths.flatMap((level) => [level.northCm, level.southCm]),
  );
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-3 text-xs font-medium text-base-content/70">
        Neige au sol
        <span className="flex items-center gap-1 font-normal">
          <span className="h-2 w-3 rounded-sm bg-sky-600" /> nord
        </span>
        <span className="flex items-center gap-1 font-normal">
          <span className="h-2 w-3 rounded-sm bg-sky-300" /> sud
        </span>
      </p>
      {[...depths]
        .sort((a, b) => b.altM - a.altM)
        .map((level) => (
          <div key={level.altM} className="flex items-center gap-2 text-xs">
            <span className="w-14 shrink-0 tabular-nums text-base-content/70">
              {level.altM} m
            </span>
            <div className="flex-1 space-y-0.5">
              {(
                [
                  ['bg-sky-600', level.northCm],
                  ['bg-sky-300', level.southCm],
                ] as const
              ).map(([color, cm]) => (
                <div key={color} className="flex items-center gap-1.5">
                  <div
                    className={`h-2 rounded-full ${color}`}
                    style={{ width: `${Math.max(2, (100 * cm) / max)}%` }}
                  />
                  <span className="tabular-nums text-base-content/70">
                    {cm}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
    </div>
  );
};

/** Neige fraîche par jour, en colonnes. */
const FreshBars = ({
  fresh,
  altM,
}: {
  fresh: MassifBulletin['fresh'];
  altM: number;
}) => {
  const days = fresh.slice(-5);
  const max = Math.max(1, ...days.map((day) => day.maxCm));
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-base-content/70">
        Neige fraîche à {altM} m
      </p>
      <div className="flex h-24 items-end gap-2">
        {days.map((day) => (
          <div
            key={day.date}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
          >
            <span className="text-xs font-semibold tabular-nums text-sky-800">
              {day.minCm === day.maxCm
                ? day.maxCm
                : `${day.minCm}–${day.maxCm}`}
            </span>
            <div
              className="w-full rounded-t-md bg-sky-400"
              style={{ height: `${Math.max(3, (60 * day.maxCm) / max)}%` }}
            />
            <span className="text-xs text-base-content/70">
              {shortDay(day.date)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const SIX_HOURS_MS = 6 * 3_600_000;

/**
 * Iso 0 °C, limite pluie-neige et vent du bulletin, toutes les six heures,
 * en graphiques : d'aujourd'hui à la fin de la prévision (le passé est dans
 * l'onglet « Heure par heure »), l'étage skiable de
 * la station en fond.
 */
const MassifWeatherCharts = ({
  weather,
  domain,
}: {
  weather: MassifBulletin['weather'];
  domain?: { low: number; high: number };
}) => {
  const [hover, setHover] = useState<number | null>(null);
  const steps = weather.length;
  const start = Date.parse(`${weather[0]!.time}:00Z`);
  const { date, hour } = parisParts(new Date());
  const now = Date.parse(`${date}T${String(hour).padStart(2, '0')}:00:00Z`);
  const nowIndex = (now - start) / SIX_HOURS_MS;
  const dayStarts = weather.flatMap((step, index) =>
    step.time.slice(11, 13) === '00'
      ? [{ index, label: shortDay(step.time.slice(0, 10)) }]
      : [],
  );
  const shared = {
    hours: steps,
    dayStarts,
    stepsPerDay: 4,
    nowIndex,
    observedHours: Math.max(0, Math.min(steps - 1, Math.floor(nowIndex))),
    hover,
    onHover: setHover,
  };
  const windAlt = weather.find((step) => step.windAltM)?.windAltM;
  const hovered = hover === null ? undefined : weather[hover];
  return (
    <div className="space-y-3">
      <p className="min-h-4 text-xs text-base-content/70">
        {hovered
          ? `${shortDay(hovered.time.slice(0, 10))} ${hourOf(hovered.time)}`
          : 'Prévision toutes les six heures. Trait pointillé : maintenant.'}
      </p>
      <TimeChart
        {...shared}
        title="Altitudes"
        unit="m"
        zones={
          domain
            ? [
                {
                  from: domain.low,
                  to: domain.high,
                  color: '#ecfdf5',
                  swatch: '#34d399',
                  label: `domaine de la station (${domain.low}–${domain.high} m)`,
                },
              ]
            : undefined
        }
        series={[
          {
            label: 'Iso 0 °C',
            color: '#dc2626',
            values: weather.map((step) => step.iso0M ?? null),
            kind: 'line',
          },
          {
            label: 'Pluie-neige',
            color: '#2563eb',
            values: weather.map((step) => step.rainSnowLimitM ?? null),
            kind: 'line',
          },
        ]}
      >
        <p className={`mt-1 text-xs text-base-content/70 ${STICKY_LEFT}`}>
          Sous la limite pluie-neige, les précipitations tombent en neige ; elle
          n’est donnée que lorsqu’il en tombe.
        </p>
      </TimeChart>
      <TimeChart
        {...shared}
        title={`Vent${windAlt ? ` à ${windAlt} m` : ''}`}
        unit="km/h"
        includeZero
        zones={WIND_ZONES}
        series={[
          {
            label: 'Vent',
            color: WIND.strong.line,
            values: weather.map((step) => step.windKmh ?? null),
            kind: 'line',
            steps: WIND_STEPS,
          },
        ]}
      />
    </div>
  );
};

/** Vent moyen en altitude : calme, soutenu, fort, tempête. */
const WIND_STEPS: ColorSteps = [
  { from: -Infinity, color: WIND.calm.line },
  { from: 30, color: WIND.fresh.line },
  { from: 50, color: WIND.strong.line },
  { from: 70, color: WIND.storm.line },
];
const WIND_ZONES: ChartZone[] = [
  {
    to: 30,
    color: WIND.calm.zone,
    swatch: WIND.calm.line,
    label: 'faible',
  },
  {
    from: 30,
    to: 50,
    color: WIND.fresh.zone,
    swatch: WIND.fresh.line,
    label: 'modéré',
  },
  {
    from: 50,
    to: 70,
    color: WIND.strong.zone,
    swatch: WIND.strong.line,
    label: 'fort',
  },
  {
    from: 70,
    color: WIND.storm.zone,
    swatch: WIND.storm.line,
    label: 'très fort',
  },
];

const MassifCard = ({
  bulletin,
  domain,
}: {
  bulletin: MassifBulletin;
  /** Étage skiable de la station, repère des graphiques d'altitude */
  domain?: { low: number; high: number };
}) => {
  const { risk } = bulletin;
  // Comme l'ancien tableau : d'aujourd'hui 0 h à la fin de la prévision.
  const today = parisParts(new Date()).date;
  const upcoming = bulletin.weather.filter(
    (step) => step.time.slice(0, 10) >= today,
  );
  return (
    <Card title={`Avalanche · massif ${bulletin.massif}`}>
      <p className="-mt-2 text-xs text-base-content/70">
        Bulletin Météo-France rédigé le{' '}
        {formatDay(bulletin.issuedAt.slice(0, 10)).toLowerCase()}, pour le{' '}
        {formatDay(bulletin.validDate).toLowerCase()}.
      </p>
      <div className="flex items-center gap-3">
        <RiskSquare risk={risk.max} size="lg" />
        <div className="space-y-1 text-xs text-base-content/70">
          <p className="text-base font-semibold text-base-content">
            Risque {AVALANCHE_LABEL[risk.max]}
          </p>
          {risk.high !== undefined && risk.splitAltM !== undefined && (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {/* Un niveau ne quitte jamais l'altitude qu'il qualifie. */}
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <RiskSquare risk={risk.high} /> au-dessus de {risk.splitAltM} m
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <RiskSquare risk={risk.low} /> en dessous
              </span>
            </p>
          )}
          {bulletin.nextDay && (
            <p className="flex items-center gap-1.5">
              Lendemain <RiskSquare risk={bulletin.nextDay.max} />
            </p>
          )}
        </div>
      </div>
      {bulletin.quality && (
        <p className="rounded-xl bg-sky-50 p-3 text-base-content">
          <span className="font-medium">Qualité de la neige.</span>{' '}
          {bulletin.quality}
        </p>
      )}
      {bulletin.snowLine && (
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-base-content">
          <SnowDepthIcon />
          Neige skiable à partir de
          {bulletin.snowLine.northM !== undefined && (
            <span className="rounded-md bg-sky-50 px-1.5 font-semibold text-sky-900">
              {bulletin.snowLine.northM} m versant nord
            </span>
          )}
          {bulletin.snowLine.northM !== undefined &&
            bulletin.snowLine.southM !== undefined &&
            'et'}
          {bulletin.snowLine.southM !== undefined && (
            <span className="rounded-md bg-amber-50 px-1.5 font-semibold text-amber-900">
              {bulletin.snowLine.southM} m versant sud
            </span>
          )}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {bulletin.depths.length > 0 && <DepthBars depths={bulletin.depths} />}
        {bulletin.fresh.length > 0 && (
          <FreshBars fresh={bulletin.fresh} altM={bulletin.freshAltM ?? 1800} />
        )}
      </div>
      {upcoming.length > 1 && (
        <MassifWeatherCharts weather={upcoming} domain={domain} />
      )}
      {bulletin.summary && (
        <details className="collapse collapse-arrow rounded-xl bg-base-200 text-xs">
          <summary className="collapse-title min-h-0 px-3 py-3 pr-12 text-sm font-medium after:top-5!">
            Départs et déclenchements
          </summary>
          <p className="collapse-content whitespace-pre-line px-3">
            {bulletin.summary}
          </p>
        </details>
      )}
    </Card>
  );
};

/** Contenu de l'onglet « Aujourd'hui ». */
export const NowView = ({
  stationForecast,
  detail,
  forecast,
  withoutDetail,
  avalancheFirst,
}: {
  stationForecast: StationForecast | undefined;
  detail: StationDetail | undefined;
  forecast: Forecast | undefined;
  /** À la place des cartes du détail, tant qu'il n'est pas là */
  withoutDetail: ReactNode;
  /**
   * Le bulletin d'avalanche en tête, pour qui va en poudreuse. Les autres
   * viennent d'abord voir si c'est ouvert et ce qu'il fait là-haut.
   */
  avalancheFirst: boolean;
}) => {
  const massif = detail?.massif && (
    <MassifCard
      bulletin={detail.massif}
      domain={stationForecast && STATIONS_BY_ID[stationForecast.stationId]?.alt}
    />
  );
  const instant = detail && (
    <NowCard
      detail={detail}
      weatherRuns={forecast?.sources['open-meteo']?.runs}
    />
  );
  const opening = (
    <>
      {stationForecast?.observation && (
        <OpeningCard
          observation={stationForecast.observation}
          hasBulletin={Boolean(massif)}
        />
      )}
      {stationForecast?.depthSource === 'posts' && (
        <p className="px-1 text-xs text-amber-800">
          Le bulletin de la station ne donne pas de hauteur de neige&nbsp;: elle
          est estimée d’après les postes de mesure voisins.
        </p>
      )}
      {stationForecast?.depthSource === 'massif' && (
        <p className="px-1 text-xs text-amber-800">
          Le bulletin de la station ne donne pas de hauteur de neige&nbsp;: elle
          vient du bulletin Météo-France du massif.
        </p>
      )}
    </>
  );
  const facts = detail?.facts && stationForecast && (
    <FactsCard
      facts={detail.facts}
      stationName={
        STATIONS_BY_ID[stationForecast.stationId]?.name ??
        stationForecast.stationId
      }
    />
  );
  // Sur téléphone, les deux colonnes se suivent : la première passe avant.
  return avalancheFirst ? (
    <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
      <div className="space-y-3">
        {detail ? massif || instant : withoutDetail}
      </div>
      <div className="space-y-3">
        {opening}
        {massif && instant}
        {facts}
      </div>
    </div>
  ) : (
    <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
      <div className="space-y-3">
        {opening}
        {detail ? instant : withoutDetail}
      </div>
      {detail && (
        <div className="space-y-3">
          {massif}
          {facts}
        </div>
      )}
    </div>
  );
};
