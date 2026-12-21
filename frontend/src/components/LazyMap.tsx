import { Component, Suspense, lazy, type ReactNode } from 'react';
import type { SnowMapProps } from './SnowMapSection';
import { Blocks, LoadError, Loader } from './states';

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
    <Blocks
      count={1}
      className={full ? 'flex-1 rounded-none' : 'h-[calc(100dvh-24rem)]'}
    />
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
