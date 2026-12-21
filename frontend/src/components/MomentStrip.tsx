import { parisDate, skyOf } from '@ou-skier/shared';
import { Link } from '@tanstack/react-router';
import { useLayoutEffect, useRef, type PointerEvent } from 'react';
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
import { bandFor, whyOf } from '../why';
import { useDialogs } from './dialogs';
import { SkyIcon } from './icons';
import { ScoreBadge } from './ui';

/** Pages qui partagent la frise, et ses paramètres d'adresse. */
export type MomentPage = '/' | '/carte' | '/stations';

/** Moment de la frise, avec sa recommandation quand la page en a une. */
type StripMoment = When & { plan?: Moment['plan'] };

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
  const className = `flex shrink-0 flex-col items-center gap-1 rounded-xl border py-1.5 text-xs tabular-nums ${
    window ? 'w-12' : 'w-14'
  } ${
    selected
      ? 'border-primary bg-primary text-primary-content'
      : past
        ? 'cursor-not-allowed border-dashed border-base-300 bg-base-200 opacity-50'
        : 'border-base-300 bg-base-100 transition-colors hover:border-primary'
  }`;
  const content = (
    <>
      <span className="sr-only">{momentName(moment, now)}</span>
      <span aria-hidden className="contents">
        <span className={window ? '' : 'font-semibold'}>{name}</span>
        {plan &&
          (band ? (
            <SkyIcon kind={skyOf(band, hours)} size={22} />
          ) : (
            <span className="h-[22px]" />
          ))}
        {plan && <ScoreBadge score={best?.result.score} size="sm" />}
      </span>
    </>
  );
  // Un créneau passé reste visible, mais n'est plus un choix.
  return past ? (
    <span
      role="link"
      aria-disabled="true"
      aria-current={selected ? 'true' : undefined}
      className={className}
    >
      {content}
    </span>
  ) : (
    <Link
      to={page}
      // La liste des stations garde sa recherche et son tri.
      search={(previous) => ({
        ...(page === '/stations' ? previous : {}),
        c: undefined,
        ...momentSearch(moment),
      })}
      replace
      resetScroll={false}
      activeOptions={{ exact: true }}
      aria-current={selected ? 'true' : undefined}
      onClick={hideTip}
      {...hover}
      className={`${className} focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary`}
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
      const caption = `${dayLabel(first.date, today)}${weekend ? ' · week-end' : ''}`;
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
 * (matin, midi, après-midi) pour les jours détaillés, puis une par jour.
 */
export const MomentStrip = ({
  page,
  days,
  selected,
  now,
}: {
  page: MomentPage;
  days: StripMoment[][];
  selected: When;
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
  }, [selected.date, selected.slot]);
  const today = parisDate(now);
  return (
    <nav
      ref={strip}
      aria-label="Moment"
      // En position relative : les textes pour lecteurs d'écran, hors du flux,
      // restent dans la frise au lieu d'élargir la page.
      className="relative -mx-4 flex shrink-0 items-end gap-1 overflow-x-auto px-3 pb-1"
    >
      {groupDays(days, today).map((group) => (
        <div
          key={group.days[0]?.[0]?.date}
          className={`flex shrink-0 flex-col gap-0.5 rounded-xl px-1 pb-1 pt-0.5 ${group.weekend ? 'bg-secondary/15' : ''}`}
        >
          {group.caption && (
            <span
              aria-hidden
              className="text-center text-xs font-semibold whitespace-nowrap"
            >
              {group.caption}
            </span>
          )}
          <div className="flex gap-1">
            {group.days.flat().map((moment) => (
              <MomentCell
                key={`${moment.date}-${moment.slot}`}
                page={page}
                moment={moment}
                name={
                  moment.slot === undefined
                    ? dayLabel(moment.date, today)
                    : (SLOT_SHORT[moment.slot] ?? '')
                }
                selected={
                  moment.date === selected.date && moment.slot === selected.slot
                }
                now={now}
              />
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
};
