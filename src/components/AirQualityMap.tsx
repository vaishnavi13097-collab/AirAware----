import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  type MapMouseEvent,
  useMap,
} from '@vis.gl/react-google-maps';
import { Layers, Crosshair } from 'lucide-react';
import type { HeatmapLayerType, MonitoredLocation } from '../types/airQuality';
import { classifyUsAqi } from '../utils/airQualityAnalytics';

interface AirQualityMapProps {
  activeLocation: MonitoredLocation;
  savedLocations: MonitoredLocation[];
  activeUsAqi: number;
  onSelectCoordinates: (lat: number, lng: number) => void;
  onSelectSavedLocation: (loc: MonitoredLocation) => void;
}

const HEATMAP_OPTIONS: Array<{
  id: HeatmapLayerType;
  label: string;
  description: string;
}> = [
  { id: 'US_AQI', label: 'US AQI', description: 'EPA 0–500 air pollution scale' },
  { id: 'UAQI_RED_GREEN', label: 'Universal AQI', description: 'Global 0–100 cleanliness gradient' },
  { id: 'PM25_INDIGO_PERSIAN', label: 'PM2.5 Density', description: 'Fine particulate concentration' },
];

/**
 * Internal controller component that manages camera panning and the
 * Google Air Quality ImageMapType heatmap overlay imperatively via useMap().
 */
function MapCameraAndHeatmapController({
  lat,
  lng,
  heatmapEnabled,
  heatmapLayer,
  opacity,
}: {
  lat: number;
  lng: number;
  heatmapEnabled: boolean;
  heatmapLayer: HeatmapLayerType;
  opacity: number;
}) {
  const map = useMap();
  const overlayRef = useRef<google.maps.ImageMapType | null>(null);
  const lastCenteredRef = useRef<string>('');

  // Smoothly pan map when active location coordinates change
  useEffect(() => {
    if (!map) return;
    const coordKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (lastCenteredRef.current === coordKey) return;
    lastCenteredRef.current = coordKey;
    map.panTo({ lat, lng });
  }, [map, lat, lng]);

  // Mount or remove Google Air Quality heatmap tile overlay
  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.ImageMapType) return;

    const clearOverlay = () => {
      if (overlayRef.current) {
        const overlays = map.overlayMapTypes;
        for (let i = overlays.getLength() - 1; i >= 0; i--) {
          if (overlays.getAt(i) === overlayRef.current) {
            overlays.removeAt(i);
          }
        }
        overlayRef.current = null;
      }
    };

    clearOverlay();

    if (!heatmapEnabled) {
      return;
    }

    const imageMapType = new google.maps.ImageMapType({
      getTileUrl: (coord, zoom) => {
        if (!coord || zoom < 0 || zoom > 16) return null;
        const numTiles = 1 << zoom;
        if (coord.y < 0 || coord.y >= numTiles) return null;
        const x = ((coord.x % numTiles) + numTiles) % numTiles;
        return `/api/heatmap/${heatmapLayer}/${zoom}/${x}/${coord.y}`;
      },
      tileSize: new google.maps.Size(256, 256),
      maxZoom: 16,
      minZoom: 0,
      name: `Air Quality (${heatmapLayer})`,
      opacity,
    });

    map.overlayMapTypes.insertAt(0, imageMapType);
    overlayRef.current = imageMapType;

    return () => {
      clearOverlay();
    };
  }, [map, heatmapEnabled, heatmapLayer, opacity]);

  return null;
}

