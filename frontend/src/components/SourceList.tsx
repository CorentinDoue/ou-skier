import type { Forecast } from '@ou-skier/shared';
import { formatAgo } from '../format';
import { SOURCES } from '../sources';

const External = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noreferrer" className="link">
    {children}
  </a>
);

/** D'où viennent les données, avec leur licence et l'heure de lecture. */
export const SourceList = ({ forecast }: { forecast?: Forecast }) => (
  <ul className="space-y-1.5">
    {SOURCES.map(({ id, what, name, url, licence }) => {
      const read = id === undefined ? undefined : forecast?.sources[id];
      return (
        <li key={what}>
          {what}
          {'\u00a0'}: <External href={url}>{name}</External>
          {licence && (
            <>
              {' '}
              (<External href={licence.url}>{licence.name}</External>)
            </>
          )}
          {read && (
            <span className="text-base-content/70">
              , lu {formatAgo(read.fetchedAt)}
            </span>
          )}
        </li>
      );
    })}
  </ul>
);
