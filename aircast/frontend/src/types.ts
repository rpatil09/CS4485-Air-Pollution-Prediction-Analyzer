export interface Location {
  id: string; name: string; lat: number | null; lon: number | null; primary: boolean; source: string;
  matchedDays: number; usableObs: number; avgPm25: number; coveragePct: number; mae: number | null;
  epaSiteId: string | null; noaaId: string | null; firstDate: string; lastDate: string;
}
export interface Meta {
  periodStart: string; periodEnd: string; periodDays: number; primaryLocation: string; locationCount: number;
  model: string | null; trainedAt: string | null;
  split: { train_end: string; val_end: string; train_rows: number; val_rows: number; test_rows: number; train_start: string; test_end: string } | null;
}
export interface Latest {
  date: string; pm25: number; tavgC: number | null; tmaxC: number | null; tminC: number | null;
  windMs: number | null; precipMm: number | null; avg7Pm25: number | null; source: string;
}
export interface ForecastDay { horizon: number; date: string; value: number; low: number; high: number; aqi: number; category: string }
export interface Forecast {
  location: string; value: number; aqi: number; category: string; predictionDate: string; lastObservation: string;
  model: string; trainedAt: string | null; interval: null | { low: number; high: number; level: number }; latest: Latest;
  days: ForecastDay[]; weekly: { start: string; end: string; value: number; aqi: number; category: string } | null;
}
export interface HistoryPoint { date: string; pm25: number; tmaxC: number | null; tminC: number | null; prcpMm: number | null; awndMs: number | null }
export interface PredictionPoint { horizon: number; targetDate: string; actual: number; predicted: number; low: number | null; high: number | null; persistence: number }
export interface HorizonScores { horizon: number; n: number; catboost: Scores; persistence: Scores; climatology: Scores; coverage: number }
export interface DataQuality {
  location: string;
  station: { epaSiteId: string | null; epaName: string | null; epaPoc: number | null; epaLat: number | null; epaLon: number | null;
    noaaId: string | null; noaaName: string | null; noaaLat: number | null; noaaLon: number | null; distanceKm: number | null };
  daysAvailable: number; periodDays: number; matchedDays: number; coveragePct: number;
  missingValues: Record<string, number>; missingValueCount: number; duplicateRecords: number;
}
export interface Trends {
  location: string; days: number; firstDate: string; lastDate: string; avg: number; median: number;
  pctAboveGood: number; daysAboveGood: number; peak: { value: number; date: string }; daysAqiOver100: number;
  monthly: { month: string; avg: number; days: number }[];
  heatmap: Record<string, (number | null)[]>; yearly: Record<string, number>;
  categories: Record<string, { good: number; moderate: number; unhealthy: number }>;
  weekday: number[]; correlations: { label: string; value: number }[];
}
export interface Scores { mae: number; rmse: number; r2: number | null; n: number; rmseImprovementPct?: number; maeImprovementPct?: number }
export interface ComparisonRow {
  id: string; validation: Scores | null; test: Scores | null;
  parameters?: Record<string, string | number>;
  trials?: { parameters: Record<string, string | number>; validation: Scores }[];
}
export interface ModelComparisonResult {
  available: boolean; horizon: number; aggregation: "daily" | "weekly"; trainEnd: string; valEnd: string; testRows: number;
  locationCount?: number; currentCatboost?: ComparisonRow; models: ComparisonRow[];
}
export interface Metrics {
  model: string; trainedAt: string; scope: string; horizon: number; iterations: number;
  interval: { level: number; testCoverage: number; testMeanWidth: number };
  horizons: HorizonScores[];
  split: { trainEnd: string; valEnd: string; trainRows: number; valRows: number; testRows: number; trainStart: string; testEnd: string };
  overall: {
    validation: Record<string, Scores>; test: Record<string, Scores>;
    testLocation?: Record<string, Scores>;
  };
  perLocation: ({ id: string; name: string; persistenceMae: number } & Scores)[];
  bySeason: { season: string; mae: number; n: number }[];
  byLevel: { level: string; share: number; n: number; actualMean: number; predictedMean: number; mae: number }[];
}
export interface Importance { feature: string; label: string; importance: number }

export interface WeeklyPrediction {
  weekStart: string; targetWeekStart: string; targetWeekEnd: string;
  actual: number; predicted: number; low: number; high: number; persistence: number;
}
export interface WeeklyMetrics {
  model: string; trainedAt: string; target: string; scope: string;
  split: { trainEnd: string; valEnd: string; trainRows: number; valRows: number; testRows: number; testFirstWeek: string; testLastWeek: string };
  aggregation: Record<string, string | number>;
  skewBeforeAfter: Record<string, { dailySkew: number; weeklySkew: number; weeklyColumn: string } | { dailyMax: number; weeklyMedianMax: number }>;
  interval: { level: number; testCoverage: number; testMeanWidth: number };
  overall: { validation: Record<string, Scores>; test: Record<string, Scores>; testLocation?: Scores };
  bySeason: ({ season: string } & Scores)[];
  perLocation: ({ id: string; name: string; persistenceMae: number } & Scores)[];
  featureImportance: Importance[];
}

