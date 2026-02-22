/**
 * LayerManager — adds and toggles GeoJSON layers on the MapLibre map.
 *
 * Layers:
 *   1. Indonesia boundary (line, dark grey)
 *   2. GMW 2020 mangrove baseline (fill, semi-transparent green)
 *   3. Mock concessions (line + fill, orange outline)
 *
 * The component has no visible DOM output — it manages map sources/layers only.
 * The `visible` prop object drives layer visibility via setLayoutProperty.
 */

import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';

export type LayerVisibility = {
  mangroveBaseline: boolean;
  concessions: boolean;
  indonesiaBoundary: boolean;
};

interface LayerManagerProps {
  map: maplibregl.Map | null;
  visible: LayerVisibility;
}

// GeoJSON source IDs
const SOURCE_BOUNDARY = 'indonesia-boundary';
const SOURCE_BASELINE = 'gmw-baseline';
const SOURCE_CONCESSIONS = 'concessions';

// Layer IDs
const LAYER_BOUNDARY = 'layer-indonesia-boundary';
const LAYER_BASELINE_FILL = 'layer-baseline-fill';
const LAYER_CONCESSIONS_LINE = 'layer-concessions-line';
const LAYER_CONCESSIONS_FILL = 'layer-concessions-fill';

// Very simplified Indonesia bounding polygon (not a precise boundary — for visual context only)
const INDONESIA_BOUNDARY_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [94.97, 5.9],
            [141.02, 5.9],
            [141.02, -11.0],
            [94.97, -11.0],
            [94.97, 5.9],
          ],
        ],
      },
      properties: { name: 'Indonesia (approximate extent)' },
    },
  ],
};

function addLayersToMap(map: maplibregl.Map): void {
  // ── Indonesia boundary ──────────────────────────────────────────
  if (!map.getSource(SOURCE_BOUNDARY)) {
    map.addSource(SOURCE_BOUNDARY, {
      type: 'geojson',
      data: INDONESIA_BOUNDARY_GEOJSON as GeoJSON.FeatureCollection,
    });
  }

  if (!map.getLayer(LAYER_BOUNDARY)) {
    map.addLayer({
      id: LAYER_BOUNDARY,
      type: 'line',
      source: SOURCE_BOUNDARY,
      paint: {
        'line-color': '#374151',
        'line-width': 1.5,
        'line-dasharray': [4, 2],
      },
    });
  }

  // ── GMW 2020 mangrove baseline ──────────────────────────────────
  if (!map.getSource(SOURCE_BASELINE)) {
    map.addSource(SOURCE_BASELINE, {
      type: 'geojson',
      data: '/api/data/gmw-baseline',  // proxied via vite → backend serves at /api/data/*
    });
  }

  if (!map.getLayer(LAYER_BASELINE_FILL)) {
    map.addLayer({
      id: LAYER_BASELINE_FILL,
      type: 'fill',
      source: SOURCE_BASELINE,
      paint: {
        'fill-color': '#22c55e',       // Tailwind green-500
        'fill-opacity': 0.35,
        'fill-outline-color': '#16a34a',
      },
    });
  }

  // ── Mock concessions ────────────────────────────────────────────
  if (!map.getSource(SOURCE_CONCESSIONS)) {
    map.addSource(SOURCE_CONCESSIONS, {
      type: 'geojson',
      data: '/api/data/concessions',
    });
  }

  if (!map.getLayer(LAYER_CONCESSIONS_FILL)) {
    map.addLayer({
      id: LAYER_CONCESSIONS_FILL,
      type: 'fill',
      source: SOURCE_CONCESSIONS,
      paint: {
        'fill-color': '#f97316',       // Tailwind orange-500
        'fill-opacity': 0.08,
      },
    });
  }

  if (!map.getLayer(LAYER_CONCESSIONS_LINE)) {
    map.addLayer({
      id: LAYER_CONCESSIONS_LINE,
      type: 'line',
      source: SOURCE_CONCESSIONS,
      paint: {
        'line-color': '#f97316',
        'line-width': 1.5,
      },
    });
  }
}

function setLayerVisibility(
  map: maplibregl.Map,
  layerId: string,
  visible: boolean,
): void {
  if (map.getLayer(layerId)) {
    map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
  }
}

export default function LayerManager({ map, visible }: LayerManagerProps) {
  const layersAdded = useRef(false);

  // Add layers once when the map is ready
  useEffect(() => {
    if (!map) return;

    const tryAddLayers = () => {
      if (map.isStyleLoaded() && !layersAdded.current) {
        addLayersToMap(map);
        layersAdded.current = true;

        // Apply initial visibility
        setLayerVisibility(map, LAYER_BOUNDARY, visible.indonesiaBoundary);
        setLayerVisibility(map, LAYER_BASELINE_FILL, visible.mangroveBaseline);
        setLayerVisibility(map, LAYER_CONCESSIONS_FILL, visible.concessions);
        setLayerVisibility(map, LAYER_CONCESSIONS_LINE, visible.concessions);
      }
    };

    if (map.isStyleLoaded()) {
      tryAddLayers();
    } else {
      map.once('load', tryAddLayers);
    }

    return () => {
      // Clean up layers when component unmounts
      if (map && layersAdded.current) {
        [LAYER_BOUNDARY, LAYER_BASELINE_FILL, LAYER_CONCESSIONS_FILL, LAYER_CONCESSIONS_LINE].forEach((id) => {
          if (map.getLayer(id)) map.removeLayer(id);
        });
        [SOURCE_BOUNDARY, SOURCE_BASELINE, SOURCE_CONCESSIONS].forEach((id) => {
          if (map.getSource(id)) map.removeSource(id);
        });
        layersAdded.current = false;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // Sync visibility changes after layers are added
  useEffect(() => {
    if (!map || !layersAdded.current) return;
    setLayerVisibility(map, LAYER_BOUNDARY, visible.indonesiaBoundary);
  }, [map, visible.indonesiaBoundary]);

  useEffect(() => {
    if (!map || !layersAdded.current) return;
    setLayerVisibility(map, LAYER_BASELINE_FILL, visible.mangroveBaseline);
  }, [map, visible.mangroveBaseline]);

  useEffect(() => {
    if (!map || !layersAdded.current) return;
    setLayerVisibility(map, LAYER_CONCESSIONS_FILL, visible.concessions);
    setLayerVisibility(map, LAYER_CONCESSIONS_LINE, visible.concessions);
  }, [map, visible.concessions]);

  return null; // no DOM output
}
