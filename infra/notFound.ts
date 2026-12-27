/**
 * Vraie réponse 404 aux adresses qui n'existent pas. Sans elle, CloudFront
 * répond 200 avec la page d'accueil, et les moteurs de recherche peuvent
 * indexer n'importe quelle adresse.
 *
 * Ce code s'ajoute à celui de SST dans une même fonction CloudFront, limitée à
 * 10 Ko : SST en prend environ 9. Les stations et les massifs connus y sont
 * donc réduits à une empreinte de trois signes, qui ne grossit guère quand le
 * catalogue s'agrandit ; un test surveille la taille de l'ensemble.
 */
const PAGES = 'carte|stations|planning|archives|mentions-legales';

/** Place laissée par SST, avec une marge. */
export const NOT_FOUND_MAX_BYTES = 800;

/** Même calcul que `h` dans le code ci-dessous. */
const fingerprint = (path: string): string => {
  let hash = 0;
  for (const char of path) hash = (hash * 31 + char.charCodeAt(0)) % 46656;
  return hash.toString(36).padStart(3, '0');
};

/** `paths` : adresses qui ont leur page, comme `/station/chamrousse`. */
export const notFoundInjection = (paths: string[]): string => {
  const known = paths.map(fingerprint).join(' ');
  // Un fichier (avec une extension) ou `/data/` suit son chemin habituel.
  return `const u=event.request.uri.replace(/(.)\\/$/,"$1");
if(!/^\\/(data\\/.*|.*\\.[^/]+|${PAGES}|jour\\/\\d{4}-\\d\\d-\\d\\d)?$/.test(u)){
let h=0;for(let i=0;i<u.length;i++)h=(h*31+u.charCodeAt(i))%46656;
if(!/^\\/(station|massif)\\/[^/]+$/.test(u)||!"${known}".split(" ").includes(h.toString(36).padStart(3,"0")))
return{statusCode:404,headers:{"content-type":{value:"text/html;charset=utf-8"}},body:{encoding:"text",data:"<title>Page introuvable</title><h1>Page introuvable</h1><a href=/>O&ugrave; skier</a>"}}}`;
};
