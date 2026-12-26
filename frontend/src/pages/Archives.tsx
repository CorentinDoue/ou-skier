import { useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import { Page } from '../components/Page';
import { Blocks, LoadError, Loader } from '../components/states';
import { useArchive, useVersionSwitch } from '../data';
import { formatDay } from '../format';
import { useReplayed } from '../hooks';
import { versionColumn, versionDays, versionLabel } from '../replay';

/**
 * Choix d'une version passée du site, sur téléphone : un jour par ligne, une
 * colonne par heure de publication. Sur grand écran, la frise en bas des pages.
 */
export const ArchivesPage = () => {
  const query = useArchive();
  const replayed = useReplayed();
  const router = useRouter();
  const navigate = useNavigate();
  const { de } = useSearch({ from: '/archives' });
  const { switchTo, pending, failed } = useVersionSwitch();
  const days = versionDays(query.data ?? []).reverse();
  return (
    <Page title="Prévisions passées" back wide>
      <p className="text-sm">
        Choisissez une mise à jour : la page d’où vous venez s’affiche telle
        qu’elle était à ce moment.
      </p>
      {failed && (
        <p role="alert" className="text-sm font-medium">
          Cette version n’est plus disponible.
        </p>
      )}
      {query.data ? (
        <ol className="card max-w-2xl divide-y divide-base-300 bg-base-100 shadow-card">
          {days.length === 0 && (
            <li className="p-4 text-sm">
              Aucune version gardée pour l’instant.
            </li>
          )}
          {days.map(({ date, versions }) => (
            <li key={date} className="px-2 pt-2 pb-1.5">
              <h2 className="px-1.5 text-sm font-semibold">
                {formatDay(date)}
              </h2>
              <ul className="grid grid-flow-row-dense grid-cols-7 gap-1">
                {versions.map(({ version, label }) => (
                  <li
                    key={version.id}
                    style={{ gridColumn: versionColumn(version) + 1 }}
                  >
                    <button
                      type="button"
                      aria-label={versionLabel(version)}
                      aria-current={version.id === replayed?.id || undefined}
                      aria-busy={version.id === pending || undefined}
                      onClick={() =>
                        void switchTo(version).then((outcome) => {
                          if (outcome !== 'affichée') return;
                          if (de) router.history.push(de);
                          else void navigate({ to: '/' });
                        })
                      }
                      className="min-h-11 w-full cursor-pointer rounded-selector bg-base-200 text-sm font-medium font-stretch-88% aria-busy:animate-pulse aria-busy:bg-base-300 aria-[current]:bg-primary aria-[current]:text-primary-content"
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : query.isPending ? (
        <Loader>
          <Blocks count={6} className="h-18" />
        </Loader>
      ) : (
        <LoadError
          message="Impossible de charger les prévisions passées."
          onRetry={() => void query.refetch()}
        />
      )}
    </Page>
  );
};
