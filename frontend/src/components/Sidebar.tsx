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
  mangroveBaseline: 'var(--accent-primary)',
  concessions: 'var(--accent-carbon)',
  indonesiaBoundary: 'var(--text-muted)',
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
        backgroundColor: 'var(--bg-secondary)',
        borderRight: '1px solid var(--border-bright)',
        transition: 'width 0.3s ease',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        zIndex: 10,
        boxShadow: '2px 0 12px rgba(0,0,0,0.5)',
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
          color: 'var(--text-secondary)',
          transition: 'background-color 0.2s',
          zIndex: 1,
        }}
        aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        onMouseOver={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-hover)')}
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
          animation: 'fadeIn 0.4s ease',
        }}
      >
        {/* Header */}
        <div style={{ marginBottom: '20px', paddingRight: '24px' }}>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '0.05em' }}>
            MANGROVE<span style={{ color: 'var(--accent-primary)' }}>WATCH</span>
          </h1>
          <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', margin: '4px 0 0 0', lineHeight: 1.4, fontFamily: "'JetBrains Mono', monospace" }}>
            SENTINEL-2 CHANGE DETECTION · INDONESIA
          </p>
        </div>

        {/* MOCK disclaimer — always visible, non-dismissible */}
        <div
          role="note"
          aria-label="Mock data disclaimer"
          style={{
            padding: '8px 10px',
            backgroundColor: 'rgba(255, 165, 2, 0.1)',
            border: '1px solid rgba(255, 165, 2, 0.3)',
            borderRadius: '6px',
            fontSize: '0.75rem',
            color: 'var(--accent-carbon)',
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
                  background: isLoading ? 'var(--bg-hover)' : canAnalyze ? 'linear-gradient(135deg, #00d084, #00b86c)' : 'var(--bg-hover)',
                  color: isLoading ? 'var(--accent-primary)' : canAnalyze ? '#0a0f0e' : 'var(--text-muted)',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: canAnalyze ? 'pointer' : 'not-allowed',
                  fontSize: '0.875rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s ease',
                  transform: canAnalyze && !isLoading ? 'scale(1)' : 'none',
                  boxShadow: canAnalyze && !isLoading ? '0 4px 12px rgba(0, 208, 132, 0.2)' : 'none',
                }}
                onMouseOver={(e) => {
                  if (canAnalyze && !isLoading) {
                    e.currentTarget.style.transform = 'scale(1.01)';
                  }
                }}
                onMouseOut={(e) => {
                  if (canAnalyze && !isLoading) {
                    e.currentTarget.style.transform = 'scale(1)';
                  }
                }}
                aria-disabled={!canAnalyze}
                title={canAnalyze ? 'Run change detection' : 'Select AOI and date range first'}
              >
                {isLoading ? (
                  <>
                    <Spinner color="var(--accent-primary)" /> Analysing…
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
                    backgroundColor: 'rgba(255, 71, 87, 0.1)',
                    border: '1px solid rgba(255, 71, 87, 0.3)',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    color: 'var(--accent-loss)',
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
                  backgroundColor: 'var(--bg-card)',
                  borderRadius: '8px',
                  border: '1px dashed var(--border)',
                  color: 'var(--text-muted)',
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
                  backgroundColor: 'rgba(0, 208, 132, 0.05)',
                  borderRadius: '8px',
                  border: '1px solid rgba(0, 208, 132, 0.2)',
                  color: 'var(--accent-primary)',
                  fontSize: '0.8125rem',
                  textAlign: 'center',
                  lineHeight: 1.6,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <Spinner color="var(--accent-primary)" size={20} />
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
                  <StatCard label="Loss" value={`${totalLossHa.toFixed(1)} ha`} color="var(--accent-loss)" />
                  <StatCard label="Gain" value={`${totalGainHa.toFixed(1)} ha`} color="var(--accent-gain)" />
                  <StatCard label="Net" value={`${(totalGainHa - totalLossHa).toFixed(1)} ha`} color="var(--text-secondary)" span />
                  {totalTco2 > 0 && (
                    <StatCard
                      label="CO₂ loss"
                      value={totalTco2 >= 1000 ? `${(totalTco2 / 1000).toFixed(1)}k tCO₂` : `${totalTco2.toFixed(0)} tCO₂`}
                      color="var(--accent-carbon)"
                      span
                    />
                  )}
                </div>

                {/* Attribution summary */}
                {analysisState.attribution && analysisState.attribution.carbon_summary.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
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
                            backgroundColor: 'var(--bg-card)',
                            borderRadius: '5px',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <span style={{ color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '150px', whiteSpace: 'nowrap' }}>
                            {entry.company_name}
                          </span>
                          <span style={{ color: 'var(--accent-carbon)', fontWeight: 600, fontFamily: "'JetBrains Mono', monospace" }}>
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
                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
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
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center' }}>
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
        fontSize: '0.62rem',
        fontWeight: 600,
        color: 'var(--text-muted)',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        marginBottom: '10px',
        margin: '0 0 10px 0',
        fontFamily: "'JetBrains Mono', monospace",
        borderLeft: '2px solid var(--accent-primary)',
        paddingLeft: '6px',
      }}
    >
      {children}
    </h2>
  );
}

function FieldGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-secondary)', margin: '0 0 6px 0' }}>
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
        backgroundColor: checked ? 'var(--bg-card)' : 'transparent',
        border: `1px solid ${checked ? 'var(--border)' : 'transparent'}`,
        transition: 'background-color 0.15s',
      }}
    >
      <div className="custom-toggle">
        <input
          type="checkbox"
          checked={checked}
          onChange={onChange}
          aria-label={`Toggle ${label} layer`}
        />
        <span className="custom-toggle-slider"></span>
      </div>
      <span
        style={{
          fontSize: '0.8125rem',
          color: checked ? 'var(--text-primary)' : 'var(--text-muted)',
          userSelect: 'none',
          whiteSpace: 'normal',
          lineHeight: 1.4,
        }}
      >
        {label}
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
        backgroundColor: 'var(--bg-card)',
        borderRadius: '6px',
        border: `1px solid ${color}30`,
        animation: 'fadeIn 0.4s ease',
      }}
    >
      <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginBottom: '2px' }}>{label}</div>
      <div style={{ fontSize: '1.1rem', fontWeight: 700, color, fontFamily: "'JetBrains Mono', monospace" }}>{value}</div>
    </div>
  );
}

function Spinner({ color = 'var(--accent-primary)', size = 14 }: { color?: string; size?: number }) {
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
