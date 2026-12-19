import {
  PRACTICES,
  PRACTICE_LABEL,
  SKY_KINDS,
  SKY_LABEL,
  STATIONS_BY_ID,
  type Forecast,
  type SkyKind,
  type SnowMap,
} from '@ski-planner/shared';
import { useNavigate } from '@tanstack/react-router';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { Loading, Page, Tabs } from '../components/ui';
import { useForecast, useSnowMap } from '../data';
import { formatDay } from '../format';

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
  cloud: '#aab4c0',
  snow: '#257de0',
  rain: '#6a4ce2',
  fog: '#d5dae0',
  above: '#f7d27a',
};

const scaleColor = (
  scale: { from: number; color: string }[],
  value: number,
): string | undefined =>
  [...scale].reverse().find((step) => value >= step.from)?.color;

const scoreColor = (score: number): string => {
  if (score >= 75) return '#059669';
  if (score >= 60) return '#65a30d';
  if (score >= 40) return '#f59e0b';
  return '#94a3b8';
};

const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const Legend = ({ layer }: { layer: LayerId }) => {
  const items =
    layer === 'sky'
      ? (['sun', 'partly', 'cloud', 'snow', 'rain', 'fog'] as SkyKind[]).map(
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
            className="inline-block h-3 w-3 rounded-sm"
            style={{ background: item.color }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
};

const NOTES: Record<LayerId, string> = {
  depth:
    'Estimation d’après les hauteurs mesurées (points) et l’altitude de chaque maille. Dernier relevé, indépendant du jour choisi.',
  fresh:
    'Cumul de neige prévu sur trois jours, jour choisi compris (modèle Open-Meteo, mailles d’environ 6 km).',
  sky: 'Ciel dominant du jour par maille (modèle Open-Meteo).',
};

const MapView = ({
  map,
  forecast,
  layer,
  date,
}: {
  map: SnowMap;
  forecast: Forecast;
  layer: LayerId;
  date: string;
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
    }).fitBounds([
      [grid.lat0, grid.lon0],
      [
        grid.lat0 + (grid.rows - 1) * grid.dLat,
        grid.lon0 + (grid.cols - 1) * grid.dLon,
      ],
    ]);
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
    const day = map.days.find((item) => item.date === date) ?? map.days[0];

    for (let index = 0; index < grid.rows * grid.cols; index += 1) {
      const lat = grid.lat0 + Math.floor(index / grid.cols) * grid.dLat;
      const lon = grid.lon0 + (index % grid.cols) * grid.dLon;
      let color: string | undefined;
      let text = '';
      if (layer === 'depth') {
        const value = map.depthCm[index] ?? 0;
        color = scaleColor(DEPTH_SCALE, value);
        text = `≈ ${value} cm au sol`;
      } else if (layer === 'fresh') {
        const value = day?.freshCm[index] ?? 0;
        color = scaleColor(FRESH_SCALE, value);
        text = `${value} cm en 3 jours`;
      } else {
        const kind = SKY_KINDS[day?.sky[index] ?? 2] ?? 'cloud';
        color = SKY_COLOR[kind];
        text = SKY_LABEL[kind];
      }
      if (!color) continue;
      L.rectangle(
        [
          [lat - grid.dLat / 2, lon - grid.dLon / 2],
          [lat + grid.dLat / 2, lon + grid.dLon / 2],
        ],
        { stroke: false, fillColor: color, fillOpacity: 0.6 },
      )
        .bindTooltip(`${text} · ${map.elevM[index]} m`)
        .addTo(group);
    }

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
      const scores = PRACTICES.flatMap((practice) => {
        const result = stationDay.practices[practice];
        return result ? [{ practice, score: result.score }] : [];
      });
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
      L.marker([station.coords.lat, station.coords.lon], {
        icon: L.divIcon({
          className: '',
          iconSize: [34, 34],
          iconAnchor: [17, 17],
          html: `<div style="width:34px;height:34px;border-radius:17px;background:${scoreColor(best)};color:#fff;font:600 13px system-ui;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)">${best}</div>`,
        }),
        title: station.name,
      })
        .bindPopup(popup)
        .addTo(group);
    }
  }, [map, forecast, layer, date, navigate]);

  return <div ref={container} className="h-[62dvh] w-full" />;
};

const MapPage = () => {
  const { data: forecast, isPending } = useForecast();
  const { data: map, isPending: mapPending } = useSnowMap();
  const [layer, setLayer] = useState<LayerId>('depth');
  const [picked, setPicked] = useState<string>();

  if (!forecast) return <Loading isPending={isPending} title="Carte" />;
  if (!map) return <Loading isPending={mapPending} title="Carte" />;

  const date = picked ?? map.days[0]?.date ?? forecast.today;
  return (
    <Page title="Carte" forecast={forecast} flush>
      <div className="space-y-2 px-4 py-3">
        <Tabs<LayerId> options={LAYERS} value={layer} onChange={setLayer} />
        <Tabs<string>
          options={map.days.map((day) => ({
            id: day.date,
            label: SHORT_DAY.format(new Date(`${day.date}T00:00:00Z`)),
          }))}
          value={date}
          onChange={setPicked}
        />
      </div>
      <MapView map={map} forecast={forecast} layer={layer} date={date} />
      <div className="space-y-2 px-4 py-3">
        <Legend layer={layer} />
        <p className="text-xs text-slate-500">
          {NOTES[layer]} Les pastilles donnent la meilleure note de chaque
          station le {formatDay(date).toLowerCase()}.
        </p>
      </div>
    </Page>
  );
};

export default MapPage;
