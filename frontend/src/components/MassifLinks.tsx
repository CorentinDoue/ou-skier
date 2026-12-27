import { MASSIFS } from '@ou-skier/shared';
import { Link } from '@tanstack/react-router';

/** Liens vers les pages de massif. */
export const MassifLinks = ({
  title,
  except,
}: {
  title: string;
  except?: string;
}) => (
  <nav aria-label={title} className="space-y-2">
    <h2 className="text-sm font-semibold">{title}</h2>
    <ul className="flex flex-wrap gap-2">
      {MASSIFS.filter(({ id }) => id !== except).map(({ id, name }) => (
        <li key={id}>
          <Link
            to="/massif/$id"
            params={{ id }}
            className="btn btn-sm bg-base-100"
          >
            {name}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);
