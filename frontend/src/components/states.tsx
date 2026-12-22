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

const TABS = 'h-[54px] rounded-full';
/** Le choix de la discipline ne s'étire pas sur grand écran. */
const PRACTICES = `${TABS} lg:max-w-2xl`;

/** Frise des moments : des cases de la hauteur donnée. */
const Strip = ({ height }: { height: string }) => (
  <div className="flex gap-1 overflow-hidden">
    <Blocks count={16} className={`${height} w-12 shrink-0 rounded-xl`} />
  </div>
);

/** Accueil : discipline, frise, recommandation, options, carte. */
export const HomeSkeleton = () => (
  <>
    <Blocks count={1} className={PRACTICES} />
    <Strip height="h-28" />
    <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-4 lg:space-y-0">
      <div className="space-y-3">
        <Blocks count={1} className="h-64" />
        <Blocks count={2} className="h-20" />
      </div>
      <Blocks count={1} className="hidden h-[calc(100dvh-24rem)] lg:block" />
    </div>
  </>
);

/** Classement : discipline, créneau, tri, une ligne par station. */
export const RankingSkeleton = () => (
  <>
    <Blocks count={3} className={TABS} />
    <div className="space-y-2">
      <Blocks count={9} className="h-14" />
    </div>
  </>
);

/** Liste des stations : discipline, frise, tri, recherche, une carte par station. */
export const StationsSkeleton = () => (
  <>
    <Blocks count={1} className={PRACTICES} />
    <Strip height="h-14.5" />
    <div className="flex flex-wrap items-center gap-2">
      <Blocks count={1} className={`${TABS} w-full sm:w-80`} />
      <Blocks
        count={1}
        className="h-11 w-full rounded-full sm:ml-auto sm:w-72"
      />
    </div>
    <div className="grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
      <Blocks count={9} className="h-54 sm:h-49" />
    </div>
  </>
);

/** Fiche d'une station : verdict, onglets, deux colonnes de cartes. */
export const StationSkeleton = () => (
  <>
    <Blocks count={1} className="h-[31rem] sm:h-[26rem] lg:h-[17rem]" />
    <Blocks count={1} className="h-11 rounded-full" />
    <div className="grid gap-3 lg:grid-cols-2">
      <Blocks count={4} className="h-56" />
    </div>
  </>
);

/** Carte en grand : discipline, frise, puis tout le reste de la fenêtre. */
export const MapSkeleton = () => (
  <>
    <div className="space-y-2 px-4 py-2">
      <Blocks count={1} className={PRACTICES} />
      <Strip height="h-28" />
    </div>
    <Blocks count={1} className="flex-1 rounded-none" />
  </>
);
