import { Link, useLocation } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useArchive, useVersionSwitch } from '../data';
import { formatShortDay } from '../format';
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

/** Diamètre du curseur : le milieu du premier cran est à la moitié. */
const THUMB = '1.25rem';

/**
 * Frise des versions passées, en bas de chaque page sur grand écran : un
 * curseur, un cran par version, le présent tout à droite. La page suit sans
 * être quittée. Sur téléphone, la page Archives.
 */
export const VersionTimeline = () => {
  const open = useVersionTimeline();
  const replayed = useReplayed();
  const { data } = useArchive(open);
  const { switchTo, pending, failed } = useVersionSwitch();
  /** Cran sous le curseur, en avance sur la page le temps du chargement */
  const [aimed, setAimed] = useState<number>();
  /** Dernier cran demandé pendant un chargement */
  const wanted = useRef<number>(undefined);
  const loading = useRef(false);
  if (!open) return null;

  const days = versionDays(data ?? []);
  const all = days.flatMap((day) => day.versions.map((item) => item.version));
  const last = all.length;
  // Une version sortie de l'archive depuis : au bord, la plus ancienne.
  const shown = replayed
    ? Math.max(
        0,
        all.findIndex((version) => version.id === replayed.id),
      )
    : last;
  const at = Math.min(aimed ?? shown, last);
  const version = all[at];
  const label = version ? versionLabel(version) : 'Présent';
  // Un chargement à la fois : la page suit le curseur au rythme du réseau, et
  // saute les crans déjà dépassés.
  const go = async (index: number): Promise<void> => {
    setAimed(index);
    wanted.current = index;
    if (loading.current) return;
    loading.current = true;
    while (wanted.current !== undefined) {
      const next: number = wanted.current;
      wanted.current = undefined;
      await switchTo(all[next]);
    }
    loading.current = false;
    setAimed(undefined);
  };
  const place = (index: number): string => `${(index / last) * 100}%`;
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
          disabled={at <= 0}
          onClick={() => void go(at - 1)}
          className={step}
        >
          <BackIcon />
        </button>
        <p
          role="status"
          className={`w-36 shrink-0 text-center text-sm font-semibold ${pending ? 'text-base-content/70' : ''}`}
        >
          {failed ? 'Version indisponible' : label}
        </p>
        <button
          type="button"
          aria-label="Version suivante"
          title="Version suivante"
          disabled={at >= last}
          onClick={() => void go(at + 1)}
          className={step}
        >
          <ChevronIcon className="-rotate-90" />
        </button>
        {last > 0 ? (
          <div className="min-w-0 flex-1">
            <input
              type="range"
              aria-label="Version affichée"
              aria-valuetext={label}
              min={0}
              max={last}
              step={1}
              value={at}
              onChange={(event) => void go(Number(event.target.value))}
              className="range w-full cursor-pointer range-primary [--range-fill:0] [--range-thumb-size:1.25rem]"
            />
            <div
              aria-hidden
              className="relative h-4 text-xs text-base-content/70"
              style={{ marginInline: `calc(${THUMB} / 2)` }}
            >
              {days.map(({ date, versions }, index) => {
                const first = days
                  .slice(0, index)
                  .reduce((sum, day) => sum + day.versions.length, 0);
                return (
                  <span
                    key={date}
                    className="absolute overflow-hidden border-l border-edge pl-1 whitespace-nowrap"
                    style={{
                      left: place(first),
                      width: place(versions.length),
                    }}
                  >
                    {formatShortDay(date)}
                  </span>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="flex-1 text-sm">
            {data && 'Aucune version gardée pour l’instant.'}
          </p>
        )}
        <button
          type="button"
          aria-current={!replayed || undefined}
          onClick={() => void go(last)}
          className={`btn btn-sm shrink-0 ${at === last ? 'btn-primary' : ''}`}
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
