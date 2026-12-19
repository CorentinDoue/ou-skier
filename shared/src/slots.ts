import type { Forecast, HourWindow } from './types';

/** Créneaux proposés au choix, dans l'ordre de la journée. */
export const SLOT_LABEL = ['Matin', 'Midi', 'Après-midi'] as const;

/** Fenêtre horaire d'un créneau d'un jour, si ce jour est détaillé. */
export const slotWindow = (
  forecast: Forecast,
  date: string,
  slot: number,
): HourWindow | undefined => {
  for (const station of forecast.stations) {
    const window = station.days.find((day) => day.date === date)?.slots?.[slot]
      ?.window;
    if (window) return window;
  }
  return undefined;
};

/**
 * Prévision ramenée à un créneau d'un jour : pour chaque station, les
 * tranches d'altitude et les notes de ce jour sont celles du créneau. Le
 * classement s'applique ensuite tel quel. Une station sans ce détail n'est
 * pas proposée pour le créneau.
 */
export const forecastAtSlot = (
  forecast: Forecast,
  date: string,
  slot: number,
): Forecast => ({
  ...forecast,
  stations: forecast.stations.map((station) => ({
    ...station,
    days: station.days.flatMap((day) => {
      if (day.date !== date) return [day];
      const detail = day.slots?.[slot];
      if (!detail) return [];
      const { slots: _slots, ...rest } = day;
      return [{ ...rest, bands: detail.bands, practices: detail.practices }];
    }),
  })),
});
