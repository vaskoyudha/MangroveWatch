import maplibregl from 'maplibre-gl';
import { useState } from 'react';
import AOISelector from './controls/AOISelector';
import DateRangePicker, { DateRange } from './controls/DateRangePicker';
import TimeSlider from './controls/TimeSlider';
import type { BBox } from '../types/api';
import type { LayerVisibility } from './layers/LayerManager';
import type { AnalysisState } from '../hooks/useAnalysis';
import ReportPanel from './panels/ReportPanel';

interface SidebarProps {
  layerVisibility: LayerVisibility;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  bbox: BBox | null;
  onBBoxChange: (bbox: BBox | null) => void;
  dateRange: DateRange | null;
  onDateRangeChange: (range: DateRange | null) => void;
  map: maplibregl.Map | null;
  analysisState: AnalysisState;
  onAnalyze: () => void;
  selectedQuarter: string | null;
  onQuarterChange: (quarter: string) => void;
}

const LAYER_LABELS: Record<keyof LayerVisibility, string> = {
  mangroveBaseline: 'Mangrove baseline (GMW 2020)',
  concessions: 'Mock concessions',
  indonesiaBoundary: 'Indonesia boundary',
};

const LAYER_COLORS: Record<keyof LayerVisibility, string> = {
  mangroveBaseline: '#22c55e',
  concessions: '#f97316',
  indonesiaBoundary: '#374151',
};

