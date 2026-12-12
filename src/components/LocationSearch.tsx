import { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import { PRESET_LOCATIONS } from '../data/presetLocations';
import type { MonitoredLocation } from '../types/airQuality';

interface LocationSearchProps {
  onSelectLocation: (loc: MonitoredLocation) => void;
}

export function LocationSearch({ onSelectLocation }: LocationSearchProps) {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [resolvingPlace, setResolvingPlace] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(query);

  const matchingPresets = query.trim().length > 0
    ? PRESET_LOCATIONS.filter(
        (loc) =>
          loc.name.toLowerCase().includes(query.trim().toLowerCase()) ||
          loc.region.toLowerCase().includes(query.trim().toLowerCase())
      )
    : [];

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelectPrediction = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const prediction = suggestion.placePrediction;
      setResolvingPlace(true);
      try {
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });

        const loc = place.location;
        if (loc) {
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          const primaryName =
            place.displayName ||
            prediction.mainText?.text ||
            prediction.text.text;
          const secondaryRegion =
            prediction.secondaryText?.text ||
            place.formattedAddress ||
            `${lat.toFixed(2)}, ${lng.toFixed(2)}`;

          onSelectLocation({
            id: prediction.placeId || `place-${lat.toFixed(4)}-${lng.toFixed(4)}`,
            name: primaryName,
            region: secondaryRegion,
            lat,
            lng,
            isCustom: true,
          });
        }
        setQuery('');
        setIsOpen(false);
        resetSession();
      } catch (err) {
        const msg = String(err ?? '').toLowerCase();
        if (msg.includes('429') || msg.includes('quota') || msg.includes('resource_exhausted')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Place detail fetch halted:', err);
      } finally {
        setResolvingPlace(false);
      }
    },
    [placesLib, onSelectLocation, resetSession]
  );

  const handleSelectPreset = useCallback(
    (loc: MonitoredLocation) => {
      onSelectLocation(loc);
      setQuery('');
      setIsOpen(false);
      resetSession();
    },
    [onSelectLocation, resetSession]
  );

  const showDropdown =
    isOpen &&
    query.trim().length > 0 &&
    (suggestions.length > 0 || matchingPresets.length > 0 || isLoading || Boolean(error));

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <label htmlFor="airaware-location-search" className="sr-only">
        Search any city, neighborhood, or address
      </label>
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
        <input
          id="airaware-location-search"
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search city, neighborhood, or address..."
          autoComplete="off"
          className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              resetSession();
            }}
            aria-label="Clear location search"
            className="absolute right-2.5 flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          role="listbox"
          aria-label="Location search suggestions"
          className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"
        >
          {(isLoading || resolvingPlace) && (
            <div className="px-4 py-3 text-xs text-slate-500">
              {resolvingPlace ? 'Loading air quality coordinates...' : 'Searching global locations...'}
            </div>
          )}

          {error && matchingPresets.length === 0 && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-slate-600">
              <span>Live place search unavailable.</span>
              <button
                type="button"
                onClick={retry}
                className="font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {suggestions.length > 0 && (
            <ul className="divide-y divide-slate-100">
              {suggestions.slice(0, 5).map((suggestion) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                return (
                  <li key={pred.placeId || pred.text.text}>
                    <button
                      type="button"
                      onClick={() => void handleSelectPrediction(suggestion)}
                      className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none transition-colors"
                    >
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-900">
                          {pred.mainText?.text || pred.text.text}
                        </span>
                        {pred.secondaryText?.text && (
                          <span className="block truncate text-xs text-slate-500">
                            {pred.secondaryText.text}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {suggestions.length === 0 && matchingPresets.length > 0 && (
            <ul className="divide-y divide-slate-100">
              {matchingPresets.map((loc) => (
                <li key={loc.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectPreset(loc)}
                    className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none transition-colors"
                  >
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">
                        {loc.name}
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {loc.region}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
