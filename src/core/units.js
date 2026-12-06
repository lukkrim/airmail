// Distances in the player's chosen unit. Everything is stored in km.
import { settings } from './settings.js';

const KM_PER_MI = 1.609344;

export const unit = () => settings.units;                 // 'km' or 'mi'
export const toUnit = (km) => (settings.units === 'mi' ? km / KM_PER_MI : km);
export const num = (km) => Math.round(toUnit(km)).toLocaleString('en-US');

// "1,234 km" / "767 mi"
export const dist = (km) => `${num(km)} ${settings.units}`;

// One decimal under 100 ("10.2 km"), for the Daily Sky where flights are short and close.
export const numFine = (km) => {
  const v = toUnit(km);
  return v < 100 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US');
};
export const distFine = (km) => `${numFine(km)} ${settings.units}`;
