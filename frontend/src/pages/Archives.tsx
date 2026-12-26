import { parisDate, type ArchivedVersion } from '@ou-skier/shared';
import { Blocks, LoadError, Loader } from '../components/states';
import { Page } from '../components/Page';
import { useArchive } from '../data';
import { formatDay } from '../format';
import { REPLAYED, startReplay, versionTime } from '../replay';

/** Versions regroupées par jour (heure de Paris), dans l'ordre reçu. */
const byDay = (versions: ArchivedVersion[]): [string, ArchivedVersion[]][] => {
  const days = new Map<string, ArchivedVersion[]>();
  for (const version of versions) {
    const date = parisDate(new Date(version.generatedAt));
    days.set(date, [...(days.get(date) ?? []), version]);
  }
  return [...days];
};

/** Choix d'une version passée du site, pour revoir ce qu'il affichait. */
export const ArchivesPage = () => {
  const query = useArchive();
  return (
    <Page title="Prévisions passées" back wide>
      <p className="text-sm">
        Le site garde ce qu’il a affiché ces deux dernières semaines. Choisissez
        une mise à jour pour le revoir tel qu’il était à ce moment.
      </p>
      {query.data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {byDay(query.data).map(([date, versions]) => (
            <section key={date} className="card bg-base-100 p-4 shadow-card">
              <h2 className="card-heading mb-2">{formatDay(date)}</h2>
              <ul className="flex flex-wrap gap-2">
                {versions.map((version) => (
                  <li key={version.id}>
                    <button
                      type="button"
                      className="btn"
                      aria-pressed={version.id === REPLAYED?.id}
                      onClick={() => startReplay(version)}
                    >
                      {versionTime(version)}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : query.isPending ? (
        <Loader>
          <Blocks count={4} className="h-28" />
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
