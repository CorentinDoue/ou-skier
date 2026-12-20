import { toDeparture, type Departure } from '@ou-skier/shared';
import { useState, type RefObject } from 'react';
import { useOrigins } from '../data';
import { usePrefs } from '../prefs';
import { SearchIcon } from './icons';

/** Compare des noms sans tenir compte des accents, tirets ni majuscules. */
const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Nombre de résultats affichés dans la recherche d'un départ. */
const MAX_RESULTS = 8;

/**
 * Choix du point de départ : derniers départs utilisés, ou recherche parmi
 * les villes et stations de la table des temps de route. Monté seulement à
 * l'ouverture de la feuille : la table n'est pas chargée avant.
 */
export const DeparturePicker = ({
  input,
  onChoose,
}: {
  input: RefObject<HTMLInputElement | null>;
  onChoose: (departure: Departure) => void;
}) => {
  const { origin, recent } = usePrefs();
  const { data: table, isPending, isError } = useOrigins(true);
  const [query, setQuery] = useState('');
  const wanted = normalize(query);
  const results =
    table && wanted
      ? table.origins
          .filter((item) => normalize(item.name).includes(wanted))
          .sort(
            (a, b) =>
              Number(normalize(b.name).startsWith(wanted)) -
              Number(normalize(a.name).startsWith(wanted)),
          )
          .slice(0, MAX_RESULTS)
      : [];
  const status = !wanted
    ? ''
    : isPending
      ? 'Chargement des départs…'
      : isError
        ? 'Liste des départs indisponible.'
        : results.length === 0
          ? 'Aucun départ à ce nom : essayez la ville la plus proche.'
          : `${results.length} départ${results.length > 1 ? 's' : ''} proposé${results.length > 1 ? 's' : ''}`;
  return (
    <div className="space-y-3">
      {/* Texte de 16 px : en dessous, iOS agrandit la page à la saisie. */}
      <label className="input w-full text-base">
        <SearchIcon />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ville ou station de départ"
          aria-label="Chercher un point de départ"
          autoComplete="off"
          enterKeyHint="search"
        />
      </label>
      <p
        role="status"
        className={
          results.length > 0 ? 'sr-only' : 'text-sm text-base-content/70'
        }
      >
        {status}
      </p>
      {wanted ? (
        results.length > 0 && (
          <ul className="menu w-full p-0 text-base">
            {results.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => table && onChoose(toDeparture(table, item))}
                  className="flex min-h-11 justify-between gap-2"
                >
                  <span className="font-medium">{item.name}</span>
                  <span className="badge badge-ghost text-xs">
                    {item.kind === 'station' ? 'station' : (item.dept ?? '')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : (
        <div>
          <h3 className="mb-2 text-sm font-medium text-base-content/70">
            Derniers départs
          </h3>
          <div className="flex flex-wrap gap-2">
            {recent.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === origin.id}
                onClick={() => onChoose(item)}
                className={`btn btn-sm ${item.id === origin.id ? 'btn-primary' : ''}`}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
