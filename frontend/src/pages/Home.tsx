import {
  PRACTICE_LABEL,
  PRACTICE_SHORT,
  SKY_LABEL,
  WORTH_IT_SCORE,
  parisDate,
  rankStations,
  skyOf,
  type BandDay,
  type Departure,
  type Forecast,
  type RankedStation,
} from '@ou-skier/shared';
import { Link, useSearch } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import {
  ChevronIcon,
  MapIcon,
  PinIcon,
  PracticeIcon,
  SkyIcon,
} from '../components/icons';
import { LazyMap, MapLoader } from '../components/LazyMap';
import { Announcer } from '../components/Announcer';
import { DirectionsLink } from '../components/DirectionsLink';
import { MomentStrip } from '../components/MomentStrip';
import { Outdated, Page } from '../components/Page';
import { PlanButton } from '../components/PlanButton';
import { PracticeSwitch } from '../components/RadioTabs';
import { Blank, LoadError } from '../components/states';
import {
  AvalancheLabel,
  COVER_LINK,
  Conditions,
  ConfidenceTag,
  ScoreBadge,
  Warnings,
} from '../components/ui';
import { useForecast } from '../data';
import { driveText, formatDay, formatTemp, lineSafe } from '../format';
import { useNow, useReplayed, useWideScreen } from '../hooks';
import {
  buildMoments,
  findMoment,
  forecastAt,
  formatWindow,
  hoursOf,
  momentSearch,
  momentSummary,
  nextGoodMoment,
  whenLabel,
  type Moment,
} from '../moment';
import { otherPractices, recommendedId, topElsewhere } from '../options';
import { SAMPLE_FORECAST, sampleMoments } from '../sample';
import { scoreBand } from '../scoreColor';
import { usePrefs, type PracticeFilter } from '../prefs';
import { useTripleTap, useVariant, worstFirst, worstPlan } from '../variant';
import { besideNote, isUncertain } from '../warnings';
import { bandFor, whyOf } from '../why';

/**
 * Conditions en toutes lettres, pour la station recommandée : trois mesures en
 * grand, côte à côte.
 */
const LabelledConditions = ({
  band,
  hours,
}: {
  band: BandDay;
  /** Durée du moment, pour juger du ciel dominant */
  hours: number;
}) => {
  const sky = skyOf(band, hours);
  return (
    <ul className="measures">
      <li className="measure">
        <span className="measure-label">{SKY_LABEL[sky]}</span>{' '}
        <span className="measure-value">
          <span aria-hidden className="contents">
            <SkyIcon kind={sky} size={24} />
          </span>
          <span className="sr-only">Température : </span>
          {formatTemp(band.tMeanDayC).replace('°', '\u00a0°C')}
        </span>
      </li>
      {band.depthCm !== null && (
        <li className="measure">
          <span className="measure-label">Neige au sol</span>{' '}
          <span className="measure-value">{band.depthCm}&nbsp;cm</span>
        </li>
      )}
      <li className="measure">
        <span className="measure-label">Fraîche</span>{' '}
        <span className="measure-value">
          {Math.round(band.powderCm)}&nbsp;cm
        </span>{' '}
        <span className="measure-more">à&nbsp;{band.altM}&nbsp;m</span>
      </li>
      {band.avalancheRisk !== undefined && (
        // Toujours sa propre ligne : le risque ne suit pas une autre mesure.
        <li className="measure-wide">
          <AvalancheLabel risk={band.avalancheRisk} />
        </li>
      )}
    </ul>
  );
};

/** Désigne une station sur la carte voisine ; plus aucune sans identifiant. */
type Point = (stationId: string | undefined) => void;

/** Survoler une station, à la souris ou au clavier, la désigne sur la carte. */
const pointing = (onPoint: Point, stationId: string) => ({
  onMouseEnter: () => onPoint(stationId),
  onMouseLeave: () => onPoint(undefined),
  onFocus: () => onPoint(stationId),
  onBlur: () => onPoint(undefined),
});

