/**
 * TimeSlider — quarter selector with Recharts area chart and play/pause animation.
 *
 * Shows cumulative loss/gain trend. The selected quarter filters the change layer
 * to display results up to (and including) that quarter.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { TimeSeriesPoint } from '../../types/api';

interface TimeSliderProps {
  timeseries: TimeSeriesPoint[];
  selectedQuarter: string | null;
  onQuarterChange: (quarter: string) => void;
}

export default function TimeSlider({ timeseries, selectedQuarter, onQuarterChange }: TimeSliderProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const quarters = timeseries.map((p) => p.quarter);
  const currentIndex = selectedQuarter ? quarters.indexOf(selectedQuarter) : quarters.length - 1;
  const safeIndex = currentIndex === -1 ? quarters.length - 1 : currentIndex;

  const goToIndex = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(quarters.length - 1, idx));
      if (quarters[clamped]) onQuarterChange(quarters[clamped]);
    },
    [quarters, onQuarterChange],
  );

  // Play/pause animation — advance one quarter per second
  useEffect(() => {
    if (!isPlaying) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      goToIndex(safeIndex + 1);
      // Stop at end
      if (safeIndex >= quarters.length - 1) setIsPlaying(false);
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, safeIndex, quarters.length, goToIndex]);

  // Pause when new data arrives
  useEffect(() => {
    setIsPlaying(false);
  }, [timeseries]);

  if (timeseries.length === 0) return null;

  const currentPoint = timeseries[safeIndex];
  // Cumulative totals up to selected quarter
  const cumulativeLoss = timeseries.slice(0, safeIndex + 1).reduce((sum, p) => sum + p.loss_ha, 0);
  const cumulativeGain = timeseries.slice(0, safeIndex + 1).reduce((sum, p) => sum + p.gain_ha, 0);

  // Chart data — show quarters up to current for the area fill
  const chartData = timeseries.map((p, i) => ({
    quarter: p.quarter.replace(/-Q/, ' Q'),
    loss: p.loss_ha,
    gain: p.gain_ha,
    active: i <= safeIndex,
  }));

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-bright)',
        borderRadius: '8px',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      {/* Quarter label + summary */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em', fontFamily: "'JetBrains Mono', monospace" }}>
            {currentPoint.quarter.replace(/-Q/, ' Q')}
          </div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Cumulative · {quarters.length} quarters
          </div>
        </div>
        <div style={{ display: 'flex', gap: '12px', fontSize: '0.75rem', textAlign: 'right' }}>
          <div>
            <div style={{ color: 'var(--accent-loss)', fontWeight: 600 }}>−{cumulativeLoss.toFixed(1)} ha</div>
            <div style={{ color: 'var(--text-muted)' }}>loss</div>
          </div>
          <div>
            <div style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>+{cumulativeGain.toFixed(1)} ha</div>
            <div style={{ color: 'var(--text-muted)' }}>gain</div>
          </div>
        </div>
      </div>

      {/* Recharts area chart */}
      <div style={{ height: '80px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -30, bottom: 0 }}>
            <XAxis
              dataKey="quarter"
              tick={{ fontSize: 9, fill: '#3d6b56' }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
            />
            <YAxis tick={{ fontSize: 9, fill: '#3d6b56' }} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{ fontSize: '0.75rem', borderRadius: '6px', border: '1px solid #2d6048', backgroundColor: '#162620', color: '#e8f5f0' }}
              formatter={(value: number, name: string) => [
                `${value.toFixed(1)} ha`,
                name === 'loss' ? 'Loss' : 'Gain',
              ]}
            />
            <Area
              type="monotone"
              dataKey="loss"
              stroke="#ff4757"
              fill="rgba(255,71,87,0.12)"
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="gain"
              stroke="#00d084"
              fill="rgba(0,208,132,0.12)"
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Slider */}
      <input
        type="range"
        min={0}
        max={quarters.length - 1}
        value={safeIndex}
        onChange={(e) => {
          setIsPlaying(false);
          goToIndex(Number(e.target.value));
        }}
        style={{ width: '100%', accentColor: '#00d084', cursor: 'pointer' }}
        aria-label="Select quarter"
      />

      {/* Controls row */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        {/* Step back */}
        <IconButton
          onClick={() => { setIsPlaying(false); goToIndex(safeIndex - 1); }}
          disabled={safeIndex === 0}
          title="Previous quarter"
        >
          ◀
        </IconButton>

        {/* Play / Pause */}
        <button
          onClick={() => setIsPlaying((v) => !v)}
          disabled={safeIndex >= quarters.length - 1 && !isPlaying}
          style={{
            flex: 1,
            padding: '6px',
            backgroundColor: isPlaying ? 'rgba(255,71,87,0.1)' : 'rgba(0,208,132,0.08)',
            color: isPlaying ? 'var(--accent-loss)' : 'var(--accent-primary)',
            border: `1px solid ${isPlaying ? 'rgba(255,71,87,0.3)' : 'rgba(0,208,132,0.25)'}`,
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '0.8rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
          }}
        >
          {isPlaying ? '⏸ Pause' : '▶ Play'}
        </button>

        {/* Step forward */}
        <IconButton
          onClick={() => { setIsPlaying(false); goToIndex(safeIndex + 1); }}
          disabled={safeIndex >= quarters.length - 1}
          title="Next quarter"
        >
          ▶
        </IconButton>
      </div>
    </div>
  );
}

function IconButton({
  children,
  onClick,
  disabled,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled: boolean;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        padding: '6px 10px',
        backgroundColor: disabled ? 'var(--bg-primary)' : 'var(--bg-card)',
        color: disabled ? 'var(--text-muted)' : 'var(--text-secondary)',
        border: '1px solid var(--border)',
        borderRadius: '6px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontSize: '0.75rem',
        lineHeight: 1,
      }}
    >
      {children}
    </button>
  );
}
