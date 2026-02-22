import { useState, useCallback, useRef } from 'react';
import { submitChangeJob, getChangeJob, fetchAttribution } from '../api/client';
import type { GeoJSONFeatureCollection, TimeSeriesPoint } from '../types/api';
import type { AttributionResponse } from '../api/client';

export type AnalysisStatus = 'idle' | 'loading' | 'complete' | 'error';

export interface AnalysisState {
  status: AnalysisStatus;
  changeFeatures: GeoJSONFeatureCollection | null;
  h3Features: GeoJSONFeatureCollection | null;
  timeseries: TimeSeriesPoint[];
  attribution: AttributionResponse | null;
  error: string | null;
  jobId: string | null;
}

const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 60; // ~3 minutes max wait

const initialState: AnalysisState = {
  status: 'idle',
  changeFeatures: null,
  h3Features: null,
  timeseries: [],
  attribution: null,
  error: null,
  jobId: null,
};

export function useAnalysis() {
  const [state, setState] = useState<AnalysisState>(initialState);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollCountRef = useRef(0);

  const reset = useCallback(() => {
    if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    setState(initialState);
    pollCountRef.current = 0;
  }, []);

  const runAnalysis = useCallback(
    async (
      bbox: [number, number, number, number],
      start: string,
      end: string,
    ) => {
      reset();
      setState((s) => ({ ...s, status: 'loading' }));

      let jobId: string;
      try {
        const job = await submitChangeJob(bbox, start, end);
        jobId = job.job_id;
        setState((s) => ({ ...s, jobId }));
      } catch (err) {
        setState((s) => ({
          ...s,
          status: 'error',
          error: err instanceof Error ? err.message : 'Failed to submit analysis job',
        }));
        return;
      }

      // Poll for job completion
      const poll = async () => {
        pollCountRef.current += 1;

        if (pollCountRef.current > MAX_POLLS) {
          setState((s) => ({
            ...s,
            status: 'error',
            error: 'Analysis timed out. Try a smaller AOI or shorter date range.',
          }));
          return;
        }

        let job;
        try {
          job = await getChangeJob(jobId);
        } catch {
          pollTimerRef.current = setTimeout(poll, POLL_INTERVAL_MS);
          return;
        }

        if (job.status === 'pending' || job.status === 'running') {
          pollTimerRef.current = setTimeout(poll, POLL_INTERVAL_MS);
          return;
        }

        if (job.status === 'error') {
          setState((s) => ({
            ...s,
            status: 'error',
            error: job.error ?? 'Analysis failed',
          }));
          return;
        }

        // Complete
        const result = job.result as Record<string, unknown> | undefined;
        const changeFeatures = result as unknown as GeoJSONFeatureCollection | null;
        const h3Features = result?.h3_features as unknown as GeoJSONFeatureCollection | null;
        const timeseries = (result?.timeseries as TimeSeriesPoint[]) ?? [];

        setState((s) => ({
          ...s,
          status: 'complete',
          changeFeatures: changeFeatures
            ? { type: 'FeatureCollection', features: (changeFeatures as any).features ?? [], metadata: (changeFeatures as any).metadata }
            : null,
          h3Features: h3Features
            ? { type: 'FeatureCollection', features: (h3Features as any) ?? [] }
            : null,
          timeseries,
        }));

        // Fetch attribution in background (non-blocking)
        try {
          const attr = await fetchAttribution(bbox, start, end);
          setState((s) => ({ ...s, attribution: attr }));
        } catch {
          // Attribution failure is non-fatal — analysis results are still shown
        }
      };

      pollTimerRef.current = setTimeout(poll, POLL_INTERVAL_MS);
    },
    [reset],
  );

  return { state, runAnalysis, reset };
}
