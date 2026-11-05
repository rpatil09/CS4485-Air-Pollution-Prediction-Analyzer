// The 23 Texas locations. Only Dallas is real; the rest are mock placeholders.
export const DAYS_IN_PERIOD = 2192 // Jan 1, 2019 – Dec 31, 2024

export type Location = {
  name: string
  lat: number
  lon: number
  matchedDays: number
  avgPm25: number
  modelMae: number | null // null = no trained model yet
  real: boolean
}

export const locations: Location[] = [
  { name: 'Dallas', lat: 32.78, lon: -96.8, matchedDays: 2013, avgPm25: 9.1, modelMae: 3.19, real: true },
  { name: 'Abilene', lat: 32.45, lon: -99.73, matchedDays: 1974, avgPm25: 9.3, modelMae: null, real: false },
  { name: 'Amarillo', lat: 35.22, lon: -101.83, matchedDays: 1857, avgPm25: 11.2, modelMae: null, real: false },
  { name: 'Austin', lat: 30.27, lon: -97.74, matchedDays: 1494, avgPm25: 7.3, modelMae: null, real: false },
  { name: 'Beaumont', lat: 30.08, lon: -94.13, matchedDays: 1676, avgPm25: 7.6, modelMae: null, real: false },
  { name: 'Brownsville', lat: 25.9, lon: -97.5, matchedDays: 1516, avgPm25: 9.3, modelMae: null, real: false },
  { name: 'Corpus Christi', lat: 27.8, lon: -97.4, matchedDays: 1538, avgPm25: 7.3, modelMae: null, real: false },
  { name: 'Denton', lat: 33.21, lon: -97.13, matchedDays: 1565, avgPm25: 6.3, modelMae: null, real: false },
  { name: 'El Paso', lat: 31.76, lon: -106.49, matchedDays: 1921, avgPm25: 8.1, modelMae: null, real: false },
  { name: 'Fort Worth', lat: 32.76, lon: -97.33, matchedDays: 1776, avgPm25: 10.8, modelMae: null, real: false },
  { name: 'Galveston', lat: 29.3, lon: -94.8, matchedDays: 2022, avgPm25: 8.1, modelMae: null, real: false },
  { name: 'Houston', lat: 29.76, lon: -95.37, matchedDays: 1794, avgPm25: 8.4, modelMae: null, real: false },
  { name: 'Laredo', lat: 27.51, lon: -99.51, matchedDays: 1851, avgPm25: 9.1, modelMae: null, real: false },
  { name: 'Longview', lat: 32.5, lon: -94.74, matchedDays: 2004, avgPm25: 9.5, modelMae: null, real: false },
  { name: 'Lubbock', lat: 33.58, lon: -101.86, matchedDays: 1768, avgPm25: 9.6, modelMae: null, real: false },
  { name: 'McAllen', lat: 26.2, lon: -98.23, matchedDays: 1656, avgPm25: 9.4, modelMae: null, real: false },
  { name: 'Midland', lat: 32.0, lon: -102.08, matchedDays: 1801, avgPm25: 9.2, modelMae: null, real: false },
  { name: 'San Angelo', lat: 31.46, lon: -100.44, matchedDays: 1965, avgPm25: 7.1, modelMae: null, real: false },
  { name: 'San Antonio', lat: 29.42, lon: -98.49, matchedDays: 1945, avgPm25: 10.9, modelMae: null, real: false },
  { name: 'Tyler', lat: 32.35, lon: -95.3, matchedDays: 1990, avgPm25: 8.4, modelMae: null, real: false },
  { name: 'Victoria', lat: 28.8, lon: -97.0, matchedDays: 1938, avgPm25: 9.7, modelMae: null, real: false },
  { name: 'Waco', lat: 31.55, lon: -97.15, matchedDays: 1588, avgPm25: 6.6, modelMae: null, real: false },
  { name: 'Wichita Falls', lat: 33.91, lon: -98.49, matchedDays: 1647, avgPm25: 7.1, modelMae: null, real: false },
]

// Simplified Texas border as [longitude, latitude] points, clockwise from the NW panhandle corner.
export const texasOutline: [number, number][] = [
  [-103.04, 36.5], [-100.0, 36.5], [-100.0, 34.56], [-99.2, 34.3], [-98.5, 34.1],
  [-97.0, 33.85], [-95.9, 33.85], [-94.48, 33.64], [-94.04, 33.55], [-94.04, 31.99],
  [-93.8, 31.5], [-93.6, 30.9], [-93.84, 29.7], [-94.7, 29.35], [-95.3, 28.9],
  [-96.4, 28.4], [-97.2, 27.6], [-97.4, 26.9], [-97.15, 25.95], [-97.8, 26.05],
  [-98.6, 26.25], [-99.1, 26.5], [-99.5, 27.5], [-100.3, 28.4], [-100.9, 29.37],
  [-101.7, 29.77], [-102.4, 29.8], [-103.1, 28.98], [-104.0, 29.4], [-104.6, 30.0],
  [-106.0, 31.4], [-106.63, 31.98], [-103.06, 32.0],
]