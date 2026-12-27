export interface PutOptions {
  contentType?: string;
  cacheControl?: string;
}

/** Stockage clé → texte, implémenté par S3 en production et par le disque en local. */
export interface Storage {
  get(key: string): Promise<string | undefined>;
  put(key: string, body: string, options?: PutOptions): Promise<void>;
}

/**
 * Durée de garde des publications archivées, en jours. S3 efface les fichiers à
 * la même échéance (infra/index.ts, d'où l'absence d'import dans ce fichier).
 */
export const ARCHIVE_DAYS = 14;

/** Clés utilisées dans le stockage. Seul le préfixe `data/` est servi au public. */
export const KEYS = {
  forecast: 'data/forecast.json',
  map: 'data/map.json',
  station: (stationId: string): string => `data/stations/${stationId}.json`,
  /** Relevés d'une saison, jour par jour ; une saison finie ne change plus */
  season: (season: string, stationId: string): string =>
    `data/seasons/${season}/${stationId}.json`,
  /** Versions publiées ces deux dernières semaines, la plus récente en tête */
  archiveIndex: 'data/archive/index.json',
  /** Copie d'un fichier `data/…` dans la version archivée */
  archived: (versionId: string, key: string): string =>
    `data/archive/${versionId}/${key.replace(/^data\//, '')}`,
  state: 'state/sources.json',
  /** Écarts entre prévisions et relevés, jour par jour (non public) */
  verification: 'verification/history.json',
  latest: (sourceId: string): string => `latest/${sourceId}.json`,
  raw: (sourceId: string, date: string, hour: number): string =>
    `raw/${sourceId}/${date}/${String(hour).padStart(2, '0')}.json`,
};
