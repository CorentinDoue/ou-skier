import {
  CLOUD_LAYER_LABEL,
  PRACTICES,
  PRACTICE_LABEL,
  PRACTICE_SHORT,
  STATIONS_BY_ID,
  SLOPE_LEVELS,
  SURFACE_LABEL,
  parisParts,
  skyOf,
  type BandDay,
  type BandId,
  type DayForecast,
  type DetailSeries,
  type MassifBulletin,
  type PostDetail,
  type SlopeLevel,
  type Station,
  type StationDetail,
  type StationFacts,
  type StationObservation,
} from '@ski-planner/shared';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { SERIES, TimeChart } from '../components/charts';
import { SkyIcon } from '../components/icons';
import {
  Conditions,
  ConfidenceTag,
  Loading,
  Page,
  ScoreBadge,
  SlotStrip,
  Tabs,
  bandFor,
} from '../components/ui';
import { useForecast, useStationDetail } from '../data';
import { usePrefs } from '../prefs';
import { formatDay, formatDrive, formatTemp } from '../format';
import type { StationView } from '../router';

const BAND_LABEL: Record<BandId, string> = {
  high: 'Haut',
  low: 'Bas',
  nordic: 'Fond',
};
const BAND_ORDER: BandId[] = ['high', 'low', 'nordic'];

const BandLine = ({ id, band }: { id: BandId; band: BandDay }) => (
  <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
    <p className="font-medium text-slate-900">
      {BAND_LABEL[id]} · {band.altM} m · {SURFACE_LABEL[band.surface]}
    </p>
    <p className="mt-0.5">
      {band.depthCm !== null && `Hauteur ~${band.depthCm} cm · `}
      fraîche {Math.round(band.powderCm)} cm · 24 h +
      {Math.round(band.snow24hCm)} cm · 72 h +{Math.round(band.snow72hCm)} cm
      {band.rainDayMm >= 0.5 && ` · pluie ${band.rainDayMm} mm`}
      {band.drift >= 0.3 && ' · ventée'}
    </p>
    <p>
      Nuit {formatTemp(band.tMinNightC)} · jour {formatTemp(band.tMaxDayC)} ·
      rafales {band.gustMaxKmh} km/h · soleil {Math.round(band.sunFrac * 100)} %
      {band.freezingLevelM !== null && ` · iso 0° ${band.freezingLevelM} m`}
      {band.cloudLayer &&
        ` · ${CLOUD_LAYER_LABEL[band.cloudLayer].toLowerCase()}`}
    </p>
    <p>
      Météo {id === 'nordic' ? band.weather.nordic : band.weather.alpine}/100 ·
      meilleur créneau{' '}
      {(id === 'nordic' ? band.bestWindow.nordic : band.bestWindow.alpine).join(
        ' h–',
      )}{' '}
      h
    </p>
  </div>
);

const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">
    {title && <h2 className="mb-2 font-semibold">{title}</h2>}
    {children}
  </section>
);

const ExternalLink = ({ href, label }: { href: string; label: string }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-night active:bg-slate-200"
  >
    {label} ↗
  </a>
);

const Links = ({ station }: { station: Station }) => {
  const { links, skipassSlug } = station;
  if (!links && !skipassSlug) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {links?.webcams && <ExternalLink href={links.webcams} label="Webcams" />}
      {links?.meteoFrance && (
        <ExternalLink href={links.meteoFrance} label="Météo-France montagne" />
      )}
      {links && <ExternalLink href={links.site} label="Site de la station" />}
      {skipassSlug && (
        <>
          <ExternalLink
            href={`https://www.skipass.com/neige/${skipassSlug}.html`}
            label="Bulletin Skipass"
          />
          <ExternalLink
            href={`https://www.skipass.com/meteo/${skipassSlug}.html`}
            label="Météo Skipass"
          />
        </>
      )}
    </div>
  );
};

const HOUR_MS = 3_600_000;
const toMs = (time: string): number => Date.parse(`${time}:00Z`);
const timeAt = (start: string, index: number): string =>
  new Date(toMs(start) + index * HOUR_MS).toISOString().slice(0, 16);
