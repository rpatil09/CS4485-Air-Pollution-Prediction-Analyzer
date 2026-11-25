import type { DataQuality, Forecast, HistoryPoint, Importance, Location, Meta, Metrics, ModelComparisonResult, PredictionPoint, Trends, WeeklyMetrics, WeeklyPrediction } from "./types";

export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number) { super(message); }
}

async function get<T>(path: string): Promise<T> {
  let res: Response;
  try { res = await fetch(path); } catch { throw new ApiError("api_failure", "The data service did not respond.", 0); }
  if (!res.ok) {
    let body: { error?: { code: string; message: string } } = {};
    try { body = await res.json(); } catch { /* not JSON */ }
    throw new ApiError(body.error?.code ?? "api_failure", body.error?.message ?? `Request failed (${res.status}).`, res.status);
  }
  return res.json() as Promise<T>;
}

export const api = {
  comparison: (horizon = 1, aggregation: "daily" | "weekly" = "daily") => get<ModelComparisonResult>(`/api/model/comparison?horizon=${horizon}&aggregation=${aggregation}`),
  meta: () => get<Meta>("/api/meta"),
  locations: () => get<Location[]>("/api/locations"),
  forecast: (id: string) => get<Forecast>(`/api/locations/${id}/forecast`),
  history: (id: string, limit = 30) => get<HistoryPoint[]>(`/api/locations/${id}/history?limit=${limit}`),
  trends: (id: string) => get<Trends>(`/api/locations/${id}/trends`),
  predictions: (id: string, last = 60, horizon = 1) => get<PredictionPoint[]>(`/api/locations/${id}/predictions?last=${last}&horizon=${horizon}`),
  weeklyPredictions: (id: string, last = 300) => get<WeeklyPrediction[]>(`/api/locations/${id}/weekly-predictions?last=${last}`),
  weeklyMetrics: (id?: string) => get<WeeklyMetrics>(`/api/model/weekly-metrics${id ? `?location=${id}` : ""}`),
  dataQuality: (id: string) => get<DataQuality>(`/api/locations/${id}/data-quality`),
  metrics: (id?: string, horizon = 1) => get<Metrics>(`/api/model/metrics?horizon=${horizon}${id ? `&location=${id}` : ""}`),
  importance: (horizon = 1) => get<Importance[]>(`/api/model/feature-importance?horizon=${horizon}`),
};

