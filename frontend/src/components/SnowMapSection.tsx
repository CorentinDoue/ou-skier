import {
  PRACTICES,
  PRACTICE_LABEL,
  SKY_KINDS,
  SKY_LABEL,
  STATIONS_BY_ID,
  WORTH_IT_SCORE,
  enabledStations,
  gridPoints,
  type Forecast,
  type HourWindow,
  type SkyKind,
  type SnowMap,
  type SnowMapDay,
  type SnowMapSlot,
} from '@ou-skier/shared';
import { Link, useNavigate } from '@tanstack/react-router';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { useOrigins, useSnowMap } from '../data';
import { shownPractices, usePrefs, type PracticeFilter } from '../prefs';
import { formatDay } from '../format';
import { FOCUS_SIZE, PIN_SIZE, numberedPins } from '../mapPins';
import { formatWindow, momentSearch } from '../moment';
import { scoreBand, scoreFill, scoreName } from '../scoreColor';
import { OSM_COPYRIGHT } from '../sources';
import { RAIN } from '../weatherColors';
import { whyOf } from '../why';
import { useDialogs } from './dialogs';
import { MAP_ERROR, MapLoader } from './LazyMap';
import { RadioTabs } from './RadioTabs';
import { LoadError } from './states';

type LayerId = 'depth' | 'fresh' | 'sky';

const LAYERS: { id: LayerId; label: string }[] = [
  { id: 'sky', label: 'Météo' },
  { id: 'depth', label: 'Neige au sol' },
  { id: 'fresh', label: 'Neige fraîche' },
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
  rain: RAIN,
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
          label: step.label,
        }));
  return (
    <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-xs whitespace-nowrap">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1">
          <span
            className="inline-block h-3 w-3 rounded-sm ring-1 ring-base-300"
            style={{ background: item.color }}
          />
          {item.label}
        </span>
      ))}
      {layer !== 'sky' && <span>cm</span>}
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

/** Cadre de départ : toutes les stations proposées, pas la grille de neige. */
const stationBounds = (): L.LatLngBounds =>
  L.latLngBounds(
    enabledStations().map(({ coords }): [number, number] => [
      coords.lat,
      coords.lon,
    ]),
  );

/** Contenu d'une pastille : sa note, ou un point quand la place manque. */
const pinContent = (
  station: string,
  score: number,
  numbered: boolean,
  focused: boolean,
): HTMLElement => {
  const root = document.createElement('div');
  root.className = 'flex size-full items-center justify-center';
  const mark = document.createElement('span');
  mark.ariaHidden = 'true';
  if (numbered) {
    mark.className = `flex size-full items-center justify-center rounded-full font-bold tabular-nums font-stretch-82% ${
      focused
        ? 'border-3 border-primary text-sm shadow-lg ring-3 ring-white'
        : 'border-[1.5px] border-white text-xs shadow-md'
    }`;
    mark.textContent = String(score);
    Object.assign(mark.style, scoreFill(score));
  } else {
    // La zone à toucher garde la taille d'une pastille.
    mark.className =
      'size-3 rounded-full border-[1.5px] border-white bg-slate-500 shadow-md';
    if (score >= WORTH_IT_SCORE) {
      mark.style.background = scoreFill(score).background;
    }
  }
  const name = document.createElement('span');
  name.className = 'sr-only';
  name.textContent = `${station} : ${scoreName(score)}`;
  root.append(mark, name);
  return root;
};

/** Point de départ : une maison, dans la couleur de la barre du haut. */
const departureIcon = (name: string): L.DivIcon => {
  const root = document.createElement('div');
  root.className =
    'flex size-full items-center justify-center rounded-lg border-2 border-white bg-primary text-primary-content shadow-md';
  root.innerHTML =
    '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/></svg>';
  const label = document.createElement('span');
  label.className = 'sr-only';
  label.textContent = name;
  root.append(label);
  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: root,
  });
};

