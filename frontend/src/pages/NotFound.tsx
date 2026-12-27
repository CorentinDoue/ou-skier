import { Link } from '@tanstack/react-router';
import { Page } from '../components/Page';

/** Adresse inconnue : dire quoi faire, plutôt qu'une page vide. */
export const NotFoundPage = () => (
  <Page title="Page introuvable" back>
    <p className="text-sm">Cette page n’existe pas, ou n’existe plus.</p>
    <Link to="/" className="btn btn-primary self-start">
      Voir où skier
    </Link>
  </Page>
);
