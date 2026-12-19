import {
  CLOUD_LAYER_LABEL,
  ORIGIN_LABEL,
  PRACTICES,
  PRACTICE_LABEL,
  STATIONS_BY_ID,
  SURFACE_LABEL,
  type BandDay,
  type BandId,
  type DayForecast,
  type Origin,
  type StationObservation,
} from '@ski-planner/shared';
import { useParams } from '@tanstack/react-router';
import {
  ConfidenceTag,
  Loading,
  Page,
  ScoreBadge,
  SlotStrip,
} from '../components/ui';
import { useForecast } from '../data';
import { formatDay, formatDrive, formatTemp } from '../format';

const BAND_LABEL: Record<BandId, string> = {
  high: 'Haut',
  low: 'Bas',
  nordic: 'Fond',
};
const BAND_ORDER: BandId[] = ['high', 'low', 'nordic'];
const ORIGINS: Origin[] = ['grenoble', 'praz'];

const BandLine = ({ id, band }: { id: BandId; band: BandDay }) => (
  <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
    <p className="font-medium text-slate-900">
      {BAND_LABEL[id]} · {band.altM} m · {SURFACE_LABEL[band.surface]}
    </p>
    <p className="mt-0.5">
      {band.depthCm !== null && `Hauteur ~${band.depthCm} cm · `}
      fraîche {Math.round(band.powderCm)} cm · 24 h +
      {Math.round(band.snow24hCm)} cm · 72 h +{Math.round(band.snow72hCm)} cm
      {band.rainDayMm >= 0.5 && ` · pluie ${band.rainDayMm} mm`}
      {band.drift >= 0.3 && ' · ventée'}
    </p>
    <p>
      Nuit {formatTemp(band.tMinNightC)} · jour {formatTemp(band.tMaxDayC)} ·
      rafales {band.gustMaxKmh} km/h · soleil {Math.round(band.sunFrac * 100)} %
      {band.freezingLevelM !== null && ` · iso 0° ${band.freezingLevelM} m`}
      {band.cloudLayer &&
        ` · ${CLOUD_LAYER_LABEL[band.cloudLayer].toLowerCase()}`}
    </p>
    <p>
      Météo {id === 'nordic' ? band.weather.nordic : band.weather.alpine}/100 ·
      meilleur créneau{' '}
      {(id === 'nordic' ? band.bestWindow.nordic : band.bestWindow.alpine).join(
        ' h–',
      )}{' '}
      h
    </p>
  </div>
);

const ObservationCard = ({
  observation,
}: {
  observation: StationObservation;
}) => {
  const { avalancheRisk: risk, nordicSlopes: nordic } = observation;
  const lines = [
    observation.depthTopCm !== undefined &&
      `${observation.depthTopCm} cm à ${observation.altTopM} m`,
    observation.depthBottomCm !== undefined &&
      `${observation.depthBottomCm} cm à ${observation.altBottomM} m`,
    observation.snowLabel && `neige ${observation.snowLabel.toLowerCase()}`,
    observation.openPct !== undefined &&
      `domaine ouvert à ${observation.openPct} %`,
    nordic && `fond : ${nordic.open}/${nordic.total} pistes ouvertes`,
    risk &&
      `avalanche ${risk.min === risk.max ? risk.max : `${risk.min}-${risk.max}`}/5`,
  ].filter(Boolean);
  return (
    <section className="rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">
      <p className="font-medium">Bulletin du {formatDay(observation.date)}</p>
      <p className="mt-1 text-slate-600">{lines.join(' · ')}</p>
      <p className="mt-2 text-xs text-slate-500">Source : Skipass</p>
    </section>
  );
};

const DayBlock = ({ day }: { day: DayForecast }) => (
  <details className="group rounded-2xl bg-white ring-1 ring-slate-200">
    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{formatDay(day.date)}</p>
        <div className="mt-1">
          <ConfidenceTag confidence={day.confidence} />
        </div>
      </div>
      {PRACTICES.map((practice) => {
        const result = day.practices[practice];
        if (!result) return null;
        return (
          <div key={practice} className="flex flex-col items-center gap-1">
            <ScoreBadge score={result.score} />
            <span className="text-[10px] text-slate-500">
              {PRACTICE_LABEL[practice].replace('Alpin ', '')}
            </span>
          </div>
        );
      })}
    </summary>
    <div className="space-y-2 px-4 pb-4">
      {BAND_ORDER.map((id) => {
        const band = day.bands[id];
        return band ? <BandLine key={id} id={id} band={band} /> : null;
      })}
      {PRACTICES.map((practice) => {
        const result = day.practices[practice];
        if (!result) return null;
        return (
          <div key={practice} className="text-xs text-slate-600">
            <p>
              <span className="font-medium text-slate-900">
                {PRACTICE_LABEL[practice]} {result.score}
              </span>{' '}
              · neige {result.snowScore} · météo {result.weatherScore}
            </p>
            <SlotStrip slots={day.slots} practice={practice} />
            {result.warnings.map((warning) => (
              <p key={warning} className="text-amber-800">
                {warning}
              </p>
            ))}
          </div>
        );
      })}
    </div>
  </details>
);

export const StationPage = () => {
  const { id } = useParams({ from: '/station/$id' });
  const { data: forecast, isPending } = useForecast();
  const station = STATIONS_BY_ID[id];
  const title = station?.name ?? 'Station inconnue';

  if (!forecast) return <Loading isPending={isPending} title={title} />;

  const stationForecast = forecast.stations.find(
    (item) => item.stationId === id,
  );
  const days = stationForecast?.days;
  return (
    <Page title={title} back forecast={forecast}>
      {station && (
        <section className="rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">
          <p className="font-medium">
            {station.massif} · {station.alt.low}–{station.alt.high} m
          </p>
          <p className="mt-1 text-slate-600">{station.note}</p>
          <p className="mt-2 text-xs text-slate-500">
            {ORIGINS.map(
              (origin) =>
                `${ORIGIN_LABEL[origin]} : ${formatDrive(station.driveMin[origin])}`,
            ).join(' · ')}
          </p>
        </section>
      )}
      {stationForecast?.observation && (
        <ObservationCard observation={stationForecast.observation} />
      )}
      {stationForecast?.weatherPosts && (
        <p className="px-1 text-xs text-slate-500">
          Derniers jours corrigés avec les relevés réels Météo-France :{' '}
          {stationForecast.weatherPosts
            .map((post) => `${post.name} (${post.altM} m)`)
            .join(', ')}
          .
        </p>
      )}
      {!days || days.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">
          Cette station n’est pas encore intégrée.
        </p>
      ) : (
        days.map((day) => <DayBlock key={day.date} day={day} />)
      )}
    </Page>
  );
};
