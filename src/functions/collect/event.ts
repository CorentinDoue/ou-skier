import { SOURCES } from './sources/registry';

/**
 * Consignes d'une exécution lancée à la main (`pnpm collect:prod`). Le
 * planificateur envoie son propre événement, sans ces champs : la collecte
 * suit alors les créneaux.
 */
export interface CollectEvent {
  /** Sources à relire tout de suite : `"all"` ou une liste d'identifiants */
  force?: 'all' | string[];
  /** Recalcule et republie avec les dernières lectures, sans rien relire */
  republish?: boolean;
}

const SOURCE_IDS: string[] = Object.values(SOURCES).map((source) => source.id);

/** Vérifie les consignes : une faute de frappe ne doit pas passer inaperçue. */
export const readEvent = (
  event: unknown,
): { force: boolean | string[]; republish: boolean } => {
  const { force, republish } = (event ?? {}) as Record<string, unknown>;
  if (force !== undefined && force !== 'all') {
    if (!Array.isArray(force)) {
      throw new Error('force : "all" ou une liste de sources attendue');
    }
    const unknown = force.filter((id) => !SOURCE_IDS.includes(id));
    if (unknown.length > 0) {
      throw new Error(
        `Sources inconnues : ${unknown.join(', ')} (connues : ${SOURCE_IDS.join(', ')})`,
      );
    }
  }
  if (republish !== undefined && typeof republish !== 'boolean') {
    throw new Error('republish : true ou false attendu');
  }
  return {
    force: force === 'all' ? true : ((force as string[] | undefined) ?? false),
    republish: republish === true,
  };
};
