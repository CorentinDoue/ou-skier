import { parisDate, skyOf } from '@ou-skier/shared';
import { Link } from '@tanstack/react-router';
import { useId, useLayoutEffect, useRef, type PointerEvent } from 'react';
import { CREST_HEIGHT, crestPaths, type CrestMoment } from '../crest';
import { capitalize } from '../format';
import {
  SLOT_SHORT,
  dayLabel,
  isPast,
  isWeekend,
  hoursOf,
  momentName,
  momentSearch,
  type Moment,
  type When,
} from '../moment';
import { parseRankingSort } from '../ranking';
import { bandFor, whyOf } from '../why';
import { useDialogs } from './dialogs';
import { SkyIcon } from './icons';
import { ScoreBadge } from './ui';
import { isUncertain } from '../warnings';

/**
 * Pages qui partagent la frise, et ses paramètres d'adresse. Le classement
 * porte son jour dans le chemin (`/jour/…`).
 */
export type MomentPage = '/' | '/carte' | '/stations' | '/jour/$date';

/** Moment de la frise, avec sa recommandation quand la page en a une. */
type StripMoment = When & { plan?: Moment['plan'] };

/** Largeurs des cases (px), comme `moment-slot` et `moment-day` (index.css). */
const SLOT_WIDTH = 52;
const DAY_WIDTH = 56;

/** Relief des notes, derrière les cases. Un décor : les notes sont écrites dessus. */
const Crest = ({ moments }: { moments: CrestMoment[] }) => {
  const passed = useId();
  const crest = crestPaths(moments);
  if (!crest) return null;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${crest.width} ${CREST_HEIGHT}`}
      className="moment-crest"
      // En rem, comme les cases : le relief les suit si le texte est agrandi.
      style={{ width: `${crest.width / 16}rem` }}
    >
      <linearGradient id={passed} x1="0" y1="0" x2="0" y2="1">
        <stop offset=".35" stopColor="var(--color-crest-past)" />
        <stop offset="1" stopColor="var(--color-base-200)" />
      </linearGradient>
      <path fill="var(--color-base-200)" d={crest.snow} />
      {crest.past && <path fill={`url(#${passed})`} d={crest.past} />}
      <path fill="var(--color-crest-shade)" d={crest.shade} />
    </svg>
  );
};

/**
 * Case de la frise : toute la case choisit le moment, sa note comprise. Sans
 * recommandation (liste des stations, où chaque station a déjà son ciel et sa
 * note), la case ne montre que le moment.
 */
const MomentCell = ({
  page,
  moment,
  name,
  selected,
  now,
}: {
  page: MomentPage;
  moment: StripMoment;
  name: string;
  selected: boolean;
  now: Date;
}) => {
  const { window, plan } = moment;
  const best = plan?.best;
  const { showTip, hideTip } = useDialogs();
  // À la souris, la note de la case se résume dans une bulle ; le clic, lui,
  // choisit le moment, dont la recommandation dit tout juste en dessous.
  const why = best && whyOf(best.station, best.practice, best.day, moment);
  const hover = why && {
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'mouse') {
        showTip(
          why,
          event.currentTarget,
          `${best.station.name} · cliquez pour choisir ce moment`,
        );
      }
    },
    onPointerLeave: hideTip,
  };
  const band = best && bandFor(best.day, best.practice);
  const hours = hoursOf(window);
  const past = isPast(moment, now);
  // Passé : en retrait, mais on peut encore le regarder.
  const className = `moment ${window ? 'moment-slot' : 'moment-day'} ${
    past && !selected ? 'moment-past' : ''
  }`;
  const content = (
    <>
      <span className="sr-only">{momentName(moment, now)}</span>
      <span aria-hidden className="contents">
        <span>{name}</span>
        {plan && (
          <span className="moment-sky">
            {band && <SkyIcon kind={skyOf(band, hours)} size={22} />}
          </span>
        )}
        {plan && (
          <ScoreBadge
            score={best?.result.score}
            uncertain={isUncertain(best?.result)}
            size="sm"
          />
        )}
      </span>
    </>
  );
  const common = {
    replace: true,
    resetScroll: false,
    'aria-current': selected ? ('true' as const) : undefined,
    onClick: hideTip,
    ...hover,
    className,
  };
  // Le classement garde sa discipline et son tri ; le jour est dans le chemin.
  if (page === '/jour/$date') {
    return (
      <Link
        to="/jour/$date"
        params={{ date: moment.date }}
        search={(previous) => ({
          p: previous.p,
          tri: parseRankingSort(previous.tri),
          c: moment.slot,
        })}
        {...common}
      >
        {content}
      </Link>
    );
  }
  return (
    <Link
      to={page}
      // La liste des stations garde sa recherche et son tri.
      search={(previous) => ({
        ...(page === '/stations' ? previous : {}),
        c: undefined,
        ...momentSearch(moment),
      })}
      activeOptions={{ exact: true }}
      {...common}
    >
      {content}
    </Link>
  );
};

