/**
 * ChangeLayer — deck.gl overlay for mangrove change detection results.
 *
 * At zoom < 10: shows H3HexagonLayer (overview aggregated view)
 * At zoom >= 10: shows GeoJsonLayer (individual patch polygons)
 *
 * Colors:
 *   Loss  → #ef4444 (Tailwind red-500)   → RGB [239, 68, 68]
 *   Gain  → #22c55e (Tailwind green-500) → RGB [34, 197, 94]
 *   Other → transparent
 */

import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { MapboxOverlay } from '@deck.gl/mapbox';
import { GeoJsonLayer } from '@deck.gl/layers';
import { H3HexagonLayer } from '@deck.gl/geo-layers';
import type { GeoJSONFeatureCollection, GeoJSONFeature, ChangeProperties } from '../../types/api';

const LOSS_COLOR: [number, number, number, number] = [239, 68, 68, 200];
const GAIN_COLOR: [number, number, number, number] = [34, 197, 94, 200];
const TRANSPARENT: [number, number, number, number] = [0, 0, 0, 0];

function changeColor(changeType: string): [number, number, number, number] {
  if (changeType === 'loss') return LOSS_COLOR;
  if (changeType === 'gain') return GAIN_COLOR;
  return TRANSPARENT;
}

interface ChangeLayerProps {
  map: maplibregl.Map | null;
  changeFeatures: GeoJSONFeatureCollection | null;
  h3Features: GeoJSONFeatureCollection | null;
  selectedQuarter: string | null;
  onFeatureClick: (feature: GeoJSONFeature) => void;
}

export default function ChangeLayer({
  map,
  changeFeatures,
  h3Features,
  selectedQuarter,
  onFeatureClick,
}: ChangeLayerProps) {
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const zoomRef = useRef<number>(5);

  // Filter features to those up to and including the selected quarter (cumulative view)
  function filterByQuarter<T extends GeoJSONFeature>(features: T[], quarter: string | null): T[] {
    if (!quarter) return features;
    return features.filter((f) => {
      const q = (f.properties as ChangeProperties).quarter;
      return !q || q <= quarter;
    });
  }

  useEffect(() => {
    if (!map) return;

    // Create overlay once
    if (!overlayRef.current) {
      const overlay = new MapboxOverlay({ layers: [] });
      map.addControl(overlay as unknown as maplibregl.IControl);
      overlayRef.current = overlay;
    }

    const updateLayers = () => {
      const zoom = map.getZoom();
      zoomRef.current = zoom;

      const rawChange = changeFeatures?.features ?? [];
      const rawH3 = h3Features?.features ?? [];

      const filteredChange = filterByQuarter(rawChange, selectedQuarter);
      const filteredH3 = filterByQuarter(rawH3, selectedQuarter);

      const layers =
        zoom < 10 && filteredH3.length > 0
          ? [
              new H3HexagonLayer({
                id: 'h3-change-layer',
                data: filteredH3,
                getHexagon: (f) => (f as GeoJSONFeature & { properties: { h3_index: string } }).properties.h3_index,
                getFillColor: (f) => {
                  const props = (f as GeoJSONFeature).properties as ChangeProperties;
                  return changeColor(props?.change_type ?? '');
                },
                getElevation: 0,
                extruded: false,
                pickable: true,
                opacity: 0.7,
                onClick: (info) => {
                  if (info.object) onFeatureClick(info.object as GeoJSONFeature);
                },
                updateTriggers: { getFillColor: [selectedQuarter] },
              }),
            ]
          : [
              new GeoJsonLayer({
                id: 'change-geojson-layer',
                data: { type: 'FeatureCollection', features: filteredChange } as GeoJSON.FeatureCollection,
                filled: true,
                stroked: true,
                getFillColor: (f) => {
                  const props = (f as GeoJSONFeature).properties as ChangeProperties;
                  return changeColor(props?.change_type ?? '');
                },
                getLineColor: (f) => {
                  const props = (f as GeoJSONFeature).properties as ChangeProperties;
                  const base = changeColor(props?.change_type ?? '');
                  return [base[0], base[1], base[2], 255] as [number, number, number, number];
                },
                lineWidthMinPixels: 1,
                pickable: true,
                autoHighlight: true,
                highlightColor: [255, 255, 255, 80],
                onClick: (info) => {
                  if (info.object) onFeatureClick(info.object as GeoJSONFeature);
                },
                updateTriggers: { getFillColor: [selectedQuarter], getLineColor: [selectedQuarter] },
              }),
            ];

      overlayRef.current?.setProps({ layers });
    };

    map.on('zoom', updateLayers);
    updateLayers();

    return () => {
      map.off('zoom', updateLayers);
    };
  }, [map, changeFeatures, h3Features, selectedQuarter, onFeatureClick]);

  // Cleanup overlay on unmount
  useEffect(() => {
    return () => {
      if (overlayRef.current && map) {
        try {
          map.removeControl(overlayRef.current as unknown as maplibregl.IControl);
        } catch {
          // ignore if already removed
        }
        overlayRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {/* Legend — positioned absolute over map via parent container */}
      {(changeFeatures?.features.length ?? 0) > 0 && (
        <div
          style={{
            position: 'absolute',
            bottom: '32px',
            right: '12px',
            backgroundColor: 'rgba(255,255,255,0.92)',
            borderRadius: '8px',
            padding: '10px 14px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            fontSize: '0.75rem',
            color: '#374151',
            zIndex: 5,
            minWidth: '130px',
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: '8px', color: '#111827' }}>Change Detection</div>
          <LegendRow color="#ef4444" label="Mangrove loss" />
          <LegendRow color="#22c55e" label="Mangrove gain" />
        </div>
      )}
    </>
  );
}

function LegendRow({ color, label }: { color: string; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '5px' }}>
      <span
        style={{
          width: '14px',
          height: '14px',
          borderRadius: '3px',
          backgroundColor: color,
          flexShrink: 0,
        }}
      />
      <span>{label}</span>
    </div>
  );
}
