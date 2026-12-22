/**
 * Couleurs de la météo : une couleur, un sens, dans les pictogrammes, la carte,
 * le bandeau et les graphiques. Celles de l'avalanche, des pistes et des notes
 * sont ailleurs : elles suivent leurs propres échelles.
 */

/** Pluie : violette partout ; l'orange est réservé aux alertes et au dégel. */
export const RAIN = '#6a4ce2';

/** Neige qui tombe, dans le bandeau horaire : se distingue du violet. */
export const SNOWFALL = '#38bdf8';

/** Couleur d'un trait, et sa version pâle pour la zone derrière lui. */
interface Tone {
  line: string;
  zone: string;
}

/** Bleu et orange, que les daltoniens séparent ; pas le vert et le rouge. */
export const FREEZE: Tone = { line: '#0369a1', zone: '#f0f9ff' };
export const THAW: Tone = { line: '#c2410c', zone: '#fff7ed' };

/** Vent, du calme à la tempête : quatre paliers que les daltoniens séparent. */
export const WIND: Record<'calm' | 'fresh' | 'strong' | 'storm', Tone> = {
  calm: { line: '#0f766e', zone: '#f0fdfa' },
  fresh: { line: '#d97706', zone: '#fffbeb' },
  strong: { line: '#be123c', zone: '#fff1f2' },
  storm: { line: '#4c0519', zone: '#ffe4e6' },
};