/** Sur téléphone, sans survol : la même station, désignée sur la carte. */
const MapPinLink = ({
  station,
  moment,
}: {
  station: { id: string; name: string };
  moment: Moment;
}) => (
  <Link
    to="/carte"
    search={{ ...momentSearch(moment), s: station.id }}
    aria-label={`Voir ${station.name} sur la carte`}
    className="btn btn-circle btn-ghost relative z-1 shrink-0 lg:hidden"
  >
    <PinIcon />
  </Link>
);

/** Ligne d'une autre option : elle ouvre la station dont elle porte le nom. */
const OptionRow = ({
  entry,
  showPractice,
  moment,
  onPoint,
}: {
  entry: RankedStation;
  /** Dit la discipline, quand les lignes n'ont pas toutes la même */
  showPractice: boolean;
  moment: Moment;
  onPoint: Point;
}) => (
  <li
    className="list-row items-center gap-3 px-4 py-2.5 transition-colors hover:bg-base-200/60"
    {...pointing(onPoint, entry.station.id)}
  >
    <ScoreBadge
      score={entry.result.score}
      why={whyOf(entry.station, entry.practice, entry.day, moment)}
    />
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-sm text-base-content/70">
        {showPractice ? PRACTICE_LABEL[entry.practice] : entry.station.massif}
        {/* Après le texte : il reste aligné sur le nom de la station. */}
        {showPractice && <PracticeIcon practice={entry.practice} />}
      </p>
      <Link
        to="/station/$id"
        params={{ id: entry.station.id }}
        search={momentSearch(moment)}
        className={`font-medium ${COVER_LINK}`}
      >
        {entry.station.name}
      </Link>
      <p className="text-xs text-base-content/70">
        {driveText(entry.driveMin, entry.via)}
      </p>
      <div className="mt-1">
        <Conditions
          band={bandFor(entry.day, entry.practice)}
          window={moment.window}
        />
      </div>
    </div>
    <MapPinLink station={entry.station} moment={moment} />
    <ChevronIcon className="-rotate-90 text-base-content/70 max-lg:hidden" />
  </li>
);

/** Rien ne vaut la sortie : le prochain moment qui la vaut, s'il y en a un. */
const NextWindow = ({
  next,
  today,
}: {
  next: Moment | undefined;
  today: string;
}) => {
  const best = next?.plan.best;
  if (!next || !best) {
    return (
      <p className="tile px-3 py-2.5 text-sm">
        Aucune bonne fenêtre ensuite dans les prévisions disponibles.
      </p>
    );
  }
  return (
    <Link
      to="/"
      search={momentSearch(next)}
      replace
      resetScroll={false}
      className="tile flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-base-300 focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="min-w-0 flex-1">
        Prochaine bonne fenêtre&nbsp;:{' '}
        <span className="font-semibold">
          {whenLabel(next.date, next.slot, today)} — {best.station.name}
        </span>
      </span>
      <ScoreBadge
        score={best.result.score}
        uncertain={isUncertain(best.result)}
      />
    </Link>
  );
};

/** Nombre de signes d'un nom qui tient en très grand à côté de sa note. */
const HERO_NAME_MAX = 18;

/** Nombre d'options listées sous la recommandation, pour une discipline. */
const NEXT_OPTIONS = 4;

/**
 * Carte d'un jour (ou d'un créneau). En tête, la recommandation : le meilleur
 * compromis trajet / conditions. Dessous, ce qui vient ensuite, sans la
 * répéter : les autres disciplines (filtre « Toutes ») ou les options
 * suivantes du classement (une discipline).
 */
