import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
export interface MapRef {
  getMap: () => maplibregl.Map | null;
}
interface MapProps {
  onReady?: (map: maplibregl.Map) => void;
}
const Map = forwardRef<MapRef, MapProps>(({ onReady }, ref) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  useImperativeHandle(ref, () => ({
    getMap: () => mapRef.current,
  }));
  useEffect(() => {
    if (!mapContainerRef.current) return;
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
      center: [118, -2],
      zoom: 5,
    });

    mapRef.current = map;
    map.once('load', () => {
      if (onReady) onReady(map);
    });
    return () => {
      map.remove();
      mapRef.current = null;
    };
  // onReady is stable (useCallback in App.tsx) - omit from deps intentionally
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={mapContainerRef}
      style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 }}
    />
  );
});

Map.displayName = 'Map';
export default Map;