/** Où placer le départ : sa position, ou celle de la station qui sert de départ. */
const useDepartureCoords = ():
  { name: string; lat: number; lon: number } | undefined => {
  const { origin } = usePrefs();
  const station = origin.id.startsWith('station:')
    ? STATIONS_BY_ID[origin.id.slice('station:'.length)]
    : undefined;
  const known =
    origin.lat !== undefined && origin.lon !== undefined
      ? { lat: origin.lat, lon: origin.lon }
      : station?.coords;
  // Départ enregistré avant l'ajout des positions : on le retrouve dans la table.
  const { data: table } = useOrigins(known === undefined);
  const found = table?.origins.find((item) => item.id === origin.id);
  const coords = known ?? found;
  return coords && { name: origin.name, lat: coords.lat, lon: coords.lon };
};

/**
 * Ordre des pastilles, de bas en haut : points, notes (la meilleure
 * au-dessus), départ, station mise en avant. Leaflet y ajoute la position à
 * l'écran, d'où les grands écarts.
 */
const STACK = {
  score: 1000,
  numbered: 200_000,
  departure: 400_000,
  focus: 600_000,
};

/** Opacité des autres stations quand on en désigne une. */
const DIMMED = 0.55;

/** Durée d'affichage de l'aide, après un coup de molette sur la carte. */
const HINT_MS = 1500;