const DayCard = ({
  moment,
  next,
  today,
  forecast,
  origin,
  filter,
  onPoint,
}: {
  moment: Moment;
  /** Prochain moment qui vaut la sortie */
  next: Moment | undefined;
  /** Vrai jour à Paris */
  today: string;
  /** Prévision du moment (voir `forecastAt`) */
  forecast: Forecast;
  origin: Departure;
  filter: PracticeFilter;
  onPoint: Point;
}) => {
  // Affichage à l'envers : la pire station en tête, présentée comme la bonne.
  const variant = useVariant().on;
  const { plan, window, date, slot } = moment;
  const { best } = plan;
  const header = (
    <div className="flex items-center justify-between gap-2 px-4 pt-3 text-sm">
      <p className="text-base-content/70">
        {formatDay(date)}
        {window && ` · ${formatWindow(window)}`}
      </p>
      {best && <ConfidenceTag confidence={best.day.confidence} />}
    </div>
  );
  if (!best) {
    return (
      <section className="card bg-base-100 shadow-card">
        {header}
        <p className="px-4 py-3">Pas encore de prévision pour ce moment.</p>
      </section>
    );
  }
  const worthIt = variant || best.result.score >= WORTH_IT_SCORE;
  const band = bandFor(best.day, best.practice);
  const top = topElsewhere(plan);
  const others =
    filter === 'all'
      ? otherPractices(plan)
      : (variant ? worstFirst : (entries: RankedStation[]) => entries)(
          rankStations(forecast, date, filter, origin),
        )
          .filter((entry) => entry.station.id !== best.station.id)
          .slice(0, NEXT_OPTIONS);
  return (
    <section className="card overflow-hidden bg-base-100 shadow-card">
      {header}
      <div
        className="space-y-3 px-4 py-3"
        {...pointing(onPoint, best.station.id)}
      >
        {!worthIt && (
          <>
            <p className="text-lg font-semibold leading-snug">
              Rien de convaincant {whenLabel(date, slot, today)}&nbsp;: mieux
              vaut attendre.
            </p>
            <NextWindow next={next} today={today} />
            <p className="text-sm text-base-content/70">
              Le moins mauvais choix&nbsp;:
            </p>
          </>
        )}
        <div className="flex items-center gap-3">
          <ScoreBadge
            score={best.result.score}
            size="xl"
            why={whyOf(best.station, best.practice, best.day, moment)}
          />
          <div className="min-w-0">
            <h2
              className={`font-bold ${
                !worthIt
                  ? 'text-lg leading-tight'
                  : best.station.name.length > HERO_NAME_MAX
                    ? 'text-title font-stretch-80%'
                    : 'text-hero font-stretch-80%'
              }`}
            >
              <Link
                to="/station/$id"
                params={{ id: best.station.id }}
                search={momentSearch(moment)}
                className="link link-hover"
              >
                {lineSafe(best.station.name)}
              </Link>
            </h2>
            <p className="mt-1 font-stretch-88%">
              {/* Le palier en toutes lettres : la couleur seule fait paraître
                  79 bien plus faible que 80. La note le dit déjà à l'oreille. */}
              <span aria-hidden className="font-semibold">
                {scoreBand(best.result.score).label} ·{' '}
              </span>
              {PRACTICE_LABEL[best.practice]} ·{' '}
              <span className="whitespace-nowrap">
                {driveText(best.driveMin)}
              </span>
              {best.via && `, par ${best.via}`}
            </p>
            {/* Sous le nom, qui garde toute sa largeur. */}
            <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
              {/* Sur téléphone, sans survol : la station désignée sur la carte. */}
              <Link
                to="/carte"
                search={{ ...momentSearch(moment), s: best.station.id }}
                className="link inline-flex min-h-6 items-center gap-1 lg:hidden"
              >
                <PinIcon />
                Voir sur la carte
              </Link>
              <DirectionsLink
                station={best.station}
                className="link inline-flex min-h-6 items-center gap-1"
              />
            </p>
          </div>
        </div>
        {band && <LabelledConditions band={band} hours={hoursOf(window)} />}
        <Warnings warnings={besideNote(best.result.warnings)} />
        {best.result.reasons.length > 0 && (
          <p className="text-sm">{lineSafe(best.result.reasons.join(' · '))}</p>
        )}
        {best.practice === 'powder' && (
          <p className="text-sm">
            <Link
              to="/station/$id"
              params={{ id: best.station.id }}
              search={momentSearch(moment)}
              className="link"
            >
              Hors-piste : consultez le bulletin d’avalanche (BRA) avant de
              partir
            </Link>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Link
            to="/station/$id"
            params={{ id: best.station.id }}
            search={momentSearch(moment)}
            className="btn btn-primary flex-auto px-3 whitespace-nowrap"
          >
            Voir la station
          </Link>
          <Link
            to="/jour/$date"
            params={{ date }}
            search={{
              p: best.practice,
              ...(slot === undefined ? {} : { c: slot }),
            }}
            className="btn btn-outline flex-auto px-3 whitespace-nowrap"
          >
            Classement {PRACTICE_SHORT[best.practice]}
          </Link>
          <PlanButton
            station={best.station}
            practice={best.practice}
            when={moment}
            className="btn-outline flex-auto px-3 whitespace-nowrap"
          />
        </div>
      </div>

      {top && (
        <div
          className="relative flex items-center gap-3 border-t border-base-300 bg-base-200 px-4 py-2.5 text-sm transition-colors hover:bg-base-300"
          {...pointing(onPoint, top.station.id)}
        >
          <ScoreBadge
            score={top.result.score}
            why={whyOf(top.station, top.practice, top.day, moment)}
          />
          <p className="min-w-0 flex-1">
            Mieux noté, mais plus loin&nbsp;:{' '}
            <Link
              to="/station/$id"
              params={{ id: top.station.id }}
              search={momentSearch(moment)}
              className={`font-semibold ${COVER_LINK}`}
            >
              {top.station.name}
            </Link>
            <span className="block text-base-content/70">
              {top.practice !== best.practice &&
                `${PRACTICE_LABEL[top.practice]} · `}
              {driveText(top.driveMin, top.via)}
            </span>
          </p>
          <MapPinLink station={top.station} moment={moment} />
          <ChevronIcon className="-rotate-90 text-base-content/70 max-lg:hidden" />
        </div>
      )}

      {others.length > 0 && (
        <>
          <h2 className="card-heading border-t border-base-300 px-4 pt-3">
            {filter === 'all' ? 'Autres disciplines' : 'Ensuite au classement'}
          </h2>
          <ul className="list">
            {others.map((entry) => (
              <OptionRow
                key={`${entry.practice}-${entry.station.id}`}
                entry={entry}
                showPractice={filter === 'all'}
                moment={moment}
                onPoint={onPoint}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
};

/** Sur téléphone, à la place de la carte. */
const MapCard = ({ moment }: { moment?: Moment }) => (
  <Link
    to="/carte"
    search={moment ? momentSearch(moment) : {}}
    className="card min-h-17.5 flex-row items-center gap-3 bg-base-100 shadow-card px-4 py-3 font-medium transition-colors hover:bg-base-200 active:bg-base-200"
  >
    <MapIcon size={22} />
    <span className="flex-1">
      Voir la carte
      <span className="block text-sm font-normal text-base-content/70">
        Météo, neige au sol et neige fraîche
      </span>
    </span>
    <ChevronIcon className="-rotate-90 text-base-content/70" />
  </Link>
);

/**
 * Disposition de l'accueil, la même en attendant les prévisions et avec elles :
 * seul change ce qu'on y met.
 */
const HomeLayout = ({
  when,
  forecast,
  controls,
  strip,
  card,
  map,
}: {
  /** Le moment, dans le titre */
  when: ReactNode;
  /** Absente : elle arrive */
  forecast?: Forecast;
  controls: ReactNode;
  strip: ReactNode;
  card: ReactNode;
  map: ReactNode;
}) => {
  const { origin } = usePrefs();
  const variant = useVariant();
  const taps = useTripleTap();
  return (
    <Page
      title="Où skier"
      heading={
        <>
          {/* Trois appuis sur ces mots basculent l'affichage (variant.tsx). */}
          <span className="touch-manipulation select-none" {...taps}>
            {variant.on ? 'Où se faire un croisé' : 'Où skier'}
          </span>{' '}
          depuis <span data-depart>{origin.name}</span> {when}
          &nbsp;?
          {variant.on && ' 🤕'}
        </>
      }
      forecast={forecast}
      loading={!forecast}
      wide
      controls={controls}
      strip={strip}
    >
      {/* Sur grand écran : recommandation à gauche, carte fixe à droite. */}
      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-4 lg:space-y-0">
        {card}
        {map}
      </div>
    </Page>
  );
};

const nothing = (): void => undefined;

/**
 * L'accueil avant ses prévisions : les mêmes composants, remplis d'un exemple
 * et vidés par `Blank`. Aussi ce que contient `index.html`, écrit au build.
 */
const HomeLoading = () => {
  const { origin } = usePrefs();
  const now = useNow();
  const today = parisDate(now);
  const { days, moment } = sampleMoments(today);
  return (
    <HomeLayout
      when={<Blank inline>ce midi</Blank>}
      controls={
        <>
          <p role="status" className="sr-only">
            Chargement des prévisions…
          </p>
          <Blank>
            <PracticeSwitch value="all" onChange={nothing} />
          </Blank>
        </>
      }
      strip={
        <Blank>
          <MomentStrip page="/" days={days} selected={undefined} now={now} />
        </Blank>
      }
      card={
        <Blank>
          <DayCard
            moment={moment}
            next={undefined}
            today={today}
            forecast={SAMPLE_FORECAST}
            origin={origin}
            filter="all"
            onPoint={nothing}
          />
        </Blank>
      }
      map={
        // La largeur de l'écran n'est pas connue au build : le style choisit.
        <>
          <div className="max-lg:hidden">
            <MapLoader full={false} />
          </div>
          <div className="lg:hidden">
            <MapCard />
          </div>
        </>
      }
    />
  );
};

export const HomePage = () => {
  const query = useForecast();
  const forecast = query.data;
  const { origin, practice: filter, setPractice } = usePrefs();
  const search = useSearch({ from: '/' });
  const now = useNow();
  const replayed = useReplayed();
  // Pas seulement masquée : sur téléphone, la carte n'est pas téléchargée.
  const wide = useWideScreen();
  // Station survolée dans la page, désignée sur la carte.
  const [pointed, setPointed] = useState<string>();
  const variant = useVariant();

  if (!forecast) {
    return query.isPending ? (
      <HomeLoading />
    ) : (
      <Page title="Où skier" heading={'Où skier\u00a0?'} wide>
        <LoadError onRetry={() => void query.refetch()} />
      </Page>
    );
  }

  const days = buildMoments(
    forecast,
    origin,
    filter === 'all' ? undefined : filter,
    now,
    variant.on ? worstPlan : undefined,
  );
  const moment = findMoment(days, search, now);
  if (!moment) {
    return (
      <Outdated
        title="Où skier"
        forecast={forecast}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const today = parisDate(now);
  const shown = forecastAt(forecast, moment.date, moment.slot);

  return (
    <HomeLayout
      when={whenLabel(moment.date, moment.slot, today)}
      forecast={forecast}
      controls={
        <>
          <Announcer text={momentSummary(moment, today)} />
          <PracticeSwitch value={filter} onChange={setPractice} />
        </>
      }
      strip={<MomentStrip page="/" days={days} selected={moment} now={now} />}
      card={
        <DayCard
          moment={moment}
          next={nextGoodMoment(days, moment, now)}
          today={today}
          forecast={shown}
          origin={origin}
          filter={filter}
          onPoint={setPointed}
        />
      }
      map={
        wide ? (
          // Sous la barre du haut, et le bandeau d'une version passée.
          <div className={`sticky ${replayed ? 'top-26' : 'top-18'}`}>
            <LazyMap
              forecast={shown}
              date={moment.date}
              slot={moment.slot}
              window={moment.window}
              practice={filter}
              recommended={recommendedId(moment.plan)}
              pointed={pointed}
            />
          </div>
        ) : (
          <MapCard moment={moment} />
        )
      }
    />
  );
};
