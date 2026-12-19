import {
  PRACTICES,
  PRACTICE_LABEL,
  SKY_KINDS,
  SKY_LABEL,
  STATIONS_BY_ID,
  gridPoints,
  type Forecast,
  type HourWindow,
  type SkyKind,
  type SnowMap,
  type SnowMapDay,
  type SnowMapSlot,
} from '@ski-planner/shared';
import { useNavigate } from '@tanstack/react-router';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { useSnowMap } from '../data';
import { shownPractices, type PracticeFilter } from '../prefs';
import { formatDay } from '../format';
import { scoreFill } from '../scoreColor';
import { Tabs, bandFor, scoreWhy } from './ui';

type LayerId = 'depth' | 'fresh' | 'sky';

const LAYERS: { id: LayerId; label: string }[] = [
  { id: 'depth', label: 'Neige au sol' },
  { id: 'fresh', label: 'Neige fraîche' },
  { id: 'sky', label: 'Météo' },
];

/** Échelles séquentielles : une seule teinte, du clair au foncé. */
const DEPTH_SCALE: { from: number; color: string; label: string }[] = [
  { from: 1, color: '#cfe3f8', label: '1–20' },
  { from: 20, color: '#9cc5f0', label: '20–50' },
  { from: 50, color: '#5fa2e8', label: '50–100' },
  { from: 100, color: '#257de0', label: '100–150' },
  { from: 150, color: '#12498c', label: '150 +' },
];
const FRESH_SCALE: { from: number; color: string; label: string }[] = [
  { from: 1, color: '#c9efe6', label: '1–5' },
  { from: 5, color: '#8fdccb', label: '5–15' },
  { from: 15, color: '#3fc4a8', label: '15–30' },
  { from: 30, color: '#00997b', label: '30–50' },
  { from: 50, color: '#005c4a', label: '50 +' },
];
const SKY_COLOR: Record<SkyKind, string> = {
  sun: '#f2a600',
  partly: '#f7d27a',
  cloud: '#8793a3',
  snow: '#ffffff',
  rain: '#6a4ce2',
  fog: '#8793a3',
  above: '#f7d27a',
};

const scaleColor = (
  scale: { from: number; color: string }[],
  value: number,
): string | undefined =>
  [...scale].reverse().find((step) => value >= step.from)?.color;

