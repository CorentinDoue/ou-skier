import {
  PRACTICE_SHORT,
  STATIONS_BY_ID,
  SKY_LABEL,
  skyOf,
  type DayForecast,
  type Departure,
  type Forecast,
  type HourWindow,
  type Practice,
  type Station,
} from '@ou-skier/shared';
import { Link } from '@tanstack/react-router';
import { formatDay, formatDrive } from '../format';
import {
  forecastAt,
  hoursOf,
  isWeekend,
  momentSearch,
  type When,
} from '../moment';
import { scoreBand, scoreFill } from '../scoreColor';
import { bandFor, whyOf } from '../why';
import { FavoriteButton } from './FavoriteButton';
import { SkyIcon } from './icons';
import { COVER_LINK, Conditions, ScoreBadge } from './ui';

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  timeZone: 'UTC',
});

/** Jours montrés dans la mini-frise. */
export const STRIP_DAYS = 7;

/** Meilleure note d'une journée parmi les disciplines montrées. */
const bestScore = (
  day: DayForecast | undefined,
  practices: Practice[],
): number | undefined => {
  const scores = practices.flatMap((id) => day?.practices[id]?.score ?? []);
  return scores.length > 0 ? Math.max(...scores) : undefined;
};

/** Discipline la mieux notée d'une journée, parmi celles montrées. */
const bestPractice = (
  day: DayForecast,
  practices: Practice[],
): Practice | undefined =>
  practices
    .filter((id) => day.practices[id] !== undefined)
    .sort(
      (a, b) => (day.practices[b]?.score ?? 0) - (day.practices[a]?.score ?? 0),
    )[0];

/**
 * Les sept prochains jours : ciel, meilleure note et neige tombée en 24 h,
 * pour repérer d'un coup d'œil où et quand il neige, et quand il fait beau. Un aperçu, pas un choix : lu
 * d'un bloc par les lecteurs d'écran, sans étape au clavier.
 */
const DayStrip = ({
  days,
  practices,
  window,
}: {
  days: DayForecast[];
  practices: Practice[];
  /** Créneau du premier jour, s'il n'est montré que sur ce créneau */
  window: HourWindow | undefined;
}) => {
  const cells = days.map((day, index) => {
    const practice = bestPractice(day, practices);
    const band = practice && bandFor(day, practice);
    return {
      date: day.date,
      score: bestScore(day, practices),
      snow: band ? Math.round(band.snow24hCm) : 0,
      sky: band && skyOf(band, hoursOf(index === 0 ? window : undefined)),
    };
  });
  return (
    <ol
      role="img"
      aria-label={`${STRIP_DAYS} prochains jours : ${cells
        .map(
          ({ date, score, snow, sky }) =>
            `${formatDay(date).toLowerCase()}, ${
              score === undefined ? 'pas de note' : `note ${score}`
            }${sky ? `, ${SKY_LABEL[sky].toLowerCase()}` : ''}${
              snow >= 1 ? `, ${snow} cm de neige en 24 h` : ''
            }`,
        )
        .join(' ; ')}`}
      className="day-band grid max-w-96 grid-cols-7 text-center text-xs leading-4 tabular-nums"
    >
      {cells.map(({ date, score, snow, sky }) => {
        const weekend = isWeekend(date);
        return (
          <li
            key={date}
            className={`flex flex-col items-center gap-0.5 py-1 ${
              weekend ? 'day-weekend' : ''
            }`}
          >
            <span
              className={weekend ? 'font-semibold' : 'text-base-content/70'}
            >
              {WEEKDAY.format(new Date(`${date}T00:00:00Z`)).replace('.', '')}
            </span>
            {sky ? (
              <SkyIcon kind={sky} size={18} />
            ) : (
              <span className="h-[18px]" />
            )}
            <span
              data-palier={score === undefined ? 'none' : scoreBand(score).id}
              className="note note-xs"
              style={score === undefined ? undefined : scoreFill(score)}
            >
              {score ?? '–'}
            </span>
            <span
              className={
                snow >= 1
                  ? 'font-semibold text-secondary'
                  : 'text-base-content/70'
              }
            >
              {snow >= 1 ? `+${snow}` : '·'}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

/** Ligne de la liste, prête à trier. */
export interface Item {
  station: Station;
  name: string;
  driveMin: number | undefined;
  score: number | undefined;
  /** Prévision au moment montré */
  day: DayForecast | undefined;
  days: DayForecast[];
}

export const StationItem = ({
  item: { station, driveMin, day, days },
  when,
  practices,
  onFavorite,
}: {
  item: Item;
  when: When;
  practices: Practice[];
  onFavorite?: () => void;
}) => (
  <li className="card min-w-0 bg-base-100 py-2 pl-1 pr-3 shadow-card transition-shadow hover:ring-1 hover:ring-primary">
    <div className="flex items-center gap-1">
      <FavoriteButton
        station={station}
        onToggle={onFavorite}
        className="relative z-1 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <h3 className="font-medium leading-snug">
          <Link
            to="/station/$id"
            params={{ id: station.id }}
            search={momentSearch(when)}
            className={COVER_LINK}
          >
            {station.name}
          </Link>
        </h3>
        <p className="text-xs text-base-content/70">
          {driveMin !== undefined && (
            <span className="font-medium whitespace-nowrap text-base-content">
              {formatDrive(driveMin)}
            </span>
          )}
          {driveMin !== undefined && '\u00a0· '}
          {station.massif}
        </p>
      </div>
      <ul className="ml-2 flex shrink-0 gap-2">
        {practices
          .filter((practice) => station.practices.includes(practice))
          .map((practice) => (
            <li key={practice} className="flex flex-col items-center gap-1">
              <ScoreBadge
                score={day?.practices[practice]?.score}
                why={day && whyOf(station, practice, day, when)}
              />
              {practices.length > 1 && (
                <span className="text-xs">{PRACTICE_SHORT[practice]}</span>
              )}
            </li>
          ))}
      </ul>
    </div>
    {/* Sous le nom : les conditions du moment, puis les jours suivants. */}
    <div className="space-y-2 pb-1 pl-11 pt-1">
      <Conditions
        band={
          day && bandFor(day, practices.length === 1 ? practices[0] : undefined)
        }
        window={when.window}
      />
      <DayStrip days={days} practices={practices} window={when.window} />
    </div>
  </li>
);

/** Stations qui proposent une des disciplines, au moment montré. */
export const stationRows = (
  forecast: Forecast,
  when: When,
  practices: Practice[],
  origin: Departure,
): Item[] => {
  const atMoment = new Map(
    forecastAt(forecast, when.date, when.slot).stations.map((item) => [
      item.stationId,
      item.days.find((day) => day.date === when.date),
    ]),
  );
  return forecast.stations.flatMap((item): Item[] => {
    const station = STATIONS_BY_ID[item.stationId];
    if (!station || !practices.some((id) => station.practices.includes(id))) {
      return [];
    }
    const day = atMoment.get(station.id);
    return [
      {
        station,
        name: station.name,
        driveMin: origin.min[station.id],
        score: bestScore(day, practices),
        day,
        // Le premier jour au moment montré : sa note est celle d'à côté.
        days: item.days
          .filter(({ date }) => date >= when.date)
          .slice(0, STRIP_DAYS)
          .map((item) => (item.date === when.date && day ? day : item)),
      },
    ];
  });
};