export function AirQualityMap({
  activeLocation,
  savedLocations,
  activeUsAqi,
  onSelectCoordinates,
  onSelectSavedLocation,
}: AirQualityMapProps) {
  const [heatmapEnabled, setHeatmapEnabled] = useState(false);
  const [heatmapLayer, setHeatmapLayer] = useState<HeatmapLayerType>('US_AQI');
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.58);
  const hasApiKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
  const classification = classifyUsAqi(activeUsAqi);

  const handleMapClick = (event: MapMouseEvent) => {
    const latLng = event.detail.latLng;
    if (!latLng) return;
    onSelectCoordinates(latLng.lat, latLng.lng);
  };

  return (
    <section
      aria-label="Interactive air quality map"
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
    >
      {/* Map Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Crosshair className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <span>Click anywhere on the map to sample local air quality</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHeatmapEnabled((v) => !v)}
            aria-pressed={heatmapEnabled}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              heatmapEnabled
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{heatmapEnabled ? 'Heatmap On' : 'AQI Heatmap'}</span>
          </button>

          {heatmapEnabled && (
            <div
              role="group"
              aria-label="Heatmap layer selector"
              className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5"
            >
              {HEATMAP_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setHeatmapLayer(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    heatmapLayer === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Map Viewport (explicit non-zero height required per CF2) */}
      <div className="relative h-[400px] w-full bg-slate-100 lg:h-[460px]" data-testid="air-quality-map">
        {hasApiKey ? (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={{ lat: activeLocation.lat, lng: activeLocation.lng }}
            defaultZoom={10}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={true}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={handleMapClick}
            style={{ width: '100%', height: '100%' }}
          >
            <MapCameraAndHeatmapController
              lat={activeLocation.lat}
              lng={activeLocation.lng}
              heatmapEnabled={heatmapEnabled}
              heatmapLayer={heatmapLayer}
              opacity={heatmapOpacity}
            />

            {/* Saved station markers */}
            {savedLocations
              .filter((loc) => loc.id !== activeLocation.id)
              .map((loc) => (
                <AdvancedMarker
                  key={loc.id}
                  position={{ lat: loc.lat, lng: loc.lng }}
                  title={`${loc.name} — Click to monitor`}
                  onClick={() => onSelectSavedLocation(loc)}
                >
                  <div className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white/95 px-2 py-1 text-xs font-medium text-slate-800 shadow-sm hover:border-blue-600">
                    <span>{loc.name}</span>
                  </div>
                </AdvancedMarker>
              ))}

            {/* Active inspected marker */}
            <AdvancedMarker
              position={{ lat: activeLocation.lat, lng: activeLocation.lng }}
              title={`${activeLocation.name}: US AQI ${activeUsAqi}`}
              zIndex={20}
            >
              <div className="flex flex-col items-center">
                <div
                  className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold text-white shadow-md"
                  style={{ backgroundColor: classification.accentHex }}
                >
                  <span className="font-mono tabular-nums">{activeUsAqi}</span>
                  <span className="max-w-[140px] truncate">{activeLocation.name}</span>
                </div>
                <div
                  className="h-2.5 w-2.5 -mt-1 rotate-45"
                  style={{ backgroundColor: classification.accentHex }}
                />
              </div>
            </AdvancedMarker>
          </GoogleMap>
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-slate-500">
            Map key not configured. Select any monitored city above to view atmospheric telemetry.
          </div>
        )}
      </div>

      {/* Footer legend & heatmap opacity */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium text-slate-700">AQI Scale:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-xs bg-emerald-600" aria-hidden="true" />
            <span>0–50 Good</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-xs bg-amber-500" aria-hidden="true" />
            <span>51–100 Moderate</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-xs bg-orange-600" aria-hidden="true" />
            <span>101–150 Sensitive</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-xs bg-red-600" aria-hidden="true" />
            <span>151–200 Unhealthy</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-xs bg-purple-700" aria-hidden="true" />
            <span>201+ Severe</span>
          </span>
        </div>

        {heatmapEnabled && (
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span>Opacity</span>
            <input
              type="range"
              min={25}
              max={90}
              value={Math.round(heatmapOpacity * 100)}
              onChange={(e) => setHeatmapOpacity(Number(e.target.value) / 100)}
              className="w-20 accent-blue-600"
            />
            <span className="w-8 text-right font-mono tabular-nums">
              {Math.round(heatmapOpacity * 100)}%
            </span>
          </label>
        )}
      </div>
    </section>
  );
}