const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const Legend = ({ layer }: { layer: LayerId }) => {
  const items =
    layer === 'sky'
      ? (['sun', 'partly', 'cloud', 'snow', 'rain'] as SkyKind[]).map(
          (kind) => ({ color: SKY_COLOR[kind], label: SKY_LABEL[kind] }),
        )
      : (layer === 'depth' ? DEPTH_SCALE : FRESH_SCALE).map((step) => ({
          color: step.color,
          label: `${step.label} cm`,
        }));
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-700">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1">
          <span
            className="inline-block h-3 w-3 rounded-sm ring-1 ring-slate-300"
            style={{ background: item.color }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
};

const hoursText = ([from, to]: HourWindow): string =>
  `entre ${from} h et ${to} h`;

const note = (
  layer: LayerId,
  day: SnowMapDay | undefined,
  slot: SnowMapSlot | undefined,
): string => {
  if (layer === 'depth') {
    return 'Estimation d’après les hauteurs mesurées (points) et l’altitude de chaque maille. Dernier relevé, indépendant du jour choisi.';
  }
  if (layer === 'fresh') {
    return slot
      ? `Neige prévue ${hoursText(slot.window)} (modèle Open-Meteo, mailles d’environ 3 km).`
      : 'Cumul de neige prévu sur trois jours, jour choisi compris (modèle Open-Meteo, mailles d’environ 3 km).';
  }
  if (slot) {
    return `Ciel dominant ${hoursText(slot.window)}, par maille (modèle Open-Meteo).`;
  }
  return day?.slots
    ? 'Ciel dominant entre 8 h et 17 h, par maille (modèle Open-Meteo).'
    : 'Ciel dominant du jour, nuit comprise, par maille (modèle Open-Meteo).';
};

/** Données du créneau choisi, si la carte le détaille. */
const slotOf = (
  day: SnowMapDay | undefined,
  slot: number | undefined,
): SnowMapSlot | undefined =>
  slot === undefined ? undefined : day?.slots?.[slot];

const MapView = ({
  map,
  forecast,
  layer,
  date,
  slot,
  practice,
}: {
  map: SnowMap;
  forecast: Forecast;
  layer: LayerId;
  date: string;
  slot: number | undefined;
  practice: PracticeFilter;
}) => {
  const container = useRef<HTMLDivElement>(null);
  const leaflet = useRef<L.Map | null>(null);
  const overlay = useRef<L.LayerGroup | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!container.current) return undefined;
    const { grid } = map;
    const instance = L.map(container.current, {
      preferCanvas: true,
      zoomControl: false,
      minZoom: 7,
      maxZoom: 13,
    }).fitBounds(
      [
        [grid.lat0, grid.lon0],
        [
          grid.lat0 + (grid.rows - 1) * grid.dLat,
          grid.lon0 + (grid.cols - 1) * grid.dLon,
        ],
      ],
      { padding: [0, 0] },
    );
    L.control.zoom({ position: 'topright' }).addTo(instance);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
    }).addTo(instance);
    overlay.current = L.layerGroup().addTo(instance);
    leaflet.current = instance;
    return () => {
      instance.remove();
      leaflet.current = null;
    };
  }, [map]);

  useEffect(() => {
    const group = overlay.current;
    if (!group) return;
    group.clearLayers();
    const { grid } = map;
    const day = map.days.find((item) => item.date === date);
    const detail = slotOf(day, slot);

    // Neige fraîche et météo ne sont cartographiées que sur quelques jours.
    const all = gridPoints(grid);
    // Un fichier publié avec une autre grille que celle du site (avant la
    // prochaine lecture de la carte) : mieux vaut ne rien colorier que décaler.
    const cells =
      all.length === map.depthCm.length && (layer === 'depth' || day)
        ? all
        : [];
    cells.forEach(({ lat, lon }, index) => {
      let color: string | undefined;
      let text = '';
      if (layer === 'depth') {
        const value = map.depthCm[index] ?? 0;
        color = scaleColor(DEPTH_SCALE, value);
        text = `≈ ${value} cm au sol`;
      } else if (layer === 'fresh') {
        const value = detail
          ? (detail.snowCm[index] ?? 0)
          : (day?.freshCm[index] ?? 0);
        color = scaleColor(FRESH_SCALE, value);
        text = detail
          ? `${value} cm ${hoursText(detail.window)}`
          : `${value} cm en 3 jours`;
      } else {
        const kind = SKY_KINDS[(detail ?? day)?.sky[index] ?? 2] ?? 'cloud';
        color = SKY_COLOR[kind];
        text = SKY_LABEL[kind];
      }
      if (!color) return;
      L.rectangle(
        [
          [lat - grid.dLat / 2, lon - grid.dLon / 2],
          [lat + grid.dLat / 2, lon + grid.dLon / 2],
        ],
        {
          stroke: false,
          fillColor: color,
          // La neige est blanche : plus opaque pour rester lisible sur le fond.
          fillOpacity: color === '#ffffff' ? 0.85 : 0.6,
        },
      )
        .bindTooltip(`${text} · ${map.elevM[index]} m`)
        .addTo(group);
    });

    if (layer === 'depth') {
      for (const point of map.points) {
        L.circleMarker([point.lat, point.lon], {
          radius: 4,
          color: '#ffffff',
          weight: 1,
          fillColor: scaleColor(DEPTH_SCALE, point.depthCm) ?? '#ffffff',
          fillOpacity: 1,
        })
          .bindTooltip(`${point.name} · ${point.altM} m : ${point.depthCm} cm`)
          .addTo(group);
      }
    }

    for (const item of forecast.stations) {
      const station = STATIONS_BY_ID[item.stationId];
      const stationDay = item.days.find((entry) => entry.date === date);
      if (!station || !stationDay) continue;
      const scores = shownPractices(practice).flatMap((id) => {
        const result = stationDay.practices[id];
        return result ? [{ practice: id, score: result.score, result }] : [];
      });
      if (scores.length === 0) continue;
      const best = Math.max(0, ...scores.map((entry) => entry.score));
      const popup = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = station.name;
      const lines = document.createElement('div');
      lines.textContent = scores
        .map((entry) => `${PRACTICE_LABEL[entry.practice]} ${entry.score}`)
        .join(' · ');
      const link = document.createElement('button');
      link.type = 'button';
      link.textContent = 'Voir la station ›';
      link.style.cssText = 'margin-top:6px;color:#0f2a43;font-weight:600';
      link.addEventListener('click', () => {
        void navigate({ to: '/station/$id', params: { id: station.id } });
      });
      popup.append(name, lines, link);
      // Au survol : pourquoi cette note, discipline par discipline.
      const tip = document.createElement('div');
      const tipName = document.createElement('strong');
      tipName.textContent = station.name;
      tip.append(tipName);
      for (const entry of scores) {
        const why = scoreWhy(entry.result, bandFor(stationDay, entry.practice));
        const title = document.createElement('div');
        title.style.cssText = 'margin-top:4px;font-weight:600';
        title.textContent = `${PRACTICE_LABEL[entry.practice]} : ${entry.score}`;
        tip.append(title);
        for (const line of why ?? []) {
          const row = document.createElement('div');
          row.textContent = line;
          tip.append(row);
        }
      }
      L.marker([station.coords.lat, station.coords.lon], {
        icon: L.divIcon({
          className: '',
          iconSize: [34, 34],
          iconAnchor: [17, 17],
          html: `<div style="width:34px;height:34px;border-radius:17px;background:${scoreFill(best).background};color:${scoreFill(best).color};font:600 13px system-ui;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)">${best}</div>`,
        }),
        alt: station.name,
      })
        .bindTooltip(tip, { direction: 'top', offset: [0, -16] })
        .bindPopup(popup)
        .addTo(group);
    }
  }, [map, forecast, layer, date, slot, practice, navigate]);

  // Sur grand écran, la carte prend la hauteur que laisse la fenêtre : 32rem
  // vont à l'en-tête, à la frise, au titre et à la légende de la carte, et à
  // la marge du bas. Mesuré : sans ce compte, la page défile sans raison.
  return (
    <div
      ref={container}
      className="isolate h-[min(60dvh,30rem)] w-full lg:h-[calc(100dvh-32rem)] lg:min-h-80"
    />
  );
};