const hourLabel = (time: string): string =>
  `${formatDay(time.slice(0, 10))}, ${Number(time.slice(11, 13))} h`;

/** Indice de l'heure courante (heure de Paris) dans une série. */
const nowIndexOf = (series: DetailSeries): number => {
  const { date, hour } = parisParts(new Date());
  const now = `${date}T${String(hour).padStart(2, '0')}:00`;
  return Math.round((toMs(now) - toMs(series.start)) / HOUR_MS);
};

const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const shortDay = (date: string): string =>
  SHORT_DAY.format(new Date(`${date}T00:00:00Z`));

/** Ce qu'on sait à l'instant : relevés des postes, puis modèle par altitude. */
const NowCard = ({ detail }: { detail: StationDetail }) => (
  <Card title="Maintenant">
    <ul className="space-y-1.5 text-xs text-slate-700">
      {detail.posts.map((post) => {
        const { latest } = post;
        if (!latest) return null;
        const parts = [
          latest.tempC !== undefined && formatTemp(latest.tempC),
          latest.windKmh !== undefined &&
            `vent ${latest.windKmh} km/h${latest.gustKmh === undefined ? '' : ` (rafales ${latest.gustKmh})`}`,
          latest.snowDepthCm !== undefined &&
            `${latest.snowDepthCm} cm de neige au sol`,
        ].filter(Boolean);
        return (
          <li key={post.name}>
            <span className="font-medium text-slate-900">
              Relevé {post.name} · {post.altM} m
            </span>{' '}
            ({hourLabel(latest.time).toLowerCase()}) : {parts.join(' · ')}
          </li>
        );
      })}
      {BAND_ORDER.map((id) => {
        const series = detail.series[id];
        if (!series) return null;
        const index = nowIndexOf(series);
        const temp = series.tempC[index];
        if (temp === undefined) return null;
        const layer = series.cloudLayer[index];
        const depth = series.depthCm[index];
        return (
          <li key={id}>
            <span className="font-medium text-slate-900">
              Modèle {BAND_LABEL[id].toLowerCase()} · {series.altM} m
            </span>{' '}
            : {formatTemp(temp)} · rafales {series.gustKmh[index]} km/h · soleil{' '}
            {series.sunPct[index]} %
            {layer ? ` · ${CLOUD_LAYER_LABEL[layer].toLowerCase()}` : ''}
            {depth !== null && depth !== undefined
              ? ` · ≈ ${depth} cm au sol, dont ${series.powderCm[index]} cm de fraîche`
              : ''}
          </li>
        );
      })}
    </ul>
  </Card>
);

