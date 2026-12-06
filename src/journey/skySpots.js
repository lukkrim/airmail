// Places for the Daily Sky: coasts, ridges, valleys and a few cities, each with
// a throw direction that heads over the interesting land. dailySky.js picks one
// a day from this list in a seeded order, so everyone gets the same spot.
// Adding spots changes the order of future days, so add them at the end and
// expect the days after the change to differ. Check new spots and bearings
// with scripts/sim/sky-spots.mjs (and sky-bearings.mjs to try directions).
// Daily Sky courses are at true scale: one game unit is 8 m.
export const SKY_METRES_PER_UNIT = 8;

export const SKY_SPOTS = [
  { name: 'Big Sur coast', country: 'United States', lat: 36.27, lon: -121.81, bearing: 140 },
  { name: 'Fjords east of Bergen', country: 'Norway', lat: 60.39, lon: 5.33, bearing: 135 },
  { name: 'Interlaken to the Jungfrau', country: 'Switzerland', lat: 46.69, lon: 7.86, bearing: 175 },
  { name: 'Lake District', country: 'United Kingdom', lat: 54.6, lon: -3.14, bearing: 200 },
  { name: 'Tuscan hills', country: 'Italy', lat: 43.47, lon: 11.25, bearing: 150 },
  { name: 'Iowa farmland', country: 'United States', lat: 41.6, lon: -93.6, bearing: 270 },
  { name: 'Cliffs of Moher', country: 'Ireland', lat: 52.97, lon: -9.43, bearing: 20 },
  { name: 'Dune du Pilat', country: 'France', lat: 44.59, lon: -1.21, bearing: 10 },
  { name: 'Amalfi coast', country: 'Italy', lat: 40.63, lon: 14.6, bearing: 260 },
  { name: 'Table Mountain', country: 'South Africa', lat: -33.96, lon: 18.4, bearing: 30 },
  { name: 'Lake Kawaguchi to Mount Fuji', country: 'Japan', lat: 35.51, lon: 138.76, bearing: 160 },
  { name: 'Queenstown', country: 'New Zealand', lat: -45.03, lon: 168.66, bearing: 310 },
  { name: 'Isle of Skye', country: 'United Kingdom', lat: 57.27, lon: -6.2, bearing: 330 },
  { name: 'Dolomites', country: 'Italy', lat: 46.55, lon: 11.85, bearing: 150 },
  { name: 'Grand Canyon', country: 'United States', lat: 36.06, lon: -112.14, bearing: 0 },
  { name: 'Yosemite Valley', country: 'United States', lat: 37.73, lon: -119.6, bearing: 80 },
  { name: 'Banff', country: 'Canada', lat: 51.18, lon: -115.57, bearing: 300 },
  { name: "Ko'olau Range, O'ahu", country: 'United States', lat: 21.37, lon: -157.8, bearing: 320 },
  { name: 'Cappadocia', country: 'Turkey', lat: 38.64, lon: 34.83, bearing: 60 },
  { name: 'High Atlas', country: 'Morocco', lat: 31.2, lon: -7.9, bearing: 180 },
  { name: 'Fitz Roy, Patagonia', country: 'Argentina', lat: -49.33, lon: -72.89, bearing: 290 },
  { name: 'Great Ocean Road', country: 'Australia', lat: -38.68, lon: 143.1, bearing: 290 },
  { name: 'Blue Mountains', country: 'Australia', lat: -33.72, lon: 150.31, bearing: 270 },
  { name: 'San Francisco', country: 'United States', lat: 37.8, lon: -122.47, bearing: 100 },
  { name: 'Sintra coast', country: 'Portugal', lat: 38.78, lon: -9.5, bearing: 180 },
  { name: 'White Cliffs of Dover', country: 'United Kingdom', lat: 51.13, lon: 1.35, bearing: 320 },
  { name: 'Vík', country: 'Iceland', lat: 63.42, lon: -19.0, bearing: 90 },
  { name: 'Reine, Lofoten', country: 'Norway', lat: 67.93, lon: 13.09, bearing: 195 },
  { name: 'Pokhara to the Annapurnas', country: 'Nepal', lat: 28.21, lon: 83.96, bearing: 0 },
  { name: 'Drakensberg', country: 'South Africa', lat: -28.75, lon: 28.9, bearing: 250 },
  { name: 'Hallstatt', country: 'Austria', lat: 47.56, lon: 13.65, bearing: 180 },
  { name: 'Chamonix to Mont Blanc', country: 'France', lat: 45.92, lon: 6.87, bearing: 150 }
];
