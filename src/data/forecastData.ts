export type DayPoint = {
  date: string
  observed: number | null
  predicted: number | null
}

const observedValues = [
  19.4, 13.6, 22.2, 9.0, 6.8, 10.6, 10.5, 10.5, 5.0, 6.3, 5.2, 6.6, 8.4, 14.0,
  7.2, 6.4, 6.5, 13.8, 10.0, 9.4, 14.9, 7.8, 8.2, 9.8, 7.4, 7.6, 8.5, 12.8,
  8.9, 4.5,
]

export const chartData: DayPoint[] = observedValues.map((value, i) => ({
  date: `Dec ${i + 2}`,
  observed: value,
  predicted: i === observedValues.length - 1 ? value : null,
}))
chartData.push({ date: 'Jan 1', observed: null, predicted: 5.0 })

export const forecast = {
  value: 5.0,
  aqi: 28,
  category: 'Good',
  dateLabel: 'Wednesday, Jan 1, 2025',
  lastObservation: 'Tue, Dec 31, 2024',
  model: 'XGBoost (trained on 2019–2023)',
  interval: 'Not produced by this model',
}

export const latestObservation = [
  { label: 'PM2.5', value: '4.5', unit: 'µg/m³' },
  { label: '7-day average PM2.5', value: '8.5', unit: 'µg/m³' },
  { label: 'Average temperature', value: '12.6', unit: '°C' },
  { label: 'Wind speed', value: '4.5', unit: 'm/s' },
  { label: 'Sea-level pressure', value: '1015', unit: 'hPa' },
  { label: 'Rainfall', value: '0.0', unit: 'mm' },
]

export type FeatureGroup = 'pm' | 'weather' | 'calendar'

export const featureImportance: { name: string; pct: number; group: FeatureGroup }[] = [
  { name: 'Current-day PM2.5', pct: 26, group: 'pm' },
  { name: 'Season (month)', pct: 12, group: 'calendar' },
  { name: '7-day rolling average', pct: 8, group: 'pm' },
  { name: 'Average temperature', pct: 8, group: 'weather' },
  { name: 'Sea-level pressure', pct: 7, group: 'weather' },
  { name: 'Wind speed', pct: 6, group: 'weather' },
  { name: 'Min temperature', pct: 6, group: 'weather' },
  { name: 'PM2.5 lag 2', pct: 6, group: 'pm' },
]

export const monthlyAverages = [
  { month: 'J', value: 8.9 }, { month: 'F', value: 8.9 },
  { month: 'M', value: 9.7 }, { month: 'A', value: 9.3 },
  { month: 'M', value: 10.4 }, { month: 'J', value: 11.3 },
  { month: 'J', value: 11.6 }, { month: 'A', value: 9.9 },
  { month: 'S', value: 9.9 }, { month: 'O', value: 8.9 },
  { month: 'N', value: 9.1 }, { month: 'D', value: 8.9 },
]