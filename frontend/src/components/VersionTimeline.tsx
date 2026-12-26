import { Link, useLocation } from '@tanstack/react-router';
import { useLayoutEffect, useRef } from 'react';
import { useArchive, useVersionSwitch } from '../data';
import { formatDay } from '../format';
import { useReplayed, useVersionTimeline } from '../hooks';
import { versionDays, versionLabel, versionTimeline } from '../replay';
import { BackIcon, ChevronIcon, ClockIcon, CloseIcon } from './icons';

/** Sous la barre du haut, sur une ligne : la version que l'on revoit. */
export const ReplayBanner = ({ width }: { width: string }) => {
  const replayed = useReplayed();
  const timeline = useVersionTimeline();
  const { pathname, href } = useLocation();
  const { switchTo, pending } = useVersionSwitch();
  if (!replayed) return null;
  const action = 'link min-h-8 shrink-0 font-semibold text-primary';
  return (
    <div className="border-b border-warning bg-[color-mix(in_oklab,var(--color-warning)_18%,white)] text-xs text-base-content">
      <div
        role="status"
        className={`mx-auto flex min-h-8 items-center gap-x-3 px-4 ${width}`}
      >
        <p className="flex min-w-0 flex-1 items-center gap-1.5">
          <ClockIcon />
          <span className="truncate">
            <span className="max-sm:sr-only">Prévisions passées : </span>
            <span className="font-semibold">{versionLabel(replayed)}</span>
          </span>
        </p>
        {!timeline && (
          <button
            type="button"
            onClick={() => versionTimeline.set(true)}
            className={`${action} hidden lg:block`}
          >
            Changer
          </button>
        )}
        {pathname !== '/archives' && (
          <Link
            to="/archives"
            search={{ de: href }}
            className={`${action} inline-flex items-center lg:hidden`}
          >
            Changer
          </Link>
        )}
        <button
          type="button"
          disabled={pending !== undefined}
          onClick={() => void switchTo(undefined)}
          className={action}
        >
          Revenir au présent
        </button>
      </div>
    </div>
  );
};

/**
 * Frise des versions passées, en bas de chaque page sur grand écran : passer de
 * l'une à l'autre ne quitte pas la page. Sur téléphone, la page Archives.
 */
export const VersionTimeline = () => {
  const open = useVersionTimeline();
  const replayed = useReplayed();
  const { data } = useArchive(open);
  const { switchTo, pending, failed } = useVersionSwitch();
  const strip = useRef<HTMLDivElement>(null);
  const days = versionDays(data ?? []);
  const ready = days.length > 0;
  // La version choisie reste à l'écran ; au présent, la fin de la frise.
  useLayoutEffect(() => {
    const frame = strip.current;
    if (!frame) return;
    const cell = frame.querySelector('[aria-current]');
    if (!cell) {
      frame.scrollLeft = frame.scrollWidth;
      return;
    }
    const outer = frame.getBoundingClientRect();
    const inner = cell.getBoundingClientRect();
    if (inner.left >= outer.left && inner.right <= outer.right) return;
    frame.scrollLeft +=
      inner.left + inner.width / 2 - (outer.left + outer.width / 2);
  }, [open, ready, replayed?.id]);
  if (!open) return null;

  const all = days.flatMap((day) => day.versions.map((item) => item.version));
  const at = replayed
    ? all.findIndex((version) => version.id === replayed.id)
    : all.length;
  // Une version sortie de l'archive depuis : la plus ancienne vient ensuite.
  const before = at < 0 ? undefined : all[at - 1];
  const after = all[at + 1];
  const step = 'btn btn-ghost btn-square btn-sm shrink-0';
  return (
    <section
      aria-label="Versions passées du site"
      className="sticky bottom-0 z-header hidden border-t border-base-300 bg-base-100 shadow-float lg:block"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 2xl:max-w-[96rem]">
        <button
          type="button"
          aria-label="Version précédente"
          title="Version précédente"
          disabled={!before}
          onClick={() => void switchTo(before)}
          className={step}
        >
          <BackIcon />
        </button>
        <div
          ref={strip}
          className="relative flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:thin]"
        >
          {days.map(({ date, versions }) => (
            <div
              key={date}
              className="shrink-0 border-l border-base-300 px-1.5 first:ml-auto"
            >
              {/* Le jour coupé au bord garde son nom. */}
              <p className="sticky left-0 w-fit px-1 text-xs whitespace-nowrap text-base-content/70">
                {formatDay(date)}
              </p>
              <ul className="flex">
                {versions.map(({ version, label }) => (
                  <li key={version.id}>
                    <button
                      type="button"
                      aria-label={versionLabel(version)}
                      aria-current={version.id === replayed?.id || undefined}
                      aria-busy={version.id === pending || undefined}
                      onClick={() => void switchTo(version)}
                      className="min-h-7 min-w-10 cursor-pointer rounded-selector px-1.5 text-sm font-medium whitespace-nowrap font-stretch-88% hover:bg-base-200 aria-busy:animate-pulse aria-busy:bg-base-300 aria-[current]:bg-primary aria-[current]:text-primary-content"
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {data && !ready && (
            <p className="text-sm">Aucune version gardée pour l’instant.</p>
          )}
        </div>
        <button
          type="button"
          aria-label="Version suivante"
          title="Version suivante"
          disabled={!replayed || !after}
          onClick={() => void switchTo(after)}
          className={step}
        >
          <ChevronIcon className="-rotate-90" />
        </button>
        <p role="status" className="text-xs empty:hidden">
          {failed && 'Version indisponible.'}
        </p>
        <button
          type="button"
          aria-current={!replayed || undefined}
          onClick={() => void switchTo(undefined)}
          className={`btn btn-sm shrink-0 ${replayed ? '' : 'btn-primary'}`}
        >
          Présent
        </button>
        <button
          type="button"
          aria-label="Fermer la frise des versions"
          title="Fermer"
          onClick={() => versionTimeline.set(false)}
          className={step}
        >
          <CloseIcon />
        </button>
      </div>
    </section>
  );
};
