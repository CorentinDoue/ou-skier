import type { ReactNode } from 'react';

/** Échec d'un chargement : ce qui manque, et de quoi réessayer. */
export const LoadError = ({
  message = 'Impossible de charger les prévisions. Vérifiez votre connexion.',
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) => (
  <div
    role="alert"
    className="alert alert-error alert-soft alert-vertical text-base-content sm:alert-horizontal"
  >
    <div>
      <p className="font-medium">{message}</p>
      {import.meta.env.DEV && (
        <p className="text-xs">
          En local, « pnpm collect:local » génère les prévisions.
        </p>
      )}
    </div>
    <button type="button" onClick={onRetry} className="btn btn-primary">
      Réessayer
    </button>
  </div>
);

/**
 * Chargement en cours : des blocs gris à la forme de ce qui arrive, pour que
 * la page ne saute pas. Seul le texte est lu par les lecteurs d'écran.
 */
export const Loader = ({
  label = 'Chargement des prévisions…',
  className = 'space-y-4',
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) => (
  <div aria-busy="true" className={className}>
    <p role="status" className="sr-only">
      {label}
    </p>
    {children}
  </div>
);

/**
 * De vrais composants, remplis d'un exemple et vidés par le style : chaque
 * texte, note ou bouton devient un rectangle gris animé, à sa place exacte.
 * Une page qui change change donc aussi son squelette. Rien n'y est lu, ni
 * cliquable, ni cité par un moteur de recherche.
 */
export const Blank = ({
  inline = false,
  children,
}: {
  /** Dans une phrase */
  inline?: boolean;
  children: ReactNode;
}) => {
  const Tag = inline ? 'span' : 'div';
  return (
    <Tag className="blank" aria-hidden inert data-nosnippet="">
      {children}
    </Tag>
  );
};

/** Plusieurs blocs identiques. */
export const Blocks = ({
  count,
  className,
}: {
  count: number;
  className: string;
}) =>
  Array.from({ length: count }, (_, index) => (
    <div key={index} aria-hidden className={`skeleton ${className}`} />
  ));

/** Une page qui arrive : ce qui va dans le ciel, puis sur la neige. */
export interface PageSkeleton {
  controls?: ReactNode;
  strip?: ReactNode;
  /** La première carte est posée à cheval sur l'horizon (voir `Page`) */
  under?: boolean;
  /** Le contenu remplit toute la fenêtre (voir `Page`) */
  full?: boolean;
  content: ReactNode;
}

const TABS = 'h-13';
/** Le choix de la discipline ne s'étire pas sur grand écran. */
const PRACTICES = <Blocks count={1} className={`${TABS} lg:max-w-2xl`} />;

/** Frise des moments : des cases de la hauteur donnée. */
const Strip = ({ height }: { height: string }) => (
  <div className="moment-strip overflow-hidden">
    <div className="moment-range flex gap-1">
      <Blocks count={16} className={`${height} w-12 shrink-0`} />
    </div>
  </div>
);

/** Frise avec ses notes. L'horizon tient lieu de crête, en dessous. */
const SCORED_STRIP = <Strip height="h-23.25" />;

/** Classement : discipline et créneau, puis tri, une ligne par station. */
export const RANKING_SKELETON: PageSkeleton = {
  controls: (
    <div className="grid gap-4 lg:grid-cols-2">
      <Blocks count={2} className={TABS} />
    </div>
  ),
  content: (
    <>
      <Blocks count={1} className={TABS} />
      <div className="space-y-2">
        <Blocks count={9} className="h-14" />
      </div>
    </>
  ),
};

/** Liste des stations : discipline, frise, tri, recherche, une carte par station. */
export const STATIONS_SKELETON: PageSkeleton = {
  controls: PRACTICES,
  strip: <Strip height="h-11.75" />,
  content: (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Blocks count={1} className={`${TABS} w-full sm:w-80`} />
        <Blocks count={1} className="h-11 w-full sm:ml-auto sm:w-72" />
      </div>
      <div className="grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
        <Blocks count={9} className="h-54 sm:h-49" />
      </div>
    </>
  ),
};

/** Planning : un titre et une carte par jour. */
export const PLANNING_SKELETON: PageSkeleton = {
  content: (
    <div className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
      <Blocks count={8} className="h-14" />
    </div>
  ),
};

/** Fiche d'une station : verdict, onglets, deux colonnes de cartes. */
export const STATION_SKELETON: PageSkeleton = {
  under: true,
  content: (
    <>
      <Blocks count={1} className="h-[31rem] sm:h-[26rem] lg:h-[17rem]" />
      <Blocks count={1} className="h-11" />
      <div className="grid gap-3 lg:grid-cols-2">
        <Blocks count={4} className="h-56" />
      </div>
    </>
  ),
};

/** Carte en grand : discipline, frise, puis tout le reste de la fenêtre. */
export const MAP_SKELETON: PageSkeleton = {
  controls: PRACTICES,
  strip: SCORED_STRIP,
  full: true,
  content: <Blocks count={1} className="flex-1 rounded-none" />,
};