const MapView = ({
  map,
  forecast,
  layer,
  date,
  slot,
  window,
  practice,
  recommended,
  pointed,
  onMapTap,
  full,
}: {
  map: SnowMap;
  forecast: Forecast;
  layer: LayerId;
  date: string;
  slot: number | undefined;
  /** Heures du créneau choisi */
  window: HourWindow | undefined;
  practice: PracticeFilter;
  recommended: string | undefined;
  pointed: string | undefined;
  onMapTap: (() => void) | undefined;
  full: boolean;
}) => {
  const container = useRef<HTMLDivElement>(null);
  const leaflet = useRef<L.Map | null>(null);
  const overlay = useRef<L.LayerGroup | null>(null);
  const pins = useRef<L.LayerGroup | null>(null);
  /** Redessine les pastilles en place, sans fermer la fenêtre ouverte. */
  const redraw = useRef<(() => void) | null>(null);
  // Derniers connus, lus au moment du dessin ou de l'appui : la carte et ses
  // pastilles ne sont pas recréées quand ils changent.
  const focus = pointed ?? recommended;
  const dimmed = pointed !== undefined;
  const focused = useRef({ focus, dimmed });
  const tap = useRef(onMapTap);
  useEffect(() => {
    tap.current = onMapTap;
  }, [onMapTap]);
  const departure = useDepartureCoords();
  const [hint, setHint] = useState(false);
  const navigate = useNavigate();
  const { openWhy } = useDialogs();

  useEffect(() => {
    const element = container.current;
    if (!element) return undefined;
    const instance = L.map(element, {
      preferCanvas: true,
      zoomControl: false,
      minZoom: 7,
      maxZoom: 13,
      // Quarts de niveau : le cadre des stations remplit mieux la carte, et
      // plus de notes y tiennent.
      zoomSnap: 0.25,
      // Dans une page, un doigt fait défiler la page ; deux doigts la carte.
      dragging: full || !matchMedia('(pointer: coarse)').matches,
    }).fitBounds(stationBounds(), {
      padding: [PIN_SIZE / 2 + 1, PIN_SIZE / 2 + 1],
    });
    L.control.zoom({ position: 'topright' }).addTo(instance);
    // Sans la mention facultative de Leaflet, qui cachait une station au sud.
    instance.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: `© <a href="${OSM_COPYRIGHT}" target="_blank" rel="noreferrer">les contributeurs d’OpenStreetMap</a>`,
    }).addTo(instance);
    overlay.current = L.layerGroup().addTo(instance);
    pins.current = L.layerGroup().addTo(instance);
    // Un appui sur la carte, hors pastille, revient à la recommandation.
    instance.on('click', () => tap.current?.());
    leaflet.current = instance;
    // La place de la carte change avec la légende, ou l'écran qu'on tourne.
    const resize = new ResizeObserver(() =>
      instance.invalidateSize({ pan: false }),
    );
    resize.observe(element);

    // Dans une page, la molette fait défiler la page : le zoom de Leaflet n'en
    // voit rien sans Ctrl ou ⌘ (le pincement d'un pavé tactile compte comme
    // Ctrl). Une aide le dit un instant.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent): void => {
      clearTimeout(timer);
      if (event.ctrlKey || event.metaKey) {
        setHint(false);
        return;
      }
      event.stopPropagation();
      setHint(true);
      timer = setTimeout(() => setHint(false), HINT_MS);
    };
    if (!full) {
      element.addEventListener('wheel', onWheel, {
        capture: true,
        passive: true,
      });
    }
    return () => {
      clearTimeout(timer);
      element.removeEventListener('wheel', onWheel, { capture: true });
      resize.disconnect();
      instance.remove();
      leaflet.current = null;
    };
  }, [full]);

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
  }, [map, layer, date, slot]);

  useEffect(() => {
    const instance = leaflet.current;
    const group = pins.current;
    if (!instance || !group) return undefined;
    group.clearLayers();
    const entries: {
      id: string;
      name: string;
      score: number;
      marker: L.Marker;
      /** Aspect en place, pour ne redessiner que ce qui change */
      look?: string;
    }[] = [];
    for (const item of forecast.stations) {
      const station = STATIONS_BY_ID[item.stationId];
      const stationDay = item.days.find((entry) => entry.date === date);
      if (!station || !stationDay) continue;
      const scores = shownPractices(practice).flatMap((id) => {
        const result = stationDay.practices[id];
        return result ? [{ practice: id, score: result.score }] : [];
      });
      if (scores.length === 0) continue;
      const best = Math.max(0, ...scores.map((entry) => entry.score));
      const popup = document.createElement('div');
      popup.className = 'space-y-2';
      const name = document.createElement('strong');
      name.className = 'block text-sm';
      name.textContent = station.name;
      popup.append(name);
      // Une ligne par discipline ; la note ouvre son explication.
      for (const { practice: id, score } of scores) {
        const row = document.createElement('div');
        row.className = 'flex items-center gap-2';
        const badge = document.createElement('button');
        badge.type = 'button';
        badge.className = 'note h-7 min-w-9 cursor-pointer px-1.5 text-sm';
        badge.dataset.palier = scoreBand(score).id;
        Object.assign(badge.style, scoreFill(score));
        badge.textContent = String(score);
        badge.setAttribute('aria-label', `${scoreName(score)} — pourquoi ?`);
        badge.setAttribute('aria-haspopup', 'dialog');
        const why = whyOf(station, id, stationDay, { slot, window });
        badge.addEventListener('click', () => {
          if (why) openWhy(why, badge);
        });
        const label = document.createElement('span');
        label.textContent = PRACTICE_LABEL[id];
        row.append(badge, label);
        popup.append(row);
      }
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'btn btn-primary btn-sm';
      link.textContent = 'Voir la station';
      link.addEventListener('click', () => {
        void navigate({
          to: '/station/$id',
          params: { id: station.id },
          search: momentSearch({ date, slot }),
        });
      });
      popup.append(link);
      entries.push({
        id: station.id,
        name: station.name,
        score: best,
        marker: L.marker([station.coords.lat, station.coords.lon], {
          riseOnHover: true,
          // À droite, la place des boutons de zoom : la croix de la fenêtre
          // ne vient pas s'y coller.
        }).bindPopup(popup, {
          autoPanPaddingTopLeft: [16, 16],
          autoPanPaddingBottomRight: [56, 16],
        }),
      });
    }
    // Les notes qui tiennent dépendent du zoom : revues à chaque changement.
    const draw = (): void => {
      const target = entries.find(
        (entry) => entry.id === focused.current.focus,
      );
      const numbered = numberedPins(
        entries.map(({ id, score, marker }) => {
          const { x, y } = instance.project(marker.getLatLng());
          return { id, score, x, y };
        }),
        target?.id,
      );
      for (const entry of entries) {
        const isNumbered = numbered.has(entry.id);
        const isTarget = entry === target;
        entry.marker.setOpacity(
          target && !isTarget && focused.current.dimmed ? DIMMED : 1,
        );
        const look = `${isNumbered} ${isTarget}`;
        if (entry.look === look) continue;
        entry.look = look;
        const size = isTarget ? FOCUS_SIZE : PIN_SIZE;
        entry.marker.setIcon(
          L.divIcon({
            className: '',
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
            html: pinContent(entry.name, entry.score, isNumbered, isTarget),
          }),
        );
        entry.marker.setZIndexOffset(
          isTarget
            ? STACK.focus
            : (isNumbered ? STACK.numbered : 0) + entry.score * STACK.score,
        );
      }
    };
    draw();
    for (const { marker } of entries) marker.addTo(group);
    instance.on('zoomend', draw);
    redraw.current = draw;
    return () => {
      instance.off('zoomend', draw);
      redraw.current = null;
    };
  }, [forecast, date, slot, window, practice, navigate, openWhy]);

  // La recommandation est agrandie et passe devant. Une station désignée dans
  // une liste, ou par l'adresse, prend sa place et estompe les autres : sinon
  // toutes les notes restent lisibles, pour comparer.
  useEffect(() => {
    focused.current = { focus, dimmed };
    redraw.current?.();
    // Hors du cadre (carte zoomée ailleurs) : ramenée à l'écran.
    const station = focus === undefined ? undefined : STATIONS_BY_ID[focus];
    if (!station) return;
    const margin = FOCUS_SIZE / 2 + 4;
    leaflet.current?.panInside([station.coords.lat, station.coords.lon], {
      padding: [margin, margin],
    });
  }, [focus, dimmed]);

  useEffect(() => {
    const instance = leaflet.current;
    if (!instance || !departure) return undefined;
    const label = `Départ : ${departure.name}`;
    const marker = L.marker([departure.lat, departure.lon], {
      icon: departureIcon(label),
      zIndexOffset: STACK.departure,
      // Un repère, pas un bouton : hors du parcours au clavier.
      keyboard: false,
    })
      .bindTooltip(label, { direction: 'top', offset: [0, -14] })
      .addTo(instance);
    return () => {
      marker.remove();
    };
    // `full` : la carte est recréée quand il change.
  }, [departure?.name, departure?.lat, departure?.lon, full]);

  // Sur grand écran, la carte prend la hauteur que laisse la fenêtre : 35rem
  // vont à l'en-tête, à la frise, au titre et à la légende de la carte, et à
  // la marge du bas. Mesuré : sans ce compte, la page défile sans raison.
  return (
    <div
      className={`relative isolate ${
        full
          ? 'min-h-72 flex-1'
          : 'h-[min(60dvh,30rem)] lg:h-[calc(100dvh-35rem)] lg:min-h-80'
      }`}
    >
      <div
        ref={container}
        role="region"
        aria-label="Carte des stations"
        // Prioritaire : la feuille de style de Leaflet impose sa position.
        // Isolée : ses couches (jusqu'à 1000) restent sous l'aide.
        className="absolute! inset-0 isolate"
      />
      {hint && (
        <p
          aria-hidden
          className="badge badge-neutral pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap"
        >
          Ctrl ou ⌘ + molette pour zoomer
        </p>
      )}
    </div>
  );
};

