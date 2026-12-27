import { MASSIFS_BY_ID, STATIONS_BY_ID } from '@ou-skier/shared';
import { useParams } from '@tanstack/react-router';
import { Outdated, Page, Waiting } from '../components/Page';
import { MassifLinks } from '../components/MassifLinks';
import { StationItem, stationRows } from '../components/StationItem';
import { STATIONS_SKELETON } from '../components/states';
import { useForecast } from '../data';
import { useNow } from '../hooks';
import { findMoment, timeline, whenLabel } from '../moment';
import { shownPractices, usePrefs } from '../prefs';
import { massifIntro } from '../seo';
import { sortStations } from '../stationSort';
import { NotFoundPage } from './NotFound';

/** Les stations d'un massif, la mieux notée du moment en premier. */
export const MassifPage = () => {
  const { id } = useParams({ from: '/massif/$id' });
  const massif = Object.hasOwn(MASSIFS_BY_ID, id)
    ? MASSIFS_BY_ID[id]
    : undefined;
  const query = useForecast();
  const forecast = query.data;
  const { origin } = usePrefs();
  const now = useNow();
  if (!massif) return <NotFoundPage />;

  const heading = `Où skier ${massif.at}\u00a0?`;
  if (!forecast) {
    return (
      <Waiting
        query={query}
        skeleton={STATIONS_SKELETON}
        title={massif.name}
        heading={heading}
        back
        wide
      />
    );
  }
  const days = timeline(forecast, now);
  const when = findMoment(days, {}, now);
  if (!when) {
    return (
      <Outdated
        title={massif.name}
        forecast={forecast}
        onRetry={() => void query.refetch()}
      />
    );
  }
  // Toutes les disciplines : le massif se présente en entier, quel que soit le
  // filtre choisi ailleurs.
  const practices = shownPractices('all');
  const rows = sortStations(
    stationRows(forecast, when, practices, origin).filter(({ station }) =>
      massif.stationIds.includes(station.id),
    ),
    'note',
  );
  return (
    <Page title={massif.name} heading={heading} back forecast={forecast} wide>
      <p className="text-sm">{massifIntro(massif)}</p>
      <h2 className="text-sm font-semibold">
        Conditions {whenLabel(when.date, when.slot, days[0]![0]!.date)}, la
        mieux notée d’abord
      </h2>
      <ul className="grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
        {rows.map((item) => (
          <StationItem
            key={item.station.id}
            item={item}
            when={when}
            practices={practices.filter((practice) =>
              massif.stationIds.some((stationId) =>
                STATIONS_BY_ID[stationId]?.practices.includes(practice),
              ),
            )}
          />
        ))}
      </ul>
      <MassifLinks title="Autres massifs" except={massif.id} />
    </Page>
  );
};
