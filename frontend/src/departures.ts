import {
  toDeparture,
  type Departure,
  type OriginsTable,
} from '@ou-skier/shared';

/**
 * Départs enregistrés, avec les temps de route et la position de la table en
 * cours. Un départ que la table ne propose plus est gardé tel quel.
 */
export const refreshDepartures = (
  saved: Departure[],
  table: OriginsTable,
): Departure[] =>
  saved.map((departure) => {
    const found = table.origins.find(({ id }) => id === departure.id);
    return found ? toDeparture(table, found) : departure;
  });
