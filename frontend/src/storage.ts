/**
 * Mémoire du navigateur. Absente au build, où les pages sont écrites en HTML
 * (`seo/`) : chaque choix y prend sa valeur par défaut.
 */
export const storage: Storage | undefined =
  typeof window === 'undefined' ? undefined : window.localStorage;
