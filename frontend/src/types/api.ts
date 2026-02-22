/**
 * Shared API type definitions for MangroveWatch frontend.
 * These types match the backend Pydantic models.
 */

export interface BBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface ChangeProperties {
  change_type: 'loss' | 'gain' | 'stable';
  area_ha: number;
  quarter: string;
  cmri_delta: number;
  h3_index: string;
}

export interface GeoJSONGeometry {
  type: string;
  coordinates: unknown;
}

export interface GeoJSONFeature {
  type: 'Feature';
  geometry: GeoJSONGeometry;
  properties: ChangeProperties | AttributionProperties | Record<string, unknown>;
}

export interface GeoJSONFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJSONFeature[];
  metadata?: Record<string, unknown>;
}

export interface AttributionProperties {
  concession_id: string | null;
  company_name: string; // MOCK_ prefix for mock data
  concession_type: string | null;
  overlap_ha: number;
  overlap_pct: number;
  tco2_loss: number;
}

export interface CarbonEstimate {
  tco2: number;
  factor: number;
  source: string;
  methodology: string;
  loss_ha: number;
}

export interface TimeSeriesPoint {
  quarter: string; // e.g. "2023-Q1"
  loss_ha: number;
  gain_ha: number;
  net_ha: number;
  tco2_loss: number;
}

export interface JobResponse {
  job_id: string;
  status: 'pending' | 'running' | 'complete' | 'error';
  result?: GeoJSONFeatureCollection;
  error?: string;
}

export interface HealthResponse {
  status: string;
  gee_connected: boolean;
  version: string;
}

export interface AnalysisParams {
  bbox: BBox;
  start: string; // ISO date
  end: string; // ISO date
}
