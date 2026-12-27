import { Component, Suspense, lazy, type ReactNode } from 'react';
import type { SnowMapProps } from './SnowMapSection';
import { MAP_HEIGHT, MapFrame } from './MapFrame';
import { RadioTabs } from './RadioTabs';
import { Blank, Blocks, LoadError, Loader } from './states';

// La carte embarque Leaflet : téléchargée seulement là où elle est montrée.
const SnowMapSection = lazy(() => import('./SnowMapSection'));

export const MAP_ERROR =
  'Impossible de charger la carte. Vérifiez votre connexion.';

/** Emplacement de la carte, le temps qu'elle arrive. */
export const MapLoader = ({ full }: { full: boolean }) => (
  <Loader
    label="Chargement de la carte…"
    className={full ? 'flex min-h-72 flex-1 flex-col' : ''}
  >
    {full ? (
      <Blocks count={1} className="flex-1 rounded-none" />
    ) : (
      // Le cadre de la vraie carte, rempli de textes de la même longueur.
      <Blank>
        <MapFrame
          title="Carte · lundi 1 janvier · 11 h–14 h"
          link={<span className="min-h-6 text-sm">Agrandir</span>}
          tabs={
            <RadioTabs
              label="Couche de la carte"
              options={[{ id: 'sky', label: 'Météo' }]}
              value="sky"
              onChange={() => undefined}
            />
          }
          view={<Blocks count={1} className={`rounded-none ${MAP_HEIGHT}`} />}
          legend={<p className="text-xs">Soleil Éclaircies Couvert Neige</p>}
          about="Ciel dominant entre 11 h et 14 h, par maille (modèle Open-Meteo). La maison marque le départ. Les pastilles donnent la meilleure note de chaque station. Point gris : note sous 40. Point de couleur : zoomez pour lire sa note."
        />
      </Blank>
    )}
  </Loader>
);

/**
 * Le code de la carte n'a pas pu être téléchargé (hors connexion, ou site mis
 * à jour depuis l'ouverture de la page) : recharger la page, car le navigateur
 * garde l'échec en mémoire.
 */
class MapBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? (
      <LoadError message={MAP_ERROR} onRetry={() => window.location.reload()} />
    ) : (
      this.props.children
    );
  }
}

export const LazyMap = (props: SnowMapProps) => (
  <MapBoundary>
    <Suspense fallback={<MapLoader full={props.full ?? false} />}>
      <SnowMapSection {...props} />
    </Suspense>
  </MapBoundary>
);