export default function Sidebar({
  layerVisibility,
  onToggleLayer,
  bbox,
  onBBoxChange,
  dateRange,
  onDateRangeChange,
  map,
  analysisState,
  onAnalyze,
  selectedQuarter,
  onQuarterChange,
}: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const canAnalyze =
    bbox !== null && dateRange !== null && analysisState.status !== 'loading';
  const isLoading = analysisState.status === 'loading';
  const isComplete = analysisState.status === 'complete';
  const hasError = analysisState.status === 'error';

  // Compute total loss/gain from changeFeatures for summary card
  const features = analysisState.changeFeatures?.features ?? [];
  const totalLossHa = features
    .filter((f) => (f.properties as { change_type?: string }).change_type === 'loss')
    .reduce((sum, f) => sum + ((f.properties as { area_ha?: number }).area_ha ?? 0), 0);
  const totalGainHa = features
    .filter((f) => (f.properties as { change_type?: string }).change_type === 'gain')
    .reduce((sum, f) => sum + ((f.properties as { area_ha?: number }).area_ha ?? 0), 0);

  // Total carbon from attribution summary
  const totalTco2 = analysisState.attribution?.carbon_summary.reduce(
    (sum, e) => sum + e.total_tco2,
    0,
  ) ?? 0;

  return (
    <div
      data-testid="sidebar"
      style={{
        width: isCollapsed ? '40px' : '320px',
        height: '100%',
        backgroundColor: '#ffffff',
        borderRight: '1px solid #e5e7eb',
        transition: 'width 0.3s ease',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        zIndex: 10,
        boxShadow: '2px 0 8px rgba(0,0,0,0.05)',
        flexShrink: 0,
      }}
    >
      {/* Collapse toggle */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        style={{
          position: 'absolute',
          top: '16px',
          right: isCollapsed ? '8px' : '16px',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '24px',
          height: '24px',
          borderRadius: '4px',
          color: '#4b5563',
          transition: 'background-color 0.2s',
          zIndex: 1,
        }}
        aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#f3f4f6')}
        onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.3s ease',
          }}
        >
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      {/* Content (hidden when collapsed) */}
      <div
        style={{
          opacity: isCollapsed ? 0 : 1,
          transition: 'opacity 0.2s ease',
          transitionDelay: isCollapsed ? '0s' : '0.1s',
          overflow: 'hidden auto',
          whiteSpace: 'nowrap',
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          padding: '16px',
          pointerEvents: isCollapsed ? 'none' : 'auto',
        }}
      >
        {/* Header */}
        <div style={{ marginBottom: '20px', paddingRight: '24px' }}>
          <h1 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#111827', margin: 0 }}>
            MangroveWatch
          </h1>
          <p style={{ fontSize: '0.75rem', color: '#6b7280', margin: '4px 0 0 0', lineHeight: 1.4 }}>
            Sentinel-2 change detection · Indonesia
          </p>
        </div>

        {/* MOCK disclaimer — always visible, non-dismissible */}
        <div
          role="note"
          aria-label="Mock data disclaimer"
          style={{
            padding: '8px 10px',
            backgroundColor: '#fffbeb',
            border: '1px solid #fcd34d',
            borderRadius: '6px',
            fontSize: '0.75rem',
            color: '#92400e',
            marginBottom: '20px',
            lineHeight: 1.5,
          }}
        >
          ⚠ <strong>MOCK DATA</strong> — Concession boundaries are synthetic. Analysis results are
          indicative only.
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {/* ── Analysis Controls ── */}
          <section>
            <SectionHeader>Analysis Controls</SectionHeader>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <FieldGroup label="Area of Interest">
                <AOISelector map={map} onBBoxChange={onBBoxChange} currentBBox={bbox} />
              </FieldGroup>

              <FieldGroup label="Date Range">
                <DateRangePicker value={dateRange} onChange={onDateRangeChange} />
              </FieldGroup>

              <button
                onClick={onAnalyze}
                disabled={!canAnalyze}
                style={{
                  width: '100%',
                  padding: '10px',
                  backgroundColor: isLoading ? '#d1fae5' : canAnalyze ? '#16a34a' : '#d1d5db',
                  color: isLoading ? '#065f46' : canAnalyze ? '#ffffff' : '#9ca3af',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: canAnalyze ? 'pointer' : 'not-allowed',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'background-color 0.15s',
                }}
                aria-disabled={!canAnalyze}
                title={canAnalyze ? 'Run change detection' : 'Select AOI and date range first'}
              >
                {isLoading ? (
                  <>
                    <Spinner /> Analysing…
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" />
                      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
                    </svg>
                    Analyze
                  </>
                )}
              </button>

              {/* Error banner */}
              {hasError && analysisState.error && (
                <div
                  role="alert"
                  style={{
                    padding: '8px 10px',
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fecaca',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    color: '#b91c1c',
                    lineHeight: 1.5,
                  }}
                >
                  ✗ {analysisState.error}
                </div>
              )}
            </div>
          </section>

          {/* ── Layer Toggles ── */}
          <section>
            <SectionHeader>Layers</SectionHeader>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(Object.keys(LAYER_LABELS) as Array<keyof LayerVisibility>).map((key) => (
                <LayerToggle
                  key={key}
                  label={LAYER_LABELS[key]}
                  color={LAYER_COLORS[key]}
                  checked={layerVisibility[key]}
                  onChange={() => onToggleLayer(key)}
                />
              ))}
            </div>
          </section>

          {/* ── Results ── */}
          <section>
            <SectionHeader>Results</SectionHeader>

            {!isComplete && !isLoading && !hasError && (
              <div
                style={{
                  padding: '16px',
                  backgroundColor: '#f9fafb',
                  borderRadius: '8px',
                  border: '1px dashed #d1d5db',
                  color: '#9ca3af',
                  fontSize: '0.8125rem',
                  textAlign: 'center',
                  lineHeight: 1.5,
                }}
              >
                Run an analysis to see change detection results
              </div>
            )}

            {isLoading && (
              <div
                style={{
                  padding: '16px',
                  backgroundColor: '#f0fdf4',
                  borderRadius: '8px',
                  border: '1px solid #bbf7d0',
                  color: '#15803d',
                  fontSize: '0.8125rem',
                  textAlign: 'center',
                  lineHeight: 1.6,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <Spinner color="#15803d" size={20} />
                <span>Running GEE analysis…<br />This may take 1–3 minutes.</span>
              </div>
            )}

            {isComplete && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {/* Summary card */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '8px',
                  }}
                >
                  <StatCard label="Loss" value={`${totalLossHa.toFixed(1)} ha`} color="#ef4444" />
                  <StatCard label="Gain" value={`${totalGainHa.toFixed(1)} ha`} color="#22c55e" />
                  <StatCard label="Net" value={`${(totalGainHa - totalLossHa).toFixed(1)} ha`} color="#6b7280" span />
                  {totalTco2 > 0 && (
                    <StatCard
                      label="CO₂ loss"
                      value={totalTco2 >= 1000 ? `${(totalTco2 / 1000).toFixed(1)}k tCO₂` : `${totalTco2.toFixed(0)} tCO₂`}
                      color="#b45309"
                      span
                    />
                  )}
                </div>

                {/* Attribution summary */}
                {analysisState.attribution && analysisState.attribution.carbon_summary.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                      Top Attributions
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {analysisState.attribution.carbon_summary.slice(0, 4).map((entry, i) => (
                        <div
                          key={i}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '0.75rem',
                            padding: '4px 8px',
                            backgroundColor: '#f9fafb',
                            borderRadius: '5px',
                          }}
                        >
                          <span style={{ color: '#374151', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '150px', whiteSpace: 'nowrap' }}>
                            {entry.company_name}
                          </span>
                          <span style={{ color: '#b45309', fontWeight: 600 }}>
                            {entry.total_loss_ha.toFixed(1)} ha
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Time slider */}
                {analysisState.timeseries.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                      Time Series
                    </div>
                    <TimeSlider
                      timeseries={analysisState.timeseries}
                      selectedQuarter={selectedQuarter}
                      onQuarterChange={onQuarterChange}
                    />
                  </div>
                )}

                {/* Patches count */}
                {features.length > 0 && (
                  <div style={{ fontSize: '0.7rem', color: '#9ca3af', textAlign: 'center' }}>
                    {features.length} change patches detected · Click map features for details
                  </div>
                )}

                {/* T24: Report generation */}
                <ReportPanel bbox={bbox} dateRange={dateRange} />
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

// ── Small helper components ──────────────────────────────────────────────────

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <h2
      style={{
        fontSize: '0.75rem',
        fontWeight: 600,
        color: '#6b7280',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        marginBottom: '10px',
        margin: '0 0 10px 0',
      }}
    >
      {children}
    </h2>
  );
}

function FieldGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p style={{ fontSize: '0.8125rem', fontWeight: 500, color: '#374151', margin: '0 0 6px 0' }}>
        {label}
      </p>
      {children}
    </div>
  );
}

function LayerToggle({
  label,
  color,
  checked,
  onChange,
}: {
  label: string;
  color: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        cursor: 'pointer',
        padding: '6px 8px',
        borderRadius: '6px',
        backgroundColor: checked ? '#f9fafb' : 'transparent',
        border: `1px solid ${checked ? '#e5e7eb' : 'transparent'}`,
        transition: 'background-color 0.15s',
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        style={{ display: 'none' }}
        aria-label={`Toggle ${label} layer`}
      />
      <span
        style={{
          width: '12px',
          height: '12px',
          borderRadius: '2px',
          backgroundColor: color,
          opacity: checked ? 1 : 0.3,
          flexShrink: 0,
        }}
      />
      <span
        style={{
          fontSize: '0.8125rem',
          color: checked ? '#111827' : '#9ca3af',
          userSelect: 'none',
          whiteSpace: 'normal',
          lineHeight: 1.4,
        }}
      >
        {label}
      </span>
      <span style={{ marginLeft: 'auto', flexShrink: 0, fontSize: '0.75rem', color: checked ? '#6b7280' : '#d1d5db' }}>
        {checked ? '●' : '○'}
      </span>
    </label>
  );
}

function StatCard({
  label,
  value,
  color,
  span,
}: {
  label: string;
  value: string;
  color: string;
  span?: boolean;
}) {
  return (
    <div
      style={{
        gridColumn: span ? 'span 2' : undefined,
        padding: '8px 10px',
        backgroundColor: '#f9fafb',
        borderRadius: '6px',
        border: `1px solid ${color}30`,
      }}
    >
      <div style={{ fontSize: '0.68rem', color: '#9ca3af', marginBottom: '2px' }}>{label}</div>
      <div style={{ fontSize: '0.9rem', fontWeight: 700, color }}>{value}</div>
    </div>
  );
}

function Spinner({ color = '#16a34a', size = 14 }: { color?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
      style={{ animation: 'spin 0.9s linear infinite' }}
    >
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      <path d="M12 2 A10 10 0 0 1 22 12" />
    </svg>
  );
}
