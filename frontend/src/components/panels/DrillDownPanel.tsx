/**
 * DrillDownPanel — shows detailed attributes for a clicked change feature.
 *
 * Displays: change type, area, quarter, CMRI delta, attribution (if any), carbon estimate.
 * Appears as a floating card overlaying the map (positioned absolute within the map container).
 */

import type { GeoJSONFeature, ChangeProperties, AttributionProperties } from '../../types/api';

interface DrillDownPanelProps {
  feature: GeoJSONFeature | null;
  onClose: () => void;
}

export default function DrillDownPanel({ feature, onClose }: DrillDownPanelProps) {
  if (!feature) return null;

  const props = feature.properties as ChangeProperties & Partial<AttributionProperties>;
  const isLoss = props.change_type === 'loss';
  const isGain = props.change_type === 'gain';

  const changeColor = isLoss ? '#ef4444' : isGain ? '#22c55e' : '#6b7280';
  const changeLabel = isLoss ? 'Mangrove Loss' : isGain ? 'Mangrove Gain' : 'Stable / Other';
  const changeIcon = isLoss ? '🔴' : isGain ? '🟢' : '⚪';

  return (
    <div
      role="dialog"
      aria-label="Feature details"
      style={{
        position: 'absolute',
        top: '16px',
        right: '16px',
        width: '260px',
        backgroundColor: '#ffffff',
        borderRadius: '10px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.18)',
        border: `2px solid ${changeColor}`,
        zIndex: 20,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 12px',
          backgroundColor: `${changeColor}14`,
          borderBottom: `1px solid ${changeColor}30`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '1rem' }}>{changeIcon}</span>
          <span style={{ fontWeight: 700, fontSize: '0.875rem', color: changeColor }}>
            {changeLabel}
          </span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close panel"
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontSize: '1rem',
            color: '#9ca3af',
            lineHeight: 1,
            padding: '2px',
          }}
        >
          ✕
        </button>
      </div>

      {/* Body */}
      <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {/* Spatial metrics */}
        <Section label="Detection">
          <Row label="Quarter" value={props.quarter ?? '—'} />
          <Row label="Area" value={props.area_ha != null ? `${props.area_ha.toFixed(2)} ha` : '—'} />
          {props.cmri_delta != null && (
            <Row
              label="CMRI Δ"
              value={props.cmri_delta.toFixed(3)}
              valueColor={props.cmri_delta < 0 ? '#ef4444' : '#22c55e'}
            />
          )}
        </Section>

        {/* Attribution */}
        {props.company_name && (
          <Section label="Attribution">
            <Row
              label="Company"
              value={props.company_name}
              valueColor={props.company_name === 'Unattributed' ? '#9ca3af' : '#1d4ed8'}
              bold
            />
            {props.concession_type && (
              <Row label="Concession" value={formatConcessionType(props.concession_type)} />
            )}
            {props.overlap_ha != null && (
              <Row label="Overlap" value={`${props.overlap_ha.toFixed(2)} ha (${(props.overlap_pct ?? 0).toFixed(1)}%)`} />
            )}
          </Section>
        )}

        {/* Carbon */}
        {props.tco2_loss != null && isLoss && (
          <Section label="Carbon">
            <Row
              label="CO₂ equivalent"
              value={`${formatNumber(props.tco2_loss)} tCO₂`}
              valueColor="#b45309"
              bold
            />
            <div
              style={{
                fontSize: '0.7rem',
                color: '#9ca3af',
                marginTop: '2px',
                lineHeight: 1.4,
              }}
            >
              Est. at 1,000 tCO₂/ha (CIFOR)
            </div>
          </Section>
        )}

        {/* MOCK disclaimer */}
        <div
          style={{
            padding: '6px 8px',
            backgroundColor: '#fffbeb',
            border: '1px solid #fcd34d',
            borderRadius: '5px',
            fontSize: '0.68rem',
            color: '#92400e',
            lineHeight: 1.4,
          }}
        >
          ⚠ <strong>MOCK DATA</strong> — Attribution uses fictional concession boundaries for demonstration purposes.
        </div>
      </div>
    </div>
  );
}

// ── Small helpers ────────────────────────────────────────────────────────────

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div
        style={{
          fontSize: '0.68rem',
          fontWeight: 600,
          color: '#9ca3af',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          marginBottom: '4px',
        }}
      >
        {label}
      </div>
      <div
        style={{
          backgroundColor: '#f9fafb',
          borderRadius: '6px',
          padding: '6px 8px',
          display: 'flex',
          flexDirection: 'column',
          gap: '3px',
        }}
      >
        {children}
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  valueColor,
  bold,
}: {
  label: string;
  value: string;
  valueColor?: string;
  bold?: boolean;
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
      <span style={{ color: '#6b7280' }}>{label}</span>
      <span
        style={{
          color: valueColor ?? '#111827',
          fontWeight: bold ? 600 : 400,
          maxWidth: '150px',
          textAlign: 'right',
          wordBreak: 'break-word',
        }}
      >
        {value}
      </span>
    </div>
  );
}

function formatConcessionType(t: string): string {
  return t.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatNumber(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : n.toFixed(0);
}
