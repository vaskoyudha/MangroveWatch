/**
 * API client for MangroveWatch backend.
 * All endpoints proxied via /api → http://localhost:8000.
 */

import type { JobResponse, GeoJSONFeatureCollection, CarbonEstimate, TimeSeriesPoint } from '../types/api';

const BASE = '/api';

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => `HTTP ${res.status}`);
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

/** Submit async change detection job. Returns job_id. */
export async function submitChangeJob(
  bbox: [number, number, number, number],
  start: string,
  end: string,
): Promise<JobResponse> {
  const params = new URLSearchParams({
    bbox: bbox.join(','),
    start,
    end,
  });
  const res = await fetch(`${BASE}/change?${params}`, { method: 'POST' });
  return json<JobResponse>(res);
}

/** Poll job status. */
export async function getChangeJob(jobId: string): Promise<JobResponse> {
  const res = await fetch(`${BASE}/change/${jobId}`);
  return json<JobResponse>(res);
}

/** Fetch attribution for a bbox + date range (runs full analysis inline). */
export async function fetchAttribution(
  bbox: [number, number, number, number],
  start: string,
  end: string,
): Promise<AttributionResponse> {
  const params = new URLSearchParams({ bbox: bbox.join(','), start, end });
  const res = await fetch(`${BASE}/attribution?${params}`);
  return json<AttributionResponse>(res);
}

/** Fetch carbon estimate for a given loss area. */
export async function fetchCarbon(loss_ha: number): Promise<CarbonEstimate> {
  const res = await fetch(`${BASE}/carbon?loss_ha=${loss_ha}`);
  return json<CarbonEstimate>(res);
}

/** Submit report generation and return a report URL or HTML string. */
export async function generateReport(
  bbox: [number, number, number, number],
  start: string,
  end: string,
  format: 'html' | 'pdf',
): Promise<string> {
  const params = new URLSearchParams({ bbox: bbox.join(','), start, end, format });
  const res = await fetch(`${BASE}/report?${params}`);
  if (!res.ok) {
    const text = await res.text().catch(() => `HTTP ${res.status}`);
    throw new Error(`Report generation failed ${res.status}: ${text}`);
  }
  if (format === 'pdf') {
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  }
  return res.text();
}

export interface AttributionResponse {
  type: 'FeatureCollection';
  features: GeoJSONFeatureCollection['features'];
  carbon_summary: CarbonSummaryEntry[];
  metadata: Record<string, unknown>;
}

export interface CarbonSummaryEntry {
  company_name: string;
  concession_type: string | null;
  province: string | null;
  total_loss_ha: number;
  total_tco2: number;
  patch_count: number;
}

export interface AnalysisResult {
  changeFeatures: GeoJSONFeatureCollection;
  h3Features: GeoJSONFeatureCollection;
  timeseries: TimeSeriesPoint[];
  attribution: AttributionResponse | null;
}
