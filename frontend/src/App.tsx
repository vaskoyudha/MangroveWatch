import { useRef, useState, useCallback } from 'react';
import maplibregl from 'maplibre-gl';
import Map, { MapRef } from './components/Map';
import Sidebar from './components/Sidebar';
import LayerManager, { LayerVisibility } from './components/layers/LayerManager';
import ChangeLayer from './components/layers/ChangeLayer';
import DrillDownPanel from './components/panels/DrillDownPanel';
import { useAnalysis } from './hooks/useAnalysis';
import type { BBox, GeoJSONFeature } from './types/api';
import type { DateRange } from './components/controls/DateRangePicker';

function App() {
  const mapRef = useRef<MapRef>(null);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);

  const [layerVisibility, setLayerVisibility] = useState<LayerVisibility>({
    mangroveBaseline: true,
    concessions: true,
    indonesiaBoundary: true,
  });
  const [bbox, setBBox] = useState<BBox | null>(null);
  const [dateRange, setDateRange] = useState<DateRange | null>({
    start: '2023-01-01',
    end: '2023-12-31',
  });

  // Analysis state from hook
  const { state: analysisState, runAnalysis } = useAnalysis();

  // Selected quarter for change layer filtering + time slider
  const [selectedQuarter, setSelectedQuarter] = useState<string | null>(null);

  // Feature selected via map click → DrillDownPanel
  const [selectedFeature, setSelectedFeature] = useState<GeoJSONFeature | null>(null);

  const toggleLayer = (key: keyof LayerVisibility) => {
    setLayerVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleMapReady = useCallback((map: maplibregl.Map) => {
    setMapInstance(map);
  }, []);

  const handleAnalyze = useCallback(() => {
    if (!bbox || !dateRange) return;
    setSelectedFeature(null);
    setSelectedQuarter(null);
    runAnalysis(
      [bbox.west, bbox.south, bbox.east, bbox.north],
      dateRange.start,
      dateRange.end,
    );
  }, [bbox, dateRange, runAnalysis]);

  const handleFeatureClick = useCallback((feature: GeoJSONFeature) => {
    setSelectedFeature(feature);
  }, []);

  const handleQuarterChange = useCallback((quarter: string) => {
    setSelectedQuarter(quarter);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }}>
      {/* T25: Global disclaimer banner — always visible, non-dismissible */}
      <div
        role="banner"
        aria-label="Mock data disclaimer"
        style={{
          flexShrink: 0,
          backgroundColor: '#1a1205',
          color: 'var(--accent-carbon)',
          borderBottom: '1px solid #3d2a00',
          padding: '6px 16px',
          fontSize: '0.72rem',
          fontWeight: 600,
          textAlign: 'center',
          letterSpacing: '0.02em',
          zIndex: 100,
          fontFamily: "'JetBrains Mono', monospace",
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
        }}
      >
        <span style={{
          width: '6px',
          height: '6px',
          backgroundColor: 'var(--accent-carbon)',
          borderRadius: '50%',
          display: 'inline-block',
          animation: 'pulse 2s infinite'
        }}></span>
        <style>{`@keyframes pulse { 0% { opacity: 1; } 50% { opacity: 0.4; } 100% { opacity: 1; } }`}</style>
        MOCK DATA — This demo uses fictional concession boundaries and simulated satellite analysis. Not for real-world use.
      </div>

      <div style={{ display: 'flex', flexDirection: 'row', flex: 1, overflow: 'hidden' }}>
        <Sidebar
          layerVisibility={layerVisibility}
          onToggleLayer={toggleLayer}
          bbox={bbox}
          onBBoxChange={setBBox}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          map={mapInstance}
          analysisState={analysisState}
          onAnalyze={handleAnalyze}
          selectedQuarter={selectedQuarter}
          onQuarterChange={handleQuarterChange}
        />
        <div
          data-testid="map-container"
          style={{ flex: 1, position: 'relative', overflow: 'hidden' }}
        >
          <Map ref={mapRef} onReady={handleMapReady} />
          <LayerManager
            map={mapInstance}
            visible={layerVisibility}
          />
          <ChangeLayer
            map={mapInstance}
            changeFeatures={analysisState.changeFeatures}
            h3Features={analysisState.h3Features}
            selectedQuarter={selectedQuarter}
            onFeatureClick={handleFeatureClick}
          />
          <DrillDownPanel
            feature={selectedFeature}
            onClose={() => setSelectedFeature(null)}
          />
        </div>
      </div>
    </div>
  );
}

export default App;
