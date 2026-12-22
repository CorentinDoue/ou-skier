import { parisDate } from '@ou-skier/shared';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Announcer } from '../components/Announcer';
import { LazyMap } from '../components/LazyMap';
import { MomentStrip } from '../components/MomentStrip';
import { Outdated, Page, Waiting } from '../components/Page';
import { PracticeSwitch } from '../components/RadioTabs';
import { MAP_SKELETON } from '../components/states';
import { useForecast } from '../data';
import { useNow } from '../hooks';
import {
  buildMoments,
  findMoment,
  forecastAt,
  momentSearch,
  momentSummary,
  whenLabel,
} from '../moment';
import { recommendedId } from '../options';
import { usePrefs } from '../prefs';
import { useVariant, worstPlan } from '../variant';

/** La carte en grand, au même moment et pour la même discipline que l'accueil. */
export const CartePage = () => {
  const query = useForecast();
  const forecast = query.data;
  const { origin, practice: filter, setPractice } = usePrefs();
  const search = useSearch({ from: '/carte' });
  const now = useNow();
  const navigate = useNavigate();
  // Affichage à l'envers, basculé depuis l'accueil : la même recommandation.
  const variant = useVariant().on;

  if (!forecast) {
    return <Waiting query={query} skeleton={MAP_SKELETON} title="Carte" wide />;
  }

  const days = buildMoments(
    forecast,
    origin,
    filter === 'all' ? undefined : filter,
    now,
    variant ? worstPlan : undefined,
  );
  const moment = findMoment(days, search, now);
  if (!moment) {
    return (
      <Outdated
        title="Carte"
        forecast={forecast}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const today = parisDate(now);

  return (
    <Page
      title="Carte"
      heading={`Carte de la neige, ${whenLabel(moment.date, moment.slot, today)}`}
      forecast={forecast}
      wide
      full
      controls={
        <>
          <Announcer text={momentSummary(moment, today)} />
          <PracticeSwitch value={filter} onChange={setPractice} />
        </>
      }
      strip={
        <MomentStrip page="/carte" days={days} selected={moment} now={now} />
      }
    >
      <LazyMap
        forecast={forecastAt(forecast, moment.date, moment.slot)}
        date={moment.date}
        slot={moment.slot}
        window={moment.window}
        practice={filter}
        recommended={recommendedId(moment.plan)}
        pointed={search.s}
        onMapTap={() => {
          if (search.s === undefined) return;
          void navigate({
            to: '/carte',
            search: momentSearch(moment),
            replace: true,
            resetScroll: false,
          });
        }}
        full
      />
    </Page>
  );
};
