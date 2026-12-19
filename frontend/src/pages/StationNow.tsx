import {
  AVALANCHE_LABEL,
  CLOUD_LAYER_LABEL,
  SLOPE_LEVELS,
  parisParts,
  type BandId,
  type DetailSeries,
  type MassifBulletin,
  type SkyKind,
  type SlopeLevel,
  type StationDetail,
  type StationFacts,
  type StationForecast,
  type StationObservation,
} from '@ski-planner/shared';
import type { ReactNode } from 'react';
import {
  SkyIcon,
  SnowDepthIcon,
  SnowflakeIcon,
  WindIcon,
} from '../components/icons';
import { AVALANCHE_COLOR } from '../components/ui';
import { formatDay, formatTemp } from '../format';

/** Onglet « Maintenant » d'une station : ouverture, fiche, relevés, avalanche. */

const DAY_MONTH = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const Card = ({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) => (
  <section className="space-y-3 rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);

const Source = ({ name, href }: { name: string; href?: string }) => (
  <p className="text-xs text-slate-500">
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
    className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-night active:bg-slate-200"
  >
    {children} ↗
  </a>
);

type Tone = 'slate' | 'sky' | 'emerald' | 'teal' | 'amber' | 'violet';
const TONE: Record<Tone, string> = {
  slate: 'bg-slate-50 text-slate-900',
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
    <p className="text-xs opacity-80">{label}</p>
    {sub && <p className="mt-0.5 text-xs opacity-60">{sub}</p>}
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
  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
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
      <span className="flex items-center gap-1.5 font-medium text-slate-700">
        {dot && (
          <span
            className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
            style={{ background: color }}
          />
        )}
        {label}
      </span>
      <span className="tabular-nums text-slate-500">
        <span className="font-semibold text-slate-900">{open}</span>/{total}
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
}: {
  label: string;
  open: number;
  total: number;
}) => {
  const pct = total > 0 ? Math.round((100 * open) / total) : 0;
  const color = pct >= 80 ? '#059669' : pct >= 40 ? '#f59e0b' : '#94a3b8';
  return (
    <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
      <p className="text-xs text-slate-600">{label}</p>
      <p className="tabular-nums">
        <span className="text-2xl font-semibold">{open}</span>
        <span className="text-slate-500"> / {total}</span>
        <span className="ml-2 text-xs font-medium" style={{ color }}>
          {pct} %
        </span>
      </p>
      <Meter open={open} total={total} color={color} />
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
  open: { label: 'Ouvert', className: 'bg-emerald-600 text-white' },
  partial: {
    label: 'Partiellement ouvert',
    className: 'bg-amber-500 text-white',
  },
  closed: { label: 'Fermé', className: 'bg-slate-500 text-white' },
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
    title={`Risque d’avalanche ${risk}/5 (${AVALANCHE_LABEL[risk] ?? ''})`}
  >
    {risk}
  </span>
);

const OpeningCard = ({ observation }: { observation: StationObservation }) => {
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
        value={DAY_MONTH.format(
          new Date(`${observation.lastSnowfall}T00:00:00Z`),
        )}
        label="dernière chute"
      />
    ),
  ].filter(Boolean);
  return (
    <Card
      title="Ouverture"
      aside={
        <span className="flex items-center gap-2 text-xs text-slate-500">
          {formatDay(observation.date).toLowerCase()}
          {status && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[status].className}`}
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
          label="Domaine ouvert (%)"
          open={observation.openPct}
          total={100}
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
              color="#7c3aed"
            />
          )}
        </div>
      )}
      {snowTiles.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{snowTiles}</div>
      )}
      {avalancheRisk && (
        <p className="flex items-center gap-2 text-xs text-slate-600">
          Risque d’avalanche annoncé par la station :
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
  `${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;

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

const FactsCard = ({ facts }: { facts: StationFacts }) => {
  const { nordic, pass, linked, skiableDays, skiSchool } = facts;
  return (
    <Card title="La station">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {facts.slopesKm !== undefined && (
          <Tile
            tone="emerald"
            value={formatKm(facts.slopesKm)}
            label="de pistes alpines"
            sub={linked && `${linked.name} : ${formatKm(linked.km)}`}
          />
        )}
        {facts.lifts !== undefined && (
          <Tile tone="slate" value={facts.lifts} label="remontées" />
        )}
        {nordic?.km !== undefined && (
          <Tile
            tone="teal"
            value={formatKm(nordic.km)}
            label="de pistes de fond"
            sub={nordic.trails !== undefined && `${nordic.trails} itinéraires`}
          />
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
      {nordic?.longest && (
        <div>
          <p className="mb-1 text-xs font-medium text-slate-600">
            Plus longues boucles de fond
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {nordic.longest.map((trail) => (
              <li
                key={trail.name}
                className="rounded-full bg-teal-50 px-2.5 py-1 text-xs text-teal-900"
              >
                {trail.name}{' '}
                <span className="font-semibold tabular-nums">
                  {formatKm(trail.km)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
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

const hourOf = (time: string): string => `${Number(time.slice(11, 13))} h`;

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
  tempC < 0 ? 'text-sky-700' : tempC > 3 ? 'text-orange-600' : 'text-slate-900';

const skyAt = (series: DetailSeries, index: number): SkyKind => {
  const layer = series.cloudLayer[index];
  if (layer === 'in') return 'fog';
  if (layer === 'above') return 'above';
  if ((series.snowCm[index] ?? 0) >= 0.3) return 'snow';
  if ((series.rainMm[index] ?? 0) >= 0.3) return 'rain';
  const sun = series.sunPct[index] ?? 0;
  return sun >= 70 ? 'sun' : sun >= 25 ? 'partly' : 'cloud';
};

const Reading = ({
  title,
  sub,
  sky,
  tempC,
  lines,
}: {
  title: string;
  sub: string;
  sky?: SkyKind;
  tempC?: number;
  lines: ReactNode[];
}) => (
  <div className="rounded-xl bg-slate-50 p-3">
    <p className="text-xs font-medium text-slate-700">{title}</p>
    <p className="text-xs text-slate-500">{sub}</p>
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
    <ul className="mt-1.5 space-y-0.5 text-xs text-slate-600">
      {lines.map((line, index) => (
        <li key={index} className="flex items-center gap-1.5">
          {line}
        </li>
      ))}
    </ul>
  </div>
);

const NowCard = ({ detail }: { detail: StationDetail }) => {
  const posts = detail.posts.filter((post) => post.latest);
  const bands = BAND_ORDER.filter((id) => detail.series[id]);
  if (posts.length === 0 && bands.length === 0) return null;
  return (
    <Card title="À l’instant">
      {posts.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-600">
            Relevés des postes Météo-France
          </p>
          <div className="grid grid-cols-2 gap-2">
            {posts.map((post) => {
              const latest = post.latest!;
              return (
                <Reading
                  key={post.name}
                  title={prettyName(post.name)}
                  sub={`${post.altM} m · relevé de ${hourOf(latest.time)}`}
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
      {bands.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-600">
            Modèle, par altitude
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {bands.map((id) => {
              const series = detail.series[id]!;
              const index = nowIndexOf(series);
              const layer = series.cloudLayer[index];
              const depth = series.depthCm[index];
              return (
                <Reading
                  key={id}
                  title={BAND_LABEL[id]}
                  sub={`${series.altM} m`}
                  sky={skyAt(series, index)}
                  tempC={series.tempC[index]}
                  lines={[
                    <>
                      <WindIcon /> rafales {series.gustKmh[index]} km/h
                    </>,
                    layer && <>{CLOUD_LAYER_LABEL[layer]}</>,
                    depth !== null && depth !== undefined && (
                      <>
                        <SnowDepthIcon /> ≈ {depth} cm
                        {(series.powderCm[index] ?? 0) > 0 &&
                          `, dont ${series.powderCm[index]} de fraîche`}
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
      <p className="flex items-center gap-3 text-xs font-medium text-slate-600">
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
            <span className="w-14 shrink-0 tabular-nums text-slate-500">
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
                  <span className="tabular-nums text-slate-600">{cm}</span>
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
      <p className="mb-1.5 text-xs font-medium text-slate-600">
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
            <span className="text-[10px] text-slate-500">
              {shortDay(day.date)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const MassifCard = ({
  bulletin,
  today,
}: {
  bulletin: MassifBulletin;
  today: string;
}) => {
  const { risk } = bulletin;
  const upcoming = bulletin.weather
    .filter((step) => step.time.slice(0, 10) >= today)
    .slice(0, 6);
  return (
    <Card title={`Avalanche · massif ${bulletin.massif}`}>
      <p className="-mt-2 text-xs text-slate-500">
        Bulletin Météo-France rédigé le{' '}
        {formatDay(bulletin.issuedAt.slice(0, 10)).toLowerCase()}, pour le{' '}
        {formatDay(bulletin.validDate).toLowerCase()}.
      </p>
      <div className="flex items-center gap-3">
        <RiskSquare risk={risk.max} size="lg" />
        <div className="space-y-1 text-xs text-slate-600">
          <p className="text-base font-semibold text-slate-900">
            Risque {AVALANCHE_LABEL[risk.max]}
          </p>
          {risk.high !== undefined && risk.splitAltM !== undefined && (
            <p className="flex flex-wrap items-center gap-1.5">
              <RiskSquare risk={risk.high} /> au-dessus de {risk.splitAltM} m
              <RiskSquare risk={risk.low} /> en dessous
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
        <p className="rounded-xl bg-sky-50 p-3 text-slate-800">
          <span className="font-medium">Qualité de la neige.</span>{' '}
          {bulletin.quality}
        </p>
      )}
      {bulletin.snowLine && (
        <div className="grid grid-cols-2 gap-2">
          <Tile
            tone="sky"
            value={`${bulletin.snowLine.northM ?? '?'} m`}
            label="skiable dès, au nord"
          />
          <Tile
            tone="amber"
            value={`${bulletin.snowLine.southM ?? '?'} m`}
            label="skiable dès, au sud"
          />
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {bulletin.depths.length > 0 && <DepthBars depths={bulletin.depths} />}
        {bulletin.fresh.length > 0 && (
          <FreshBars fresh={bulletin.fresh} altM={bulletin.freshAltM ?? 1800} />
        )}
      </div>
      {upcoming.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1 pr-2 font-normal">Quand</th>
                <th className="py-1 pr-2 font-normal">Iso 0°</th>
                <th className="py-1 pr-2 font-normal">Pluie-neige</th>
                <th className="py-1 font-normal">Vent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {upcoming.map((step) => (
                <tr key={step.time}>
                  <td className="py-1 pr-2">
                    {shortDay(step.time.slice(0, 10))} {hourOf(step.time)}
                  </td>
                  <td className="py-1 pr-2">{step.iso0M ?? '–'} m</td>
                  <td className="py-1 pr-2">
                    {step.rainSnowLimitM === undefined
                      ? '–'
                      : `${step.rainSnowLimitM} m`}
                  </td>
                  <td className="py-1">
                    {step.windKmh === undefined
                      ? '–'
                      : `${step.windKmh} km/h à ${step.windAltM} m`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {bulletin.summary && (
        <details className="text-xs text-slate-600">
          <summary className="cursor-pointer font-medium text-slate-700">
            Départs et déclenchements
          </summary>
          <p className="mt-1 whitespace-pre-line">{bulletin.summary}</p>
        </details>
      )}
    </Card>
  );
};

/** Contenu de l'onglet « Maintenant ». */
export const NowView = ({
  stationForecast,
  detail,
  today,
}: {
  stationForecast: StationForecast | undefined;
  detail: StationDetail | undefined;
  today: string;
}) => (
  <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
    <div className="space-y-3">
      {stationForecast?.observation && (
        <OpeningCard observation={stationForecast.observation} />
      )}
      {stationForecast?.depthSource === 'posts' && (
        <p className="px-1 text-xs text-amber-800">
          Le bulletin de la station ne donne pas de hauteur de neige : elle est
          estimée d’après les postes de mesure voisins.
        </p>
      )}
      {stationForecast?.depthSource === 'massif' && (
        <p className="px-1 text-xs text-amber-800">
          Le bulletin de la station ne donne pas de hauteur de neige : elle
          vient du bulletin Météo-France du massif.
        </p>
      )}
      {detail?.facts && <FactsCard facts={detail.facts} />}
    </div>
    <div className="space-y-3">
      {detail && <NowCard detail={detail} />}
      {detail?.massif && <MassifCard bulletin={detail.massif} today={today} />}
    </div>
  </div>
);