/**
 * Carte des conditions : trois couches au choix, et les stations par-dessus.
 * Le jour et la discipline sont ceux choisis en haut de la page.
 */
const SnowMapSection = ({
  forecast,
  date,
  slot,
  practice,
}: {
  forecast: Forecast;
  date: string;
  /** Créneau choisi (0 à 2) ; la journée entière sinon */
  slot?: number;
  practice: PracticeFilter;
}) => {
  const { data: map, isPending } = useSnowMap();
  const [layer, setLayer] = useState<LayerId>('depth');

  if (!map) {
    return (
      <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">
        {isPending ? 'Chargement de la carte…' : 'Carte indisponible.'}
      </p>
    );
  }
  const day = map.days.find((item) => item.date === date);
  const mapped = layer === 'depth' || day !== undefined;
  const detail = slotOf(day, slot);
  const window = detail?.window;
  // Carte publiée avant le détail par créneau : elle montre la journée.
  const missingSlot = layer !== 'depth' && slot !== undefined && !detail;
  return (
    <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
      <div className="space-y-2 px-4 pb-2 pt-3">
        <h2 className="font-semibold">
          Carte · {formatDay(date).toLowerCase()}
          {window && layer !== 'depth' && ` · ${window[0]} h–${window[1]} h`}
        </h2>
        <Tabs<LayerId> options={LAYERS} value={layer} onChange={setLayer} />
      </div>
      <MapView
        map={map}
        forecast={forecast}
        layer={layer}
        date={date}
        slot={slot}
        practice={practice}
      />
      <div className="space-y-2 px-4 py-3">
        <Legend layer={layer} />
        <p className="text-xs text-slate-500">
          {mapped
            ? note(layer, day, detail)
            : 'Cette couche n’est cartographiée que sur les sept prochains jours.'}{' '}
          {mapped &&
            missingSlot &&
            'Pas encore de détail par créneau sur la carte : elle montre la journée. '}
          Les pastilles donnent la{' '}
          {practice === 'all'
            ? 'meilleure note de chaque station'
            : `note de chaque station en ${PRACTICE_LABEL[practice].toLowerCase()}`}
          .
        </p>
      </div>
    </section>
  );
};

export default SnowMapSection;
