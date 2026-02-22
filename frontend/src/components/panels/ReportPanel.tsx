/**
 * ReportPanel — "Generate Report" panel shown when analysis is complete.
 *
 * Provides HTML (shareable) and PDF (download) report generation buttons.
 * Shows a shareable link after HTML generation.
 * All report data flows through the existing analysis bbox + dateRange from props.
 */

import { useState } from 'react';
import { generateReport } from '../../api/client';
import type { BBox } from '../../types/api';
import type { DateRange } from '../controls/DateRangePicker';

interface ReportPanelProps {
  bbox: BBox | null;
  dateRange: DateRange | null;
}

type ReportStatus = 'idle' | 'loading-html' | 'loading-pdf' | 'html-ready' | 'error';

export default function ReportPanel({ bbox, dateRange }: ReportPanelProps) {
  const [status, setStatus] = useState<ReportStatus>('idle');
  const [htmlContent, setHtmlContent] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const bboxArray: [number, number, number, number] | null = bbox
    ? [bbox.west, bbox.south, bbox.east, bbox.north]
    : null;

  const isLoading = status === 'loading-html' || status === 'loading-pdf';

  async function handleGenerateHTML() {
    if (!bboxArray || !dateRange) return;
    setStatus('loading-html');
    setError(null);
    setHtmlContent(null);
    setShareUrl(null);
    try {
      const html = await generateReport(bboxArray, dateRange.start, dateRange.end, 'html');
      // Create a blob URL for the shareable link + open in new tab
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      setHtmlContent(html);
      setShareUrl(url);
      setStatus('html-ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus('error');
    }
  }

  async function handleGeneratePDF() {
    if (!bboxArray || !dateRange) return;
    setStatus('loading-pdf');
    setError(null);
    try {
      const pdfUrl = await generateReport(bboxArray, dateRange.start, dateRange.end, 'pdf');
      // Trigger download
      const a = document.createElement('a');
      a.href = pdfUrl;
      a.download = `mangrove-report-${dateRange.start}-${dateRange.end}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(pdfUrl), 60_000);
      setStatus('idle');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus('error');
    }
  }

  function handleOpenHTML() {
    if (shareUrl) window.open(shareUrl, '_blank', 'noopener,noreferrer');
  }

  function handleDownloadHTML() {
    if (!htmlContent || !dateRange) return;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mangrove-report-${dateRange.start}-${dateRange.end}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <div
      style={{
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '10px 12px',
          backgroundColor: '#f0fdf4',
          borderBottom: '1px solid #d1fae5',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span style={{ fontSize: '1rem' }}>📄</span>
        <span style={{ fontWeight: 600, fontSize: '0.875rem', color: '#15803d' }}>
          Generate Report
        </span>
      </div>

      {/* Body */}
      <div
        style={{
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <p style={{ fontSize: '0.75rem', color: '#6b7280', margin: 0, lineHeight: 1.5 }}>
          Export a shareable HTML report or PDF with change statistics, attribution table,
          and carbon methodology.
        </p>

        {/* Button row */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <ReportButton
            onClick={handleGenerateHTML}
            loading={status === 'loading-html'}
            disabled={isLoading || !bbox || !dateRange}
            color="#1d4ed8"
            bgColor="#eff6ff"
            borderColor="#bfdbfe"
            loadingText="Generating…"
          >
            🌐 HTML Report
          </ReportButton>

          <ReportButton
            onClick={handleGeneratePDF}
            loading={status === 'loading-pdf'}
            disabled={isLoading || !bbox || !dateRange}
            color="#7c3aed"
            bgColor="#f5f3ff"
            borderColor="#ddd6fe"
            loadingText="Generating…"
          >
            📥 PDF Download
          </ReportButton>
        </div>

        {/* Shareable link (after HTML generation) */}
        {status === 'html-ready' && shareUrl && (
          <div
            style={{
              backgroundColor: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: '6px',
              padding: '8px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ fontSize: '0.7rem', color: '#15803d', fontWeight: 600 }}>
              ✓ Report ready
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                onClick={handleOpenHTML}
                style={{
                  flex: 1,
                  padding: '5px',
                  backgroundColor: '#16a34a',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                }}
              >
                Open in new tab
              </button>
              <button
                onClick={handleDownloadHTML}
                style={{
                  flex: 1,
                  padding: '5px',
                  backgroundColor: '#f9fafb',
                  color: '#374151',
                  border: '1px solid #e5e7eb',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                }}
              >
                Download .html
              </button>
            </div>
            <div style={{ fontSize: '0.65rem', color: '#9ca3af' }}>
              Note: Link is temporary (browser session only). Download to save permanently.
            </div>
          </div>
        )}

        {/* Error */}
        {status === 'error' && error && (
          <div
            role="alert"
            style={{
              padding: '8px 10px',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '6px',
              fontSize: '0.73rem',
              color: '#b91c1c',
              lineHeight: 1.5,
            }}
          >
            ✗ {error}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Small helper ─────────────────────────────────────────────────────────────

function ReportButton({
  children,
  onClick,
  loading,
  disabled,
  color,
  bgColor,
  borderColor,
  loadingText,
}: {
  children: React.ReactNode;
  onClick: () => void;
  loading: boolean;
  disabled: boolean;
  color: string;
  bgColor: string;
  borderColor: string;
  loadingText: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        flex: 1,
        padding: '7px 8px',
        backgroundColor: disabled ? '#f9fafb' : bgColor,
        color: disabled ? '#9ca3af' : color,
        border: `1px solid ${disabled ? '#e5e7eb' : borderColor}`,
        borderRadius: '6px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontSize: '0.78rem',
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '5px',
        transition: 'opacity 0.15s',
        opacity: loading ? 0.75 : 1,
      }}
    >
      {loading ? (
        <>
          <MiniSpinner color={color} />
          {loadingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

function MiniSpinner({ color }: { color: string }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
      style={{ animation: 'spin 0.9s linear infinite', flexShrink: 0 }}
    >
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
      <path d="M12 2 A10 10 0 0 1 22 12" />
    </svg>
  );
}