/** Jours côte à côte sous un même intitulé. */
interface Group {
  caption: string;
  weekend: boolean;
  days: StripMoment[][];
}

/**
 * Un groupe par jour détaillé, un par week-end ; les autres jours se suivent
 * sans intitulé.
 */
const groupDays = (days: StripMoment[][], today: string): Group[] => {
  const groups: Group[] = [];
  for (const moments of days) {
    const first = moments[0];
    if (!first) continue;
    const weekend = isWeekend(first.date);
    if (first.slot !== undefined) {
      const caption = `${capitalize(dayLabel(first.date, today))}${weekend ? ' · week-end' : ''}`;
      groups.push({ caption, weekend, days: [moments] });
      continue;
    }
    const last = groups[groups.length - 1];
    if (
      last &&
      last.weekend === weekend &&
      last.days[0]?.[0]?.slot === undefined
    ) {
      last.days.push(moments);
    } else {
      groups.push({
        caption: weekend ? 'Week-end' : '',
        weekend,
        days: [moments],
      });
    }
  }
  return groups;
};

/**
 * Frise des moments, commune aux recommandations et à la carte : trois cases
 * (matin, midi, après-midi) pour les jours détaillés, puis une par jour. Avec
 * des notes, leur relief ferme le ciel de la page : la crête.
 */
export const MomentStrip = ({
  page,
  days,
  selected,
  now,
}: {
  page: MomentPage;
  days: StripMoment[][];
  /** Rien de choisi : un jour sans prévision, sur le classement */
  selected: When | undefined;
  now: Date;
}) => {
  const strip = useRef<HTMLElement>(null);
  // Amène la case choisie à l'écran, dans la frise seulement : la page ne
  // bouge pas. Une case déjà visible reste où elle est.
  useLayoutEffect(() => {
    const frame = strip.current;
    const cell = frame?.querySelector('[aria-current]');
    if (!frame || !cell) return;
    const outer = frame.getBoundingClientRect();
    const inner = cell.getBoundingClientRect();
    if (inner.left >= outer.left && inner.right <= outer.right) return;
    frame.scrollLeft +=
      inner.left + inner.width / 2 - (outer.left + outer.width / 2);
  }, [selected?.date, selected?.slot]);
  const today = parisDate(now);
  const moments = days.flat();
  const scored = moments.some((moment) => moment.plan);
  return (
    <nav
      ref={strip}
      aria-label="Moment"
      className={`moment-strip ${scored ? '' : 'moment-strip-plain'}`}
    >
      <div className="moment-range">
        <div className="relative flex items-end">
          {scored && (
            <Crest
              moments={moments.map((moment) => ({
                width: moment.slot === undefined ? DAY_WIDTH : SLOT_WIDTH,
                score: moment.plan?.best?.result.score,
                past: isPast(moment, now),
              }))}
            />
          )}
          {groupDays(days, today).map((group) => (
            <div
              key={group.days[0]?.[0]?.date}
              className={`moment-group ${group.weekend ? 'moment-weekend' : ''}`}
            >
              {group.caption && (
                <span aria-hidden className="moment-caption">
                  {group.caption}
                </span>
              )}
              <div className="flex">
                {group.days.flat().map((moment) => (
                  <MomentCell
                    key={`${moment.date}-${moment.slot}`}
                    page={page}
                    moment={moment}
                    name={
                      moment.slot === undefined
                        ? capitalize(dayLabel(moment.date, today))
                        : (SLOT_SHORT[moment.slot] ?? '')
                    }
                    selected={
                      moment.date === selected?.date &&
                      moment.slot === selected.slot
                    }
                    now={now}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
};
