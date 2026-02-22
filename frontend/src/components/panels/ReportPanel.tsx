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
        border: '1px solid var(--border-bright)',
        borderRadius: '8px',
        overflow: 'hidden',
        backgroundColor: 'var(--bg-card)',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '10px 12px',
          backgroundColor: 'var(--bg-secondary)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span style={{ fontSize: '1rem' }}>📄</span>
        <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--accent-primary)' }}>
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
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
          Export a shareable HTML report or PDF with change statistics, attribution table,
          and carbon methodology.
        </p>

        {/* Button row */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <ReportButton
            onClick={handleGenerateHTML}
            loading={status === 'loading-html'}
            disabled={isLoading || !bbox || !dateRange}
            color="#e8f5f0"
            bgColor="rgba(0,208,132,0.1)"
            borderColor="rgba(0,208,132,0.3)"
            loadingText="Generating…"
          >
            🌐 HTML Report
          </ReportButton>

          <ReportButton
            onClick={handleGeneratePDF}
            loading={status === 'loading-pdf'}
            disabled={isLoading || !bbox || !dateRange}
            color="#e8f5f0"
            bgColor="rgba(255,165,2,0.1)"
            borderColor="rgba(255,165,2,0.3)"
            loadingText="Generating…"
          >
            📥 PDF Download
          </ReportButton>
        </div>

        {/* Shareable link (after HTML generation) */}
        {status === 'html-ready' && shareUrl && (
          <div
            style={{
              backgroundColor: 'rgba(0,208,132,0.06)',
              border: '1px solid rgba(0,208,132,0.25)',
              borderRadius: '6px',
              padding: '8px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ fontSize: '0.7rem', color: 'var(--accent-primary)', fontWeight: 600 }}>
              ✓ Report ready
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                onClick={handleOpenHTML}
                style={{
                  flex: 1,
                  padding: '5px',
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--bg-primary)',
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
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                }}
              >
                Download .html
              </button>
            </div>
            <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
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
              backgroundColor: 'rgba(255,71,87,0.08)',
              border: '1px solid rgba(255,71,87,0.3)',
              borderRadius: '6px',
              fontSize: '0.73rem',
              color: 'var(--accent-loss)',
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
        backgroundColor: disabled ? 'var(--bg-primary)' : bgColor,
        color: disabled ? 'var(--text-muted)' : color,
        border: `1px solid ${disabled ? 'var(--border)' : borderColor}`,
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