/** Par pas de trois heures, pour des barres lisibles sur un petit écran. */
const SeriesCharts = ({ detail }: { detail: StationDetail }) => {
  const available = BAND_ORDER.filter((id) => detail.series[id]);
  const [picked, setPicked] = useState<BandId>();
  const [hover, setHover] = useState<number | null>(null);
  const band = picked ?? available[0];
  const series = band ? detail.series[band] : undefined;
  if (!band || !series) return null;

  const hours = series.tempC.length;
  const dayStarts = Array.from({ length: Math.ceil(hours / 24) }, (_, day) => ({
    index: day * 24,
    label: shortDay(timeAt(series.start, day * 24).slice(0, 10)),
  }));
  const shared = {
    hours,
    dayStarts,
    nowIndex: nowIndexOf(series),
    observedHours: series.observedHours,
    hover,
    onHover: setHover,
  };
  const hasRain = series.rainMm.some((value) => value > 0);
  const hasDepth = series.depthCm.some((value) => value !== null);
  const layer = hover === null ? '' : series.cloudLayer[hover];

  return (
    <Card title="Heure par heure">
      {available.length > 1 && (
        <div className="mb-2">
          <Tabs<BandId>
            options={available.map((id) => ({
              id,
              label: `${BAND_LABEL[id]} · ${detail.series[id]?.altM} m`,
            }))}
            value={band}
            onChange={setPicked}
          />
        </div>
      )}
      <p className="mb-2 min-h-8 text-xs text-slate-500">
        {hover === null
          ? 'Fond gris : passé corrigé par les relevés réels. Trait pointillé : maintenant. Touchez un graphique pour lire les valeurs.'
          : `${hourLabel(timeAt(series.start, hover))}${layer ? ` · ${CLOUD_LAYER_LABEL[layer].toLowerCase()}` : ''} · soleil ${series.sunPct[hover]} %`}
      </p>
      <div className="space-y-3">
        <TimeChart
          {...shared}
          title="Température"
          unit="°C"
          includeZero
          series={[
            {
              label: 'Température',
              color: SERIES.blue,
              values: series.tempC,
              kind: 'line',
            },
          ]}
        />
        <TimeChart
          {...shared}
          title="Chutes de neige"
          unit="cm par heure"
          series={[
            {
              label: 'Neige',
              color: SERIES.blue,
              values: series.snowCm,
              kind: 'bar',
            },
          ]}
        />
        {hasRain && (
          <TimeChart
            {...shared}
            title="Pluie"
            unit="mm par heure"
            series={[
              {
                label: 'Pluie',
                color: SERIES.orange,
                values: series.rainMm,
                kind: 'bar',
              },
            ]}
          />
        )}
        {hasDepth && (
          <TimeChart
            {...shared}
            title="Neige au sol estimée"
            unit="cm"
            includeZero
            series={[
              {
                label: 'Totale',
                color: SERIES.blue,
                values: series.depthCm,
                kind: 'line',
              },
              {
                label: 'Fraîche',
                color: SERIES.aqua,
                values: series.powderCm,
                kind: 'line',
              },
            ]}
          />
        )}
        <TimeChart
          {...shared}
          title="Vent"
          unit="km/h"
          includeZero
          series={[
            {
              label: 'Moyen',
              color: SERIES.blue,
              values: series.windKmh,
              kind: 'line',
            },
            {
              label: 'Rafales',
              color: SERIES.orange,
              values: series.gustKmh,
              kind: 'line',
            },
          ]}
        />
      </div>
    </Card>
  );
};

