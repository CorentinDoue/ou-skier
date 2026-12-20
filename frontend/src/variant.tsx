import {
  PRACTICES,
  rankStations,
  skyOf,
  type DayPlan,
  type Departure,
  type Forecast,
  type Practice,
  type RankedStation,
} from '@ou-skier/shared';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

/** Durée de secousse continue qui bascule l'affichage (ms). */
const SHAKE_MS = 3000;
/** Accélération, hors pesanteur, qui compte comme une secousse (m/s²). */
const SHAKE_MIN = 12;
/** Pause tolérée entre deux à-coups d'une même secousse (ms). */
const SHAKE_GAP_MS = 500;
/** Délai maximal entre le premier et le troisième appui (ms). */
const TAPS_MS = 900;

const VariantContext = createContext<{
  on: boolean;
  toggle: () => void;
}>({ on: false, toggle: () => undefined });

export const useVariant = () => useContext(VariantContext);

/** Secouer le téléphone trois secondes bascule l'affichage. */
const useShake = (onShake: () => void): void => {
  const callback = useRef(onShake);
  callback.current = onShake;
  useEffect(() => {
    // Sur iPhone, les mouvements ne parviennent qu'après une autorisation
    // qu'on ne demande pas : l'écoute reste alors muette.
    if (!('DeviceMotionEvent' in window)) return undefined;
    let start: number | undefined;
    let last = 0;
    const listen = (event: DeviceMotionEvent): void => {
      const pure = event.acceleration;
      const withGravity = event.accelerationIncludingGravity;
      const strength =
        pure?.x != null && pure.y != null && pure.z != null
          ? Math.hypot(pure.x, pure.y, pure.z)
          : withGravity?.x != null &&
              withGravity.y != null &&
              withGravity.z != null
            ? Math.abs(
                Math.hypot(withGravity.x, withGravity.y, withGravity.z) - 9.81,
              )
            : 0;
      const now = event.timeStamp;
      if (start !== undefined && now - last > SHAKE_GAP_MS) start = undefined;
      if (strength < SHAKE_MIN) return;
      last = now;
      start ??= now;
      if (now - start >= SHAKE_MS) {
        start = undefined;
        callback.current();
      }
    };
    window.addEventListener('devicemotion', listen);
    return () => window.removeEventListener('devicemotion', listen);
  }, []);
};

export const VariantProvider = ({ children }: { children: ReactNode }) => {
  const [on, setOn] = useState(false);
  const toggle = (): void => setOn((value) => !value);
  useShake(toggle);
  return (
    <VariantContext.Provider value={{ on, toggle }}>
      {children}
    </VariantContext.Provider>
  );
};

/** Trois appuis rapprochés sur l'élément basculent l'affichage. */
export const useTripleTap = (): { onClick: () => void } => {
  const { toggle } = useVariant();
  const taps = useRef<number[]>([]);
  return {
    onClick: () => {
      const now = Date.now();
      taps.current = [...taps.current, now].filter((t) => now - t < TAPS_MS);
      if (taps.current.length >= 3) {
        taps.current = [];
        toggle();
      }
    },
  };
};

/** Neige humide d'abord, puis dure, puis le reste ; jour blanc en tête. */
const badness = (entry: RankedStation): [number, number] => {
  const { bands } = entry.day;
  const band =
    entry.practice === 'nordic'
      ? bands.nordic
      : (bands.high ?? bands.low ?? bands.nordic);
  const surface = entry.result.surface;
  const snow =
    surface === 'wet' || surface === 'rain' ? 0 : surface === 'hard' ? 1 : 2;
  const white = band && skyOf(band) === 'fog' ? 0 : 1;
  return [snow, white];
};

/** Même classement, à l'envers : les notes ne changent pas, seul l'ordre. */
export const worstFirst = (entries: RankedStation[]): RankedStation[] =>
  [...entries].sort((a, b) => {
    const [snowA, whiteA] = badness(a);
    const [snowB, whiteB] = badness(b);
    return snowA - snowB || whiteA - whiteB || a.result.score - b.result.score;
  });

/** Plan du jour à l'envers : la tête de chaque classement retourné. */
export const worstPlan = (
  forecast: Forecast,
  date: string,
  origin: Departure,
  only?: Practice,
): DayPlan => {
  const byPractice: DayPlan['byPractice'] = {};
  for (const practice of only ? [only] : PRACTICES) {
    const [first] = worstFirst(rankStations(forecast, date, practice, origin));
    if (first) byPractice[practice] = first;
  }
  const [best] = worstFirst(Object.values(byPractice));
  return { date, byPractice, ...(best ? { best } : {}) };
};
