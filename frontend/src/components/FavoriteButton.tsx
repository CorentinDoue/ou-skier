import { usePrefs } from '../prefs';

/**
 * Étoile d'une station favorite. Son nom ne change pas : c'est l'état
 * (`aria-pressed`) qui dit si elle est choisie.
 */
export const FavoriteButton = ({
  station,
  onToggle,
  className = '',
}: {
  station: { id: string; name: string };
  onToggle?: () => void;
  className?: string;
}) => {
  const { favorites, toggleFavorite } = usePrefs();
  const active = favorites.includes(station.id);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${station.name} dans mes stations`}
      data-favorite={station.id}
      onClick={() => {
        toggleFavorite(station.id);
        onToggle?.();
      }}
      className={`btn btn-circle btn-ghost ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        aria-hidden
        strokeWidth="1.8"
        strokeLinejoin="round"
        className={
          active ? 'fill-warning stroke-amber-700' : 'fill-none stroke-current'
        }
      >
        <path d="m12 3 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.4l-5.6 3 1.1-6.3L2.9 9.7l6.3-.9z" />
      </svg>
    </button>
  );
};
