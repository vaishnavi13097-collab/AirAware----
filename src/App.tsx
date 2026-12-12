import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { LocateFixed } from 'lucide-react';
import { PRESET_LOCATIONS } from './data/presetLocations';
import { fetchAirQualitySnapshot } from './services/airQualityService';
import type {
  AirAwareSnapshot,
  HealthProfileKey,
  MonitoredLocation,
  NavigationView,
} from './types/airQuality';
import { MonitorView } from './components/MonitorView';
import { ForecastView } from './components/ForecastView';
import { HealthView } from './components/HealthView';
import { PollutantsView } from './components/PollutantsView';

const STORAGE_WATCHLIST_KEY = 'airaware_watchlist_v1';
const STORAGE_PROFILE_KEY = 'airaware_health_profile_v1';

const NAV_ITEMS: Array<{ id: NavigationView; label: string }> = [
  { id: 'monitor', label: 'Monitor' },
  { id: 'forecast', label: 'Forecast' },
  { id: 'health', label: 'Health' },
  { id: 'pollutants', label: 'Pollutants' },
];

function loadSavedWatchlist(): MonitoredLocation[] {
  try {
    const raw = localStorage.getItem(STORAGE_WATCHLIST_KEY);
    if (!raw) return PRESET_LOCATIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return PRESET_LOCATIONS;
}

function loadSavedProfile(): HealthProfileKey {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY) as HealthProfileKey | null;
    if (raw) return raw;
  } catch {
    // ignore storage errors
  }
  return 'generalPopulation';
}

export default function App() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const [activeView, setActiveView] = useState<NavigationView>('monitor');
  const [savedLocations, setSavedLocations] =
    useState<MonitoredLocation[]>(loadSavedWatchlist);
  const [activeLocation, setActiveLocation] = useState<MonitoredLocation>(
    () => loadSavedWatchlist()[0] ?? PRESET_LOCATIONS[0]
  );
  const [selectedProfile, setSelectedProfile] =
    useState<HealthProfileKey>(loadSavedProfile);

  const [snapshot, setSnapshot] = useState<AirAwareSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  // Listen for Tier-1 / Tier-2 Google Maps Platform quota events
  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Persist watchlist & health sensitivity profile
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WATCHLIST_KEY, JSON.stringify(savedLocations));
    } catch {
      // ignore storage errors
    }
  }, [savedLocations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, selectedProfile);
    } catch {
      // ignore storage errors
    }
  }, [selectedProfile]);

  // Fetch air quality, 96h forecast, 24h history, and weather on coordinate change
  const activeLat = activeLocation.lat;
  const activeLng = activeLocation.lng;

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    setIsLoading(true);
    fetchAirQualitySnapshot(activeLat, activeLng, {
      forceRefresh: refreshTick > 0,
      signal: controller.signal,
    })
      .then((data) => {
        if (cancelled) return;
        setSnapshot(data);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('AirAware fetch error:', err);
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeLat, activeLng, refreshTick]);

  const handleSelectLocation = useCallback((loc: MonitoredLocation) => {
    setGeoStatus(null);
    setActiveLocation(loc);
  }, []);

  const handleSelectCoordinates = useCallback((lat: number, lng: number) => {
    setGeoStatus(null);
    setActiveLocation({
      id: `point-${lat.toFixed(4)}-${lng.toFixed(4)}`,
      name: `Sampled Point`,
      region: `${lat.toFixed(3)}°, ${lng.toFixed(3)}°`,
      lat,
      lng,
      isCustom: true,
    });
  }, []);

  const handleToggleSaveLocation = useCallback((loc: MonitoredLocation) => {
    setSavedLocations((prev) => {
      const exists = prev.some((item) => item.id === loc.id);
      if (exists) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item.id !== loc.id);
      }
      return [loc, ...prev].slice(0, 8);
    });
  }, []);

  const handleLocateMe = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is not supported in this browser.');
      return;
    }
    setGeoStatus('Detecting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus(null);
        setActiveLocation({
          id: 'my-location',
          name: 'My Location',
          region: `${pos.coords.latitude.toFixed(3)}°, ${pos.coords.longitude.toFixed(3)}°`,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          isCustom: true,
        });
        setActiveView('monitor');
      },
      () => {
        setGeoStatus('Location permission unavailable. Use the search bar or click the map.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }, []);

  const isSaved = savedLocations.some((item) => item.id === activeLocation.id);

  const content = (
    <div className="min-h-screen flex flex-col bg-[#F6F8FA] text-slate-900">
      {/* Required Google Maps Platform Demo Key Quota Banner */}
      {quotaExceeded && (
        <div
          role="status"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Bar Contract: 3 clean single-row zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('monitor')}
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            AirAware
          </button>

          {/* Zone 2: 4 single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded ${
                    active
                      ? 'text-blue-700 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-blue-700"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleLocateMe}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Locate Me</span>
            </button>
          </div>
        </div>

        {/* Mobile secondary navigation bar (keeps total sticky height compact <= 12% of 844px) */}
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center justify-around border-t border-slate-100 px-2 py-1.5"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 rounded-md transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Stage */}
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {geoStatus && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700"
          >
            {geoStatus}
          </div>
        )}

        {activeView === 'monitor' && (
          <MonitorView
            activeLocation={activeLocation}
            savedLocations={savedLocations}
            isSaved={isSaved}
            snapshot={snapshot}
            isLoading={isLoading}
            onSelectLocation={handleSelectLocation}
            onSelectCoordinates={handleSelectCoordinates}
            onToggleSaveLocation={handleToggleSaveLocation}
            onRefresh={() => setRefreshTick((n) => n + 1)}
            onNavigate={setActiveView}
          />
        )}

        {activeView === 'forecast' && (
          <ForecastView
            activeLocation={activeLocation}
            snapshot={snapshot}
            isLoading={isLoading}
          />
        )}

        {activeView === 'health' && (
          <HealthView
            activeLocation={activeLocation}
            snapshot={snapshot}
            selectedProfile={selectedProfile}
            onSelectProfile={setSelectedProfile}
          />
        )}

        {activeView === 'pollutants' && (
          <PollutantsView
            activeLocation={activeLocation}
            snapshot={snapshot}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            AirAware · Real-time air quality monitoring, 96-hour forecasting, and exposure awareness.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Powered by Google Maps Platform Air Quality, Weather, and Places data.
            </span>
            <a
              href="/api/download-zip"
              download="airaware.zip"
              className="font-medium text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0"
            >
              Download Source ZIP (25 files)
            </a>
          </div>
        </div>
      </footer>
    </div>
  );

  return apiKey ? (
    <APIProvider apiKey={apiKey} language="en" region="US">
      {content}
    </APIProvider>
  ) : (
    content
  );
}
