/**
 * DateRangePicker — start/end date inputs with validation for the analysis window.
 *
 * Rules:
 *   - Start date must be on or after 2016-06-23 (Sentinel-2 L2A launch)
 *   - End date must be after start date
 *   - Date range must be at least 3 months (need ≥2 quarters for change detection)
 *   - Emits { start, end } ISO strings via onChange, or null if invalid
 */

import { useState, useEffect } from 'react';

// Sentinel-2 L2A availability start date
const S2_MIN_DATE = '2016-06-23';
// Don't allow future analysis
const today = new Date().toISOString().slice(0, 10);

export interface DateRange {
  start: string;
  end: string;
}

interface DateRangePickerProps {
  value: DateRange | null;
  onChange: (range: DateRange | null) => void;
}

function monthsBetween(a: string, b: string): number {
  const dateA = new Date(a);
  const dateB = new Date(b);
  return (
    (dateB.getFullYear() - dateA.getFullYear()) * 12 +
    (dateB.getMonth() - dateA.getMonth())
  );
}

export default function DateRangePicker({ value, onChange }: DateRangePickerProps) {
  const [start, setStart] = useState(value?.start ?? '2023-01-01');
  const [end, setEnd] = useState(value?.end ?? '2023-12-31');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (value) {
      setStart(value.start);
      setEnd(value.end);
    }
  }, [value]);

  const validate = (s: string, e: string): string | null => {
    if (!s || !e) return 'Both dates are required.';
    if (s < S2_MIN_DATE) return `Start date must be on or after ${S2_MIN_DATE} (Sentinel-2 availability).`;
    if (e > today) return 'End date cannot be in the future.';
    if (e <= s) return 'End date must be after start date.';
    if (monthsBetween(s, e) < 3) return 'Date range must span at least 3 months for quarterly analysis.';
    return null;
  };

  const handleChange = (newStart: string, newEnd: string) => {
    const err = validate(newStart, newEnd);
    setError(err);
    if (!err) {
      onChange({ start: newStart, end: newEnd });
    } else {
      onChange(null);
    }
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--text-secondary)',
    marginBottom: '4px',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '7px 10px',
    border: '1px solid var(--border-bright)',
    borderRadius: '6px',
    fontSize: '0.8125rem',
    color: 'var(--text-primary)',
    backgroundColor: 'var(--bg-card)',
    boxSizing: 'border-box',
    outline: 'none',
    cursor: 'pointer',
    colorScheme: 'dark',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div>
        <label htmlFor="date-start" style={labelStyle}>
          Start date
        </label>
        <input
          id="date-start"
          type="date"
          value={start}
          min={S2_MIN_DATE}
          max={today}
          style={inputStyle}
          onChange={(e) => {
            setStart(e.target.value);
            handleChange(e.target.value, end);
          }}
        />
      </div>

      <div>
        <label htmlFor="date-end" style={labelStyle}>
          End date
        </label>
        <input
          id="date-end"
          type="date"
          value={end}
          min={S2_MIN_DATE}
          max={today}
          style={inputStyle}
          onChange={(e) => {
            setEnd(e.target.value);
            handleChange(start, e.target.value);
          }}
        />
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '8px 10px',
            backgroundColor: 'rgba(255,71,87,0.08)',
            border: '1px solid rgba(255,71,87,0.3)',
            borderRadius: '6px',
            fontSize: '0.75rem',
            color: 'var(--accent-loss)',
            lineHeight: 1.5,
          }}
        >
          {error}
        </div>
      )}

      {!error && start && end && (
        <div
          style={{
            fontSize: '0.75rem',
            color: 'var(--text-muted)',
            textAlign: 'center',
            fontFamily: "'JetBrains Mono', monospace",
          }}
        >
          {monthsBetween(start, end)} months · ~{Math.ceil(monthsBetween(start, end) / 3)} quarters
        </div>
      )}
    </div>
  );
}
