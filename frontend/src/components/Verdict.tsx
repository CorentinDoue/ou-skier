import {
  PRACTICES,
  PRACTICE_SHORT,
  type DayForecast,
  type Practice,
  type Station,
  type StationForecast,
} from '@ou-skier/shared';
import { Link } from '@tanstack/react-router';
import type { CSSProperties } from 'react';
import { capitalize, formatDrive, lineSafe } from '../format';
import {
  SLOT_SPOKEN,
  bestSlot,
  formatWindow,
  momentSearch,
  whenLabel,
  type When,
} from '../moment';
import { openingOf } from '../opening';
import { usePrefs } from '../prefs';
import type { StationView } from '../router';
import { scoreBand } from '../scoreColor';
import { warningsOf } from '../warnings';
import { whyOf } from '../why';
import { DirectionsLink } from './DirectionsLink';
import { ChevronIcon, ExternalIcon } from './icons';
import { PlanButton } from './PlanButton';
import { AvalancheLabel, ConfidenceTag, ScoreBadge, Warnings } from './ui';

/** L'orange plein est réservé au risque d'avalanche, affiché juste à côté. */
const OPENING_BADGE = {
  open: 'badge-success',
  partial: 'badge-soft badge-warning border-warning text-base-content',
  closed: 'badge-neutral',
} as const;