export interface SnowMapProps {
  forecast: Forecast;
  date: string;
  /** Créneau choisi (0 à 2) ; la journée entière sinon */
  slot?: number;
  /** Heures de ce créneau */
  window?: HourWindow;
  practice: PracticeFilter;
  /** Station recommandée, mise en avant d'office */
  recommended?: string;
  /** Station désignée (survolée, ou choisie dans une liste) */
  pointed?: string;
  /** Appui sur la carte, hors des pastilles */
  onMapTap?: () => void;
  /** Page entière, tous les gestes permis ; sinon un encart dans une page */
  full?: boolean;
}

/**
 * Carte des conditions : trois couches au choix, et les stations par-dessus.
 * Le jour et la discipline sont ceux choisis en haut de la page.
 */
const SnowMapSection = ({
  forecast,
  date,
  slot,
  window,
  practice,
  recommended,
  pointed,
  onMapTap,
  full = false,
}: SnowMapProps) => {
  const { data: map, isPending, refetch } = useSnowMap();
  const [layer, setLayer] = useState<LayerId>('sky');

  if (!map) {
    return isPending ? (
      <MapLoader full={full} />
    ) : (
      <div className={full ? 'px-4' : ''}>
        <LoadError message={MAP_ERROR} onRetry={() => void refetch()} />
      </div>
    );
  }
  const day = map.days.find((item) => item.date === date);
  const mapped = layer === 'depth' || day !== undefined;
  const detail = slotOf(day, slot);
  const mappedWindow = detail?.window;
  // Carte publiée avant le détail par créneau : elle montre la journée.
  const missingSlot = layer !== 'depth' && slot !== undefined && !detail;
  const about = (
    <>
      {mapped
        ? note(layer, day, detail)
        : 'Cette couche n’est cartographiée que sur les sept prochains jours.'}{' '}
      {mapped &&
        missingSlot &&
        'Pas encore de détail par créneau sur la carte : elle montre la journée. '}
      La maison marque le départ. Les pastilles donnent la{' '}
      {practice === 'all'
        ? 'meilleure note de chaque station'
        : `note de chaque station en ${PRACTICE_LABEL[practice].toLowerCase()}`}
      . Point gris : note sous {WORTH_IT_SCORE}. Point de couleur : zoomez pour
      lire sa note.
    </>
  );
  const tabs = (
    <RadioTabs<LayerId>
      label="Couche de la carte"
      options={LAYERS}
      value={layer}
      onChange={setLayer}
    />
  );
  const view = (
    <MapView
      map={map}
      forecast={forecast}
      layer={layer}
      date={date}
      slot={slot}
      window={window}
      practice={practice}
      recommended={recommended}
      pointed={pointed}
      onMapTap={onMapTap}
      full={full}
    />
  );
  if (full) {
    return (
      <section aria-label="Carte" className="flex flex-1 flex-col">
        <div className="mx-auto w-full max-w-2xl px-4 py-1.5">{tabs}</div>
        {view}
        {/* Une seule ligne : la légende, qui se déplie sur son explication. */}
        <details className="collapse collapse-arrow rounded-none bg-base-100">
          <summary className="collapse-title min-h-0 px-4 py-2.5 pr-10 after:top-4! after:end-4!">
            <span className="sr-only">Lire cette carte. </span>
            <Legend layer={layer} />
            {/* Les points sans chiffre ne se devinent pas : dit sans déplier. */}
            <span className="mt-1 block text-xs text-base-content/70">
              Maison : départ · point gris : note sous {WORTH_IT_SCORE} · point
              de couleur : zoomez pour lire la note
            </span>
          </summary>
          <p className="collapse-content px-4 text-xs">{about}</p>
        </details>
      </section>
    );
  }
  return (
    <section className="card overflow-hidden bg-base-100 shadow-card">
      <div className="space-y-2 px-4 pb-2 pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="card-heading">
            Carte · {formatDay(date).toLowerCase()}
            {mappedWindow &&
              layer !== 'depth' &&
              ` · ${formatWindow(mappedWindow)}`}
          </h2>
          <Link
            to="/carte"
            search={momentSearch({ date, slot })}
            className="link inline-flex min-h-6 items-center text-sm"
          >
            Agrandir
          </Link>
        </div>
        {tabs}
      </div>
      {view}
      <div className="space-y-2 px-4 py-3">
        <Legend layer={layer} />
        <p className="text-xs text-base-content/70">{about}</p>
      </div>
    </section>
  );
};

export default SnowMapSection;