const PostTable = ({ post }: { post: PostDetail }) => (
  <div className="overflow-x-auto">
    <p className="mb-1 text-xs font-medium text-slate-900">
      {post.name} · {post.altM} m
    </p>
    <table className="w-full text-left text-xs tabular-nums text-slate-700">
      <thead className="text-slate-500">
        <tr>
          <th className="py-1 pr-2 font-normal">Jour</th>
          <th className="py-1 pr-2 font-normal">Min / max</th>
          <th className="py-1 pr-2 font-normal">Précip.</th>
          <th className="py-1 pr-2 font-normal">Rafales</th>
          <th className="py-1 font-normal">Neige au sol</th>
        </tr>
      </thead>
      <tbody>
        {post.days.map((day) => (
          <tr key={day.date} className="border-t border-slate-100">
            <td className="py-1 pr-2">{shortDay(day.date)}</td>
            <td className="py-1 pr-2">
              {day.tMinC === undefined || day.tMaxC === undefined
                ? '–'
                : `${formatTemp(day.tMinC)} / ${formatTemp(day.tMaxC)}`}
            </td>
            <td className="py-1 pr-2">
              {day.precipMm === undefined ? '–' : `${day.precipMm} mm`}
            </td>
            <td className="py-1 pr-2">
              {day.gustMaxKmh === undefined ? '–' : `${day.gustMaxKmh} km/h`}
            </td>
            <td className="py-1">
              {day.snowDepthCm === undefined ? '–' : `${day.snowDepthCm} cm`}
              {day.freshCm !== undefined && day.freshCm >= 2 && (
                <span className="font-semibold text-sky-700">
                  {' '}
                  +{day.freshCm}
                </span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const HistoryCard = ({ detail }: { detail: StationDetail }) => (
  <Card title="Derniers jours">
    <ul className="divide-y divide-slate-100">
      {detail.history.map((day) => {
        const band = bandFor(day);
        if (!band) return null;
        return (
          <li key={day.date} className="flex items-center gap-3 py-2">
            <SkyIcon kind={skyOf(band)} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-900">
                {formatDay(day.date)} · {SURFACE_LABEL[band.surface]}
              </p>
              <Conditions band={band} showSky={false} />
              <p className="text-xs text-slate-500">
                +{Math.round(band.snow24hCm + band.snowDayCm)} cm de neige
                {band.rainDayMm >= 0.5 && ` · pluie ${band.rainDayMm} mm`} ·
                nuit {formatTemp(band.tMinNightC)} · rafales {band.gustMaxKmh}{' '}
                km/h
              </p>
            </div>
          </li>
        );
      })}
    </ul>
    {detail.posts.length > 0 && (
      <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
        <p className="text-xs text-slate-500">
          Relevés réels des postes Météo-France voisins :
        </p>
        {detail.posts.map((post) => (
          <PostTable key={post.name} post={post} />
        ))}
      </div>
    )}
  </Card>
);

const RISK_LABEL = ['', 'faible', 'limité', 'marqué', 'fort', 'très fort'];

/** Bulletin du prévisionniste nivologue de Météo-France pour le massif. */
const MassifCard = ({
  bulletin,
  today,
}: {
  bulletin: MassifBulletin;
  today: string;
}) => {
  const { risk } = bulletin;
  const upcoming = bulletin.weather.filter(
    (step) => step.time.slice(0, 10) >= today,
  );
  return (
    <Card title={`Massif ${bulletin.massif} · bulletin Météo-France`}>
      <p className="text-xs text-slate-500">
        Rédigé par un prévisionniste le{' '}
        {formatDay(bulletin.issuedAt.slice(0, 10)).toLowerCase()}, pour le{' '}
        {formatDay(bulletin.validDate).toLowerCase()}.
      </p>
      <p className="mt-2">
        <span className="font-medium">
          Risque d’avalanche {risk.max}/5 ({RISK_LABEL[risk.max]})
        </span>
        {risk.high !== undefined &&
          ` : ${risk.low} sous ${risk.splitAltM} m, ${risk.high} au-dessus`}
        {bulletin.nextDay && ` · lendemain ${bulletin.nextDay.max}/5`}
      </p>
      {bulletin.quality && (
        <p className="mt-2 text-slate-700">
          <span className="font-medium">Qualité de la neige.</span>{' '}
          {bulletin.quality}
        </p>
      )}
      {bulletin.summary && (
        <p className="mt-2 whitespace-pre-line text-xs text-slate-600">
          {bulletin.summary}
        </p>
      )}
      <ul className="mt-2 space-y-1 text-xs text-slate-700">
        {bulletin.snowLine && (
          <li>
            Enneigement skiable dès {bulletin.snowLine.northM ?? '?'} m au nord,{' '}
            {bulletin.snowLine.southM ?? '?'} m au sud.
          </li>
        )}
        {bulletin.depths.length > 0 && (
          <li>
            Neige au sol (nord / sud) :{' '}
            {bulletin.depths
              .map(
                (level) =>
                  `${level.altM} m : ${level.northCm} / ${level.southCm} cm`,
              )
              .join(' · ')}
          </li>
        )}
        {bulletin.fresh.length > 0 && (
          <li>
            Neige fraîche à {bulletin.freshAltM ?? 1800} m :{' '}
            {bulletin.fresh
              .slice(-4)
              .map(
                (day) =>
                  `${shortDay(day.date)} ${day.minCm === day.maxCm ? day.maxCm : `${day.minCm}–${day.maxCm}`} cm`,
              )
              .join(' · ')}
          </li>
        )}
        {upcoming.map((step) => (
          <li key={step.time}>
            {hourLabel(step.time)} : iso 0° {step.iso0M ?? '?'} m
            {step.rainSnowLimitM !== undefined &&
              ` · pluie-neige ${step.rainSnowLimitM} m`}
            {step.seaOfCloudsM !== undefined &&
              ` · mer de nuages ${step.seaOfCloudsM} m`}
            {step.windKmh !== undefined &&
              ` · vent ${step.windKmh} km/h à ${step.windAltM} m`}
          </li>
        ))}
      </ul>
    </Card>
  );
};

const LEVEL_LABEL: Record<SlopeLevel, string> = {
  green: 'vertes',
  blue: 'bleues',
  red: 'rouges',
  black: 'noires',
};

const STATUS_LABEL: Record<
  NonNullable<StationObservation['status']>,
  string
> = {
  open: 'Ouvert',
  partial: 'Partiellement ouvert',
  closed: 'Fermé',
};
const STATUS_STYLE: Record<
  NonNullable<StationObservation['status']>,
  string
> = {
  open: 'bg-emerald-50 text-emerald-800',
  partial: 'bg-amber-50 text-amber-800',
  closed: 'bg-slate-100 text-slate-700',
};

const EUROS = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const formatKm = (km: number): string =>
  `${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;

const FactLink = ({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) => (
  <a href={href} target="_blank" rel="noreferrer" className="underline">
    {children}
  </a>
);

/** Fiche de la station : domaine, fond, forfaits, plan et repères. */
const FactsCard = ({ facts }: { facts: StationFacts }) => {
  const { nordic, pass, linked, skiableDays, skiSchool } = facts;
  const domain = [
    facts.slopesKm !== undefined && `${formatKm(facts.slopesKm)} de pistes`,
    facts.lifts !== undefined && `${facts.lifts} remontées`,
    linked && `${linked.name} : ${formatKm(linked.km)}`,
  ].filter(Boolean);
  return (
    <Card title="La station">
      <ul className="space-y-1.5 text-sm text-slate-700">
        {domain.length > 0 && (
          <li>
            <span className="font-medium text-slate-900">Alpin</span> :{' '}
            {domain.join(' · ')}
          </li>
        )}
        {nordic && (
          <li>
            <span className="font-medium text-slate-900">Fond</span> :{' '}
            {[
              nordic.km !== undefined && formatKm(nordic.km),
              nordic.trails !== undefined && `${nordic.trails} itinéraires`,
              nordic.longest &&
                `les plus longs : ${nordic.longest
                  .map((trail) => `${trail.name} (${formatKm(trail.km)})`)
                  .join(', ')}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </li>
        )}
        {pass?.dayAdult !== undefined && (
          <li>
            <span className="font-medium text-slate-900">
              Forfait{pass.name ? ` ${pass.name}` : ''}
              {pass.season ? ` ${pass.season}` : ''}
            </span>{' '}
            : journée {EUROS.format(pass.dayAdult)}
            {pass.dayChild !== undefined &&
              ` (enfant ${EUROS.format(pass.dayChild)})`}
            {pass.sixDaysAdult !== undefined &&
              ` · 6 jours ${EUROS.format(pass.sixDaysAdult)}`}
            {pass.url && (
              <>
                {' '}
                · <FactLink href={pass.url}>tarifs</FactLink>
              </>
            )}
          </li>
        )}
        {skiableDays && (
          <li>
            En moyenne{' '}
            <span className="font-medium text-slate-900">
              {skiableDays.mean} jours skiables
            </span>{' '}
            par hiver
            {skiableDays.post || skiableDays.period
              ? ` (${[skiableDays.post && `poste ${skiableDays.post}`, skiableDays.period].filter(Boolean).join(', ')})`
              : ''}
          </li>
        )}
        {(facts.trailMapUrl || skiSchool) && (
          <li className="flex flex-wrap gap-x-3">
            {facts.trailMapUrl && (
              <FactLink href={facts.trailMapUrl}>Plan des pistes</FactLink>
            )}
            {skiSchool &&
              (skiSchool.url ? (
                <FactLink href={skiSchool.url}>{skiSchool.name}</FactLink>
              ) : (
                <span>{skiSchool.name}</span>
              ))}
          </li>
        )}
      </ul>
      <p className="mt-2 text-xs text-slate-500">
        Source : {facts.source}
        {facts.sourceUrl && (
          <>
            {' '}
            (<FactLink href={facts.sourceUrl}>fiche skiradar.fr</FactLink>)
          </>
        )}
      </p>
    </Card>
  );
};

const ObservationCard = ({
  observation,
}: {
  observation: StationObservation;
}) => {
  const {
    avalancheRisk: risk,
    nordicSlopes: nordic,
    slopes,
    lifts,
  } = observation;
  const levels = observation.slopesByLevel;
  const lines = [
    observation.closed && 'domaine alpin fermé',
    observation.depthTopCm !== undefined &&
      `${observation.depthTopCm} cm à ${observation.altTopM} m`,
    observation.depthBottomCm !== undefined &&
      `${observation.depthBottomCm} cm à ${observation.altBottomM} m`,
    observation.snowLabel && `neige ${observation.snowLabel.toLowerCase()}`,
    slopes
      ? `${slopes.open} pistes ouvertes sur ${slopes.total}`
      : observation.openPct !== undefined &&
        !observation.closed &&
        `domaine ouvert à ${observation.openPct} %`,
    lifts && `${lifts.open} remontées sur ${lifts.total}`,
    observation.grooming &&
      `${observation.grooming.groomed} pistes damées sur ${observation.grooming.declared} déclarées`,
    nordic && `fond : ${nordic.open}/${nordic.total} pistes ouvertes`,
    observation.lastSnowfall &&
      `dernière chute le ${formatDay(observation.lastSnowfall).toLowerCase()}`,
    risk &&
      `avalanche ${risk.min === risk.max ? risk.max : `${risk.min}-${risk.max}`}/5`,
  ].filter(Boolean);
  return (
    <section className="rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">
      <p className="flex flex-wrap items-center gap-2 font-medium">
        Bulletin de la station · {formatDay(observation.date).toLowerCase()}
        {observation.status && (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[observation.status]}`}
          >
            {STATUS_LABEL[observation.status]}
          </span>
        )}
      </p>
      <p className="mt-1 text-slate-600">{lines.join(' · ')}</p>
      {levels && (
        <p className="mt-1 text-xs text-slate-600">
          {SLOPE_LEVELS.flatMap((level) => {
            const value = levels[level];
            return value
              ? [`${value.open}/${value.total} ${LEVEL_LABEL[level]}`]
              : [];
          }).join(' · ')}
        </p>
      )}
      <p className="mt-2 text-xs text-slate-500">
        Source : {observation.source}
        {observation.sourceUrl && (
          <>
            {' '}
            (
            <a
              href={observation.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              fiche skiradar.fr
            </a>
            )
          </>
        )}
      </p>
    </section>
  );
};

const DayBlock = ({ day }: { day: DayForecast }) => (
  <details className="group rounded-2xl bg-white ring-1 ring-slate-200">
    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{formatDay(day.date)}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Conditions band={bandFor(day)} />
        </div>
        <div className="mt-1">
          <ConfidenceTag confidence={day.confidence} />
        </div>
      </div>
      {PRACTICES.map((practice) => {
        const result = day.practices[practice];
        if (!result) return null;
        return (
          <div key={practice} className="flex flex-col items-center gap-1">
            <ScoreBadge score={result.score} />
            <span className="text-[10px] text-slate-500">
              {PRACTICE_SHORT[practice]}
            </span>
          </div>
        );
      })}
    </summary>
    <div className="space-y-2 px-4 pb-4">
      {BAND_ORDER.map((id) => {
        const band = day.bands[id];
        return band ? <BandLine key={id} id={id} band={band} /> : null;
      })}
      {PRACTICES.map((practice) => {
        const result = day.practices[practice];
        if (!result) return null;
        return (
          <div key={practice} className="text-xs text-slate-600">
            <p>
              <span className="font-medium text-slate-900">
                {PRACTICE_LABEL[practice]} {result.score}
              </span>{' '}
              · neige {result.snowScore} · météo {result.weatherScore}
            </p>
            <SlotStrip slots={day.slots} practice={practice} />
            {result.warnings.map((warning) => (
              <p key={warning} className="text-amber-800">
                {warning}
              </p>
            ))}
          </div>
        );
      })}
    </div>
  </details>
);

const VIEWS: { id: StationView; label: string }[] = [
  { id: 'maintenant', label: 'Maintenant' },
  { id: 'passe', label: 'Derniers jours' },
  { id: 'evolution', label: 'Évolution' },
  { id: 'avenir', label: 'Jours à venir' },
];

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">
    {children}
  </p>
);

/** Meilleur jour à venir pour chaque pratique de la station. */
const BestDays = ({ days }: { days: DayForecast[] }) => {
  const best = PRACTICES.flatMap((practice) => {
    const [top] = days
      .flatMap((day) => {
        const result = day.practices[practice];
        return result ? [{ day, result }] : [];
      })
      .sort(
        (a, b) =>
          b.result.score - a.result.score ||
          a.day.date.localeCompare(b.day.date),
      );
    return top ? [{ practice, ...top }] : [];
  });
  if (best.length === 0) return null;
  return (
    <Card title="Meilleurs jours">
      <ul className="space-y-2">
        {best.map(({ practice, day, result }) => (
          <li key={practice} className="flex items-center gap-3">
            <ScoreBadge score={result.score} />
            <div className="min-w-0 text-sm">
              <p className="font-medium">
                {PRACTICE_LABEL[practice]} · {formatDay(day.date).toLowerCase()}
              </p>
              <p className="truncate text-xs text-slate-500">
                {result.reasons.join(' · ')}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
};

export const StationPage = () => {
  const { id } = useParams({ from: '/station/$id' });
  const { v: view = 'maintenant' } = useSearch({ from: '/station/$id' });
  const navigate = useNavigate();
  const { data: forecast, isPending } = useForecast();
  const { data: detail } = useStationDetail(id);
  const { origin } = usePrefs();
  const station = STATIONS_BY_ID[id];
  const title = station?.name ?? 'Station inconnue';

  if (!forecast) return <Loading isPending={isPending} title={title} />;

  const stationForecast = forecast.stations.find(
    (item) => item.stationId === id,
  );
  const days = stationForecast?.days;
  const notIntegrated = !days || days.length === 0;
  return (
    <Page title={title} back forecast={forecast} wide>
      {station && (
        <Card>
          <p className="font-medium">
            {station.massif} · {station.alt.low}–{station.alt.high} m
          </p>
          <p className="mt-1 text-slate-600">{station.note}</p>
          {origin.min[station.id] !== undefined && (
            <p className="mt-2 text-xs text-slate-500">
              Depuis {origin.name} :{' '}
              {formatDrive(origin.min[station.id] as number)}
            </p>
          )}
          <Links station={station} />
        </Card>
      )}
      <Tabs<StationView>
        options={VIEWS}
        value={view}
        onChange={(next) =>
          void navigate({
            to: '/station/$id',
            params: { id },
            search: next === 'maintenant' ? {} : { v: next },
            replace: true,
          })
        }
      />

      {view === 'maintenant' && (
        <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
          <div className="space-y-3">
            {stationForecast?.observation && (
              <ObservationCard observation={stationForecast.observation} />
            )}
            {stationForecast?.depthSource === 'posts' && (
              <p className="px-1 text-xs text-amber-800">
                Le bulletin de la station ne donne pas de hauteur de neige :
                elle est estimée d’après les postes de mesure voisins.
              </p>
            )}
            {stationForecast?.depthSource === 'massif' && (
              <p className="px-1 text-xs text-amber-800">
                Le bulletin de la station ne donne pas de hauteur de neige :
                elle vient du bulletin Météo-France du massif.
              </p>
            )}
            {detail?.facts && <FactsCard facts={detail.facts} />}
            {detail && <NowCard detail={detail} />}
          </div>
          {detail?.massif && (
            <MassifCard bulletin={detail.massif} today={forecast.today} />
          )}
        </div>
      )}

      {view === 'passe' &&
        (detail && detail.history.length > 0 ? (
          <HistoryCard detail={detail} />
        ) : (
          <Empty>Pas encore d’historique pour cette station.</Empty>
        ))}

      {view === 'evolution' &&
        (detail ? (
          <SeriesCharts detail={detail} />
        ) : (
          <Empty>Pas encore de séries horaires pour cette station.</Empty>
        ))}

      {view === 'avenir' &&
        (notIntegrated ? (
          <Empty>Cette station n’est pas encore intégrée.</Empty>
        ) : (
          <>
            <BestDays days={days} />
            <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
              {days.map((day) => (
                <DayBlock key={day.date} day={day} />
              ))}
            </div>
          </>
        ))}
    </Page>
  );
};