/** Liens vers d'autres sites : les webcams en vue, le reste dans un menu. */
const StationLinks = ({ station }: { station: Station }) => {
  const { links, skipassSlug } = station;
  const more = [
    links && { href: links.site, label: 'Site de la station' },
    links?.meteoFrance && {
      href: links.meteoFrance,
      label: 'Météo-France montagne',
    },
    skipassSlug && {
      href: `https://www.skipass.com/neige/${skipassSlug}.html`,
      label: 'Bulletin Skipass',
    },
    skipassSlug && {
      href: `https://www.skipass.com/meteo/${skipassSlug}.html`,
      label: 'Météo Skipass',
    },
  ].filter((item) => typeof item === 'object');
  if (!links?.webcams && more.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {links?.webcams && (
        <a
          href={links.webcams}
          target="_blank"
          rel="noreferrer"
          className="btn btn-outline"
        >
          Webcams <ExternalIcon />
        </a>
      )}
      {more.length > 0 && (
        <>
          {/* Menu natif du navigateur : Échap et un clic ailleurs le ferment. */}
          <button
            type="button"
            popoverTarget="plus-de-liens"
            className="btn"
            style={{ anchorName: '--plus-de-liens' } as CSSProperties}
          >
            Plus de liens <ChevronIcon size={16} />
          </button>
          <ul
            id="plus-de-liens"
            popover="auto"
            className="dropdown menu w-60 rounded-box bg-base-100 p-2 shadow-float"
            style={{ positionAnchor: '--plus-de-liens' } as CSSProperties}
          >
            {more.map(({ href, label }) => (
              <li key={href}>
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-11 items-center"
                >
                  {label} <ExternalIcon />
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

/**
 * Ce qu'il faut savoir avant d'y aller, au même moment que la page d'où l'on
 * vient : les notes, la route, l'ouverture, l'avalanche, les avertissements.
 */
export const Verdict = ({
  station,
  stationForecast,
  when,
  day,
  view,
  today,
  now,
}: {
  station: Station;
  stationForecast: StationForecast;
  when: When;
  /** Prévision de la station à ce moment (voir `stationMoment`) */
  day: DayForecast | undefined;
  /** Onglet ouvert, gardé en changeant de créneau */
  view: StationView;
  today: string;
  now: Date;
}) => {
  const { origin, practice: preferred } = usePrefs();
  const offered = PRACTICES.filter((id) => station.practices.includes(id));
  const scoreOf = (id: Practice): number => day?.practices[id]?.score ?? -1;
  const main =
    offered.find((id) => id === preferred) ??
    [...offered].sort((a, b) => scoreOf(b) - scoreOf(a))[0];
  if (!main) return null;
  const others = offered.filter((id) => id !== main);
  const result = day?.practices[main];
  const drive = origin.min[station.id];
  const via = origin.via?.[station.id];
  const opening = openingOf(stationForecast.observation, when.date, today);
  const alpine = offered.some((id) => id !== 'nordic');
  // Fermé, cela doit sauter aux yeux ; sauf sur un site de fond, qui n'en
  // dépend pas.
  const closed = opening?.status === 'closed' && alpine;
  // Le plus fort risque des tranches de la station, et la plus haute où il
  // vaut : le bulletin du massif peut en annoncer un autre au-dessus.
  const riskBand = Object.values(day?.bands ?? {})
    .filter((band) => band.avalancheRisk !== undefined)
    .sort(
      (a, b) =>
        (b.avalancheRisk ?? 0) - (a.avalancheRisk ?? 0) || b.altM - a.altM,
    )[0];
  const risk = riskBand?.avalancheRisk ?? 0;
  const whole = stationForecast.days.find((item) => item.date === when.date);
  const best = bestSlot(whole, main, now);
  const warnings = day ? warningsOf(day, [main, ...others]) : [];
  return (
    <section className="card bg-base-100 shadow-card">
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="card-heading">
            {capitalize(whenLabel(when.date, when.slot, today))}
            {when.window && (
              <span className="font-normal text-base-content/70">
                {' '}
                · {formatWindow(when.window)}
              </span>
            )}
          </h2>
          {day && <ConfidenceTag confidence={day.confidence} />}
        </div>
        {closed && (
          <p className="alert alert-error px-3 py-2 font-semibold">
            {opening.label}
          </p>
        )}
        {/* Sur grand écran, deux colonnes : les faits à gauche, ce qui les
            explique à droite. L'ordre de lecture reste celui du téléphone. */}
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-x-8 lg:space-y-0">
          <div className="space-y-3">
            {day ? (
              // Écran très étroit ou texte agrandi : les autres notes passent dessous.
              <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-start lg:gap-x-12">
                <div className="flex items-center gap-3">
                  <ScoreBadge
                    score={result?.score}
                    size="xl"
                    why={whyOf(station, main, day, when)}
                  />
                  <p className="leading-tight">
                    <span className="block text-lg font-bold font-stretch-88%">
                      {capitalize(PRACTICE_SHORT[main])}
                    </span>
                    {result && (
                      <span aria-hidden className="text-sm">
                        {scoreBand(result.score).label}
                      </span>
                    )}
                  </p>
                </div>
                {others.length > 0 && (
                  <ul className="flex gap-4">
                    {others.map((id) => (
                      <li key={id} className="flex flex-col items-center gap-1">
                        <ScoreBadge
                          score={day.practices[id]?.score}
                          size="lg"
                          why={whyOf(station, id, day, when)}
                        />
                        <span className="text-xs">
                          {capitalize(PRACTICE_SHORT[id])}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p>Pas encore de prévision pour ce moment.</p>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <p>
                {drive === undefined ? (
                  `Pas d’itinéraire connu depuis ${origin.name}`
                ) : drive === 0 ? (
                  'Sur place'
                ) : (
                  <>
                    <span className="font-semibold">{formatDrive(drive)}</span>{' '}
                    de route depuis {origin.name}
                    {via && `, par ${via}`}
                  </>
                )}
              </p>
              {risk > 0 && <AvalancheLabel risk={risk} altM={riskBand?.altM} />}
              {/* Hauteur libre : daté, le relevé passe sur deux lignes au téléphone. */}
              {opening && !closed && (
                <span
                  className={`badge h-auto min-h-6 py-px font-semibold ${OPENING_BADGE[opening.status]}`}
                >
                  {opening.label}
                </span>
              )}
            </div>
            {best &&
              (best.slot === when.slot ? (
                <p className="text-sm">
                  C’est le meilleur créneau{' '}
                  {best.remaining ? 'restant' : 'de la journée'} en{' '}
                  {PRACTICE_SHORT[main]}.
                </p>
              ) : (
                <Link
                  to="/station/$id"
                  params={{ id: station.id }}
                  search={{
                    ...momentSearch({ date: when.date, slot: best.slot }),
                    ...(view === 'maintenant' ? {} : { v: view }),
                  }}
                  replace
                  resetScroll={false}
                  className="tile flex min-h-11 items-center justify-between gap-3 px-3 py-1.5 text-sm hover:bg-base-300"
                >
                  <span>
                    Meilleur créneau {best.remaining && 'restant '}en{' '}
                    {PRACTICE_SHORT[main]}&nbsp;:{' '}
                    <span className="font-semibold whitespace-nowrap">
                      {SLOT_SPOKEN[best.slot]}, {formatWindow(best.window)}
                    </span>
                  </span>
                  <ScoreBadge
                    score={best.score}
                    uncertain={best.uncertain}
                    size="sm"
                  />
                </Link>
              ))}
            <div className="flex flex-wrap gap-2 empty:hidden">
              {result && (
                <PlanButton
                  station={station}
                  practice={main}
                  when={when}
                  className="btn-primary"
                />
              )}
              <DirectionsLink station={station} className="btn btn-outline" />
            </div>
          </div>
          <div className="space-y-3">
            {result && result.reasons.length > 0 && (
              <p className="text-sm">{lineSafe(result.reasons.join(' · '))}</p>
            )}
            <Warnings
              warnings={warnings.map((warning) => warning.text)}
              scope={(text) => {
                const practices =
                  warnings.find((warning) => warning.text === text)
                    ?.practices ?? [];
                return practices.length === offered.length
                  ? undefined
                  : capitalize(
                      practices.map((id) => PRACTICE_SHORT[id]).join(', '),
                    );
              }}
            />
            <StationLinks station={station} />
          </div>
        </div>
      </div>
      <details className="collapse collapse-arrow rounded-t-none border-t border-base-300">
        <summary className="collapse-title min-h-0 px-4 py-3 text-sm font-medium">
          À propos de la station
        </summary>
        <div className="collapse-content space-y-1 px-4 text-sm">
          <p className="font-medium">
            {station.massif} · {station.alt.low}–{station.alt.high} m
          </p>
          <p>{station.note}</p>
        </div>
      </details>
    </section>
  );
};
