/**
 * AOISelector — draw-a-rectangle tool for defining the analysis area.
 *
 * When active, the user clicks+drags on the map to draw a bounding box.
 * The resulting [west, south, east, north] bbox is emitted via onBBoxChange.
 * A visual rectangle is drawn on a canvas overlay while dragging.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import maplibregl from 'maplibre-gl';
import type { BBox } from '../../types/api';

interface AOISelectorProps {
  map: maplibregl.Map | null;
  onBBoxChange: (bbox: BBox | null) => void;
  currentBBox: BBox | null;
}

type DragState = {
  startLngLat: maplibregl.LngLat;
  startPixel: { x: number; y: number };
};

export default function AOISelector({ map, onBBoxChange, currentBBox }: AOISelectorProps) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const dragRef = useRef<DragState | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const sourceAddedRef = useRef(false);

  // Draw rectangle on the map via a GeoJSON source+layer once bbox is set
  const updateBBoxLayer = useCallback((bbox: BBox | null) => {
    if (!map || !map.isStyleLoaded()) return;

    const SOURCE_ID = 'aoi-bbox-source';
    const LAYER_ID = 'aoi-bbox-layer';
    const OUTLINE_ID = 'aoi-bbox-outline';

    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      sourceAddedRef.current = true;
    }

    if (!map.getLayer(LAYER_ID)) {
      map.addLayer({
        id: LAYER_ID,
        type: 'fill',
        source: SOURCE_ID,
        paint: { 'fill-color': '#00d084', 'fill-opacity': 0.12 },
      });
    }

    if (!map.getLayer(OUTLINE_ID)) {
      map.addLayer({
        id: OUTLINE_ID,
        type: 'line',
        source: SOURCE_ID,
        paint: { 'line-color': '#00d084', 'line-width': 2, 'line-dasharray': [3, 2] },
      });
    }

    const src = map.getSource(SOURCE_ID) as maplibregl.GeoJSONSource;
    if (bbox) {
      src.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [[
                [bbox.west, bbox.south],
                [bbox.east, bbox.south],
                [bbox.east, bbox.north],
                [bbox.west, bbox.north],
                [bbox.west, bbox.south],
              ]],
            },
            properties: {},
          },
        ],
      });
    } else {
      src.setData({ type: 'FeatureCollection', features: [] });
    }
  }, [map]);

  // Create canvas overlay for live drag feedback
  const getOrCreateOverlay = useCallback((): HTMLCanvasElement | null => {
    if (!map) return null;
    const container = map.getContainer();
    if (overlayRef.current && container.contains(overlayRef.current)) {
      return overlayRef.current;
    }
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;z-index:5;';
    const mapCanvas = map.getCanvas();
    canvas.width = mapCanvas.clientWidth;
    canvas.height = mapCanvas.clientHeight;
    container.appendChild(canvas);
    overlayRef.current = canvas;
    return canvas;
  }, [map]);

  const clearOverlay = useCallback(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const drawOverlayRect = useCallback((x1: number, y1: number, x2: number, y2: number) => {
    const canvas = getOrCreateOverlay();
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const x = Math.min(x1, x2);
    const y = Math.min(y1, y2);
    const w = Math.abs(x2 - x1);
    const h = Math.abs(y2 - y1);
    ctx.fillStyle = 'rgba(0,208,132,0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#00d084';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(x, y, w, h);
  }, [getOrCreateOverlay]);

  // Mouse handlers
  useEffect(() => {
    if (!map || !isActive) return;

    const canvas = map.getCanvas();
    canvas.style.cursor = 'crosshair';

    const onMouseDown = (e: MouseEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const pixel = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const lngLat = map.unproject([pixel.x, pixel.y]);
      dragRef.current = { startLngLat: lngLat, startPixel: pixel };
      setIsDrawing(true);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const rect = canvas.getBoundingClientRect();
      const curPixel = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      drawOverlayRect(
        dragRef.current.startPixel.x,
        dragRef.current.startPixel.y,
        curPixel.x,
        curPixel.y,
      );
    };

    const onMouseUp = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const rect = canvas.getBoundingClientRect();
      const endPixel = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const endLngLat = map.unproject([endPixel.x, endPixel.y]);

      const west = Math.min(dragRef.current.startLngLat.lng, endLngLat.lng);
      const east = Math.max(dragRef.current.startLngLat.lng, endLngLat.lng);
      const south = Math.min(dragRef.current.startLngLat.lat, endLngLat.lat);
      const north = Math.max(dragRef.current.startLngLat.lat, endLngLat.lat);

      // Reject degenerate (zero-size) drag
      if (Math.abs(east - west) > 0.001 && Math.abs(north - south) > 0.001) {
        const bbox: BBox = {
          west: parseFloat(west.toFixed(6)),
          south: parseFloat(south.toFixed(6)),
          east: parseFloat(east.toFixed(6)),
          north: parseFloat(north.toFixed(6)),
        };
        onBBoxChange(bbox);
        updateBBoxLayer(bbox);
      }

      dragRef.current = null;
      setIsDrawing(false);
      clearOverlay();
      // Deactivate draw mode after one selection
      setIsActive(false);
    };

    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.style.cursor = '';
      clearOverlay();
    };
  }, [map, isActive, drawOverlayRect, clearOverlay, onBBoxChange, updateBBoxLayer]);

  // Keep bbox layer in sync with external currentBBox
  useEffect(() => {
    if (!map) return;
    const sync = () => updateBBoxLayer(currentBBox);
    if (map.isStyleLoaded()) {
      sync();
    } else {
      map.once('load', sync);
    }
  }, [map, currentBBox, updateBBoxLayer]);

  const handleClear = () => {
    onBBoxChange(null);
    updateBBoxLayer(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={() => setIsActive((v) => !v)}
          style={{
            flex: 1,
            padding: '8px 12px',
            backgroundColor: isActive ? 'var(--bg-hover)' : 'var(--bg-card)',
            color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
            border: `1px solid ${isActive ? 'var(--accent-primary)' : 'var(--border-bright)'}`,
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '0.8125rem',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            transition: 'background-color 0.15s, color 0.15s, box-shadow 0.15s',
            boxShadow: isActive ? '0 0 8px rgba(0,208,132,0.2)' : 'none',
          }}
          aria-pressed={isActive}
          title={isActive ? 'Click and drag on map to draw AOI' : 'Activate AOI drawing'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M3 9h18M9 3v18" />
          </svg>
          {isActive ? (isDrawing ? 'Drawing…' : 'Draw on map') : 'Select AOI'}
        </button>

        {currentBBox && (
          <button
            onClick={handleClear}
            style={{
              padding: '8px 10px',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-muted)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.8125rem',
              lineHeight: 1,
            }}
            title="Clear selection"
            aria-label="Clear AOI selection"
          >
            ✕
          </button>
        )}
      </div>

      {currentBBox && (
        <div
          style={{
            padding: '8px 10px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-bright)',
            borderRadius: '6px',
            fontSize: '0.75rem',
            color: 'var(--accent-secondary)',
            fontFamily: "'JetBrains Mono', monospace",
            lineHeight: 1.6,
          }}
        >
          <div>W: {currentBBox.west.toFixed(4)}  E: {currentBBox.east.toFixed(4)}</div>
          <div>S: {currentBBox.south.toFixed(4)}  N: {currentBBox.north.toFixed(4)}</div>
        </div>
      )}
    </div>
  );
}
