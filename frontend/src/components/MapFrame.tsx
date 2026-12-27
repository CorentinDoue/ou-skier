import type { ReactNode } from 'react';

/**
 * Hauteur de la carte. Sur grand écran, elle prend ce que laisse la fenêtre :
 * 35rem vont à l'en-tête, à la frise, au titre et à la légende de la carte, et
 * à la marge du bas. Mesuré : sans ce compte, la page défile sans raison.
 */
export const MAP_HEIGHT =
  'h-[min(60dvh,30rem)] lg:h-[calc(100dvh-35rem)] lg:min-h-80';

/** Cadre de la carte dans une page, le même quand elle arrive et une fois là. */
export const MapFrame = ({
  title,
  link,
  tabs,
  view,
  legend,
  about,
}: {
  title: ReactNode;
  link: ReactNode;
  tabs: ReactNode;
  view: ReactNode;
  legend: ReactNode;
  about: ReactNode;
}) => (
  <section className="card overflow-hidden bg-base-100 shadow-card">
    <div className="space-y-2 px-4 pb-2 pt-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="card-heading">{title}</h2>
        {link}
      </div>
      {tabs}
    </div>
    {view}
    <div className="space-y-2 px-4 py-3">
      {legend}
      <p className="text-xs text-base-content/70">{about}</p>
    </div>
  </section>
);
