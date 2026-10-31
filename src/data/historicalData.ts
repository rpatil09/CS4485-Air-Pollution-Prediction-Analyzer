export const years = [2019, 2020, 2021, 2022, 2023, 2024]
export const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Monthly average PM2.5, one row per year, Jan → Dec. null = no data.
export const monthlyByYear: Record<number, (number | null)[]> = {
  2019: [10.2, 11.0, 11.7, 8.0, 7.3, 8.9, 13.4, 8.3, 9.4, 8.1, 8.6, 7.6],
  2020: [6.3, 4.8, 7.7, 7.2, 6.8, 12.3, 11.5, 10.2, 7.6, 8.8, 7.7, 7.0],
  2021: [7.2, 7.4, 7.5, 8.2, 5.5, 7.7, 10.8, 8.4, 9.6, 7.1, 6.7, 9.8],
  2022: [7.0, 6.2, 6.8, 7.8, 10.6, 11.7, 8.7, 6.2, 9.2, 9.2, 7.5, 8.5],
  2023: [7.2, 8.9, 8.5, 8.5, 12.0, 11.7, 13.4, 12.9, 11.9, 8.0, 12.7, 8.1],
  2024: [9.1, 7.8, 9.5, 9.5, 14.4, 11.8, 9.9, 14.4, null, 10.8, 8.7, 9.9],
}

// The same numbers flattened into one list for the line chart.
// x = year + fraction of the year, so Jan 2019 = 2019.0, Jul 2019 = 2019.5
export const monthlySeries = years.flatMap((year) =>
  monthlyByYear[year].map((value, m) => ({
    x: year + m / 12,
    label: `${monthNames[m]} ${year}`,
    value,
  })),
)

export const yearlyAverages = [
  { year: 2019, value: 9.3 },
  { year: 2020, value: 8.1 },
  { year: 2021, value: 8.0 },
  { year: 2022, value: 8.2 },
  { year: 2023, value: 10.3 },
  { year: 2024, value: 10.4 },
]

export const summaryStats = [
  { label: 'Average daily PM2.5', value: '9.1', unit: 'µg/m³', note: 'Median 8.2 · 2,013 days with data' },
  { label: 'Days above the Good limit', value: '43%', unit: '', note: '867 of 2,013 days above 9.0 µg/m³' },
  { label: 'Highest daily reading', value: '49.2', unit: 'µg/m³', note: 'Jun 27, 2020' },
  { label: 'Days with AQI above 100', value: '3', unit: 'in six years', note: 'One each in 2020, 2023 and 2024' },
]

export const correlations = [
  { name: "Today's PM2.5", r: 0.59 },
  { name: 'Avg temperature', r: 0.19 },
  { name: 'Wind speed', r: -0.13 },
  { name: 'Rainfall', r: -0.13 },
  { name: 'Sea-level pressure', r: 0.04 },
  { name: 'Day of week', r: 0.01 },
]

export const categoryDays = [
  { year: 2019, good: 179, moderate: 174, sensitive: 0 },
  { year: 2020, good: 232, moderate: 113, sensitive: 1 },
  { year: 2021, good: 222, moderate: 122, sensitive: 0 },
  { year: 2022, good: 193, moderate: 112, sensitive: 0 },
  { year: 2023, good: 166, moderate: 187, sensitive: 1 },
  { year: 2024, good: 154, moderate: 156, sensitive: 1 },
]

export const weekdayAverages = [
  { day: 'Mon', value: 9.2 },
  { day: 'Tue', value: 8.9 },
  { day: 'Wed', value: 9.0 },
  { day: 'Thu', value: 9.2 },
  { day: 'Fri', value: 9.1 },
  { day: 'Sat', value: 9.2 },
  { day: 'Sun', value: 8.9 },
]

export const dataQualityLeft = [
  { label: 'Location', value: 'Dallas, Texas' },
  { label: 'EPA site ID', value: '481130069 · Dallas Hinton' },
  { label: 'EPA POC', value: '4 (best-coverage sensor)' },
  { label: 'EPA latitude, longitude', value: '32.8201, −96.8601' },
  { label: 'NOAA station ID', value: '72258013960' },
  { label: 'NOAA station name', value: 'Dallas Love Field (DALLAS FAA AIRPORT)' },
  { label: 'NOAA latitude, longitude', value: '32.8519, −96.8555' },
]

export const dataQualityRight = [
  { label: 'Distance between stations', value: '3.6 km' },
  { label: 'EPA available days', value: '2,013 of 2,192' },
  { label: 'NOAA available days', value: '2,192 of 2,192' },
  { label: 'Matched days', value: '2,013' },
  { label: 'Coverage', value: '91.8%' },
  { label: 'Missing-value count', value: '1 (sea-level pressure, May 1, 2019)' },
  { label: 'Duplicate-record count', value: '0' },
]