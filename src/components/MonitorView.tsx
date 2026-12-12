import {
  Bookmark,
  BookmarkCheck,
  RefreshCw,
  ArrowRight,
  Wind,
  Thermometer,
  Droplets,
  Gauge,
} from 'lucide-react';
import type {
  AirAwareSnapshot,
  MonitoredLocation,
  NavigationView,
} from '../types/airQuality';
import {
  analyzeContributingFactors,
  classifyUsAqi,
  evaluateWhoGuideline,
  extractAqiPair,
  formatConcentrationUnit,
  formatPollutantCode,
} from '../utils/airQualityAnalytics';
import { AirQualityMap } from './AirQualityMap';
import { LocationSearch } from './LocationSearch';

interface MonitorViewProps {
  activeLocation: MonitoredLocation;
  savedLocations: MonitoredLocation[];
  isSaved: boolean;
  snapshot: AirAwareSnapshot | null;
  isLoading: boolean;
  onSelectLocation: (loc: MonitoredLocation) => void;
  onSelectCoordinates: (lat: number, lng: number) => void;
  onToggleSaveLocation: (loc: MonitoredLocation) => void;
  onRefresh: () => void;
  onNavigate: (view: NavigationView) => void;
}

export function MonitorView({
  activeLocation,
  savedLocations,
  isSaved,
  snapshot,
  isLoading,
  onSelectLocation,
  onSelectCoordinates,
  onToggleSaveLocation,
  onRefresh,
  onNavigate,
}: MonitorViewProps) {
  const pair = extractAqiPair(snapshot?.current?.indexes);
  const classification = classifyUsAqi(pair.usAqi);
  const pollutants = snapshot?.current?.pollutants ?? [];
  const weather = snapshot?.weather ?? null;
  const factors = analyzeContributingFactors(
    weather,
    pollutants,
    pair.dominantPollutant
  );

  // Position marker on 0..300 visual AQI scale
  const aqiPercent = Math.min(100, Math.max(2, (pair.usAqi / 300) * 100));

  const updatedLabel = snapshot?.current?.dateTime
    ? new Date(snapshot.current.dateTime).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  return (
    <div className="space-y-8">
      {/* Top Location Command Strip */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <LocationSearch onSelectLocation={onSelectLocation} />

        <div className="flex flex-wrap items-center gap-1.5">
          {savedLocations.map((loc) => {
            const active = loc.id === activeLocation.id;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => onSelectLocation(loc)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {loc.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Focal Anchor: Live Atmospheric Hero Strip */}
      <section
        aria-label="Current air quality summary"
        className="rounded-xl border border-slate-200 bg-white p-6 lg:p-7"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          {/* Left: Location identity + primary AQI index */}
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {activeLocation.name}
                </h1>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{activeLocation.region}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeLocation.lat.toFixed(3)}°, {activeLocation.lng.toFixed(3)}°
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Observed {updatedLabel}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleSaveLocation(activeLocation)}
                  aria-label={
                    isSaved
                      ? `Remove ${activeLocation.name} from watchlist`
                      : `Save ${activeLocation.name} to watchlist`
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  )}
                  <span>{isSaved ? 'Saved' : 'Save Location'}</span>
                </button>
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isLoading}
                  aria-label="Refresh air quality readings"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-slate-500 ${isLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {isLoading && !snapshot ? (
              <div className="grid grid-cols-2 gap-6 py-4 sm:grid-cols-4">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="h-3 w-20 animate-pulse rounded bg-slate-100" />
                    <div className="h-9 w-24 animate-pulse rounded bg-slate-200" />
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-6 border-t border-slate-100 pt-5 sm:grid-cols-4">
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      US EPA AQI
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span
                        data-testid="primary-us-aqi"
                        className="font-mono text-4xl font-semibold tracking-tight text-slate-900 tabular-nums"
                      >
                        {pair.usAqi}
                      </span>
                      <span className="font-mono text-xs text-slate-400">/ 500</span>
                    </div>
                    <div
                      className={`mt-1 text-xs font-semibold ${classification.textColorClass}`}
                    >
                      {classification.label}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      Universal AQI
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                        {pair.uaqi}
                      </span>
                      <span className="font-mono text-xs text-slate-400">/ 100</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Higher score = cleaner air
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      Dominant Pollutant
                    </div>
                    <div className="mt-1 font-mono text-3xl font-semibold tracking-tight text-slate-900">
                      {formatPollutantCode(pair.dominantPollutant)}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Primary AQI driver
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      Local Meteorology
                    </div>
                    <div className="mt-1 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                      {weather?.temperature?.degrees !== undefined
                        ? `${weather.temperature.degrees.toFixed(0)}°C`
                        : '—'}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {weather?.wind?.speed?.value !== undefined
                        ? `Wind ${weather.wind.speed.value.toFixed(0)} km/h · RH ${weather.relativeHumidity ?? '—'}%`
                        : 'Weather telemetry standby'}
                    </div>
                  </div>
                </div>

                {/* Calibrated AQI Spectrum Bar */}
                <div className="space-y-2 pt-2">
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(90deg, #16A34A 0%, #84CC16 17%, #EAB308 33%, #EA580C 50%, #DC2626 67%, #7E22CE 100%)',
                      }}
                    />
                    <div
                      className="absolute top-1/2 h-3.5 w-1.5 -translate-y-1/2 -translate-x-1/2 rounded-full bg-slate-900 ring-2 ring-white transition-all duration-200"
                      style={{ left: `${aqiPercent}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <p className="max-w-2xl">{classification.summary}</p>
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => onNavigate('forecast')}
                        className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                      >
                        <span>View 96-Hour Forecast</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('health')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
                      >
                        <span>Health Guidance</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {snapshot?.notice && (
              <p className="text-xs text-amber-800">{snapshot.notice}</p>
            )}
          </div>
        </div>
      </section>

      {/* Main 2-Column Split: Interactive Map (7 cols) + Contributing Factors (5 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-7">
          <AirQualityMap
            activeLocation={activeLocation}
            savedLocations={savedLocations}
            activeUsAqi={pair.usAqi}
            onSelectCoordinates={onSelectCoordinates}
            onSelectSavedLocation={onSelectLocation}
          />
        </div>

        <aside
          aria-label="Contributing atmospheric factors"
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
        >
          <div>
            <div className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Why Air Quality Is At This Level
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Real-time dispersion and source drivers
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('pollutants')}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Open Simulator
              </button>
            </div>

            {/* Compact Weather Strip */}
            {weather && (
              <div className="grid grid-cols-4 gap-3 border-b border-slate-100 py-4">
                <div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Wind className="h-3 w-3" aria-hidden="true" />
                    <span>Wind</span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {weather.wind?.speed?.value !== undefined
                      ? `${weather.wind.speed.value.toFixed(0)} km/h`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Thermometer className="h-3 w-3" aria-hidden="true" />
                    <span>Temp</span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {weather.temperature?.degrees !== undefined
                      ? `${weather.temperature.degrees.toFixed(1)}°C`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Droplets className="h-3 w-3" aria-hidden="true" />
                    <span>Humidity</span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {weather.relativeHumidity !== undefined
                      ? `${weather.relativeHumidity}%`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Gauge className="h-3 w-3" aria-hidden="true" />
                    <span>Pressure</span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {weather.airPressure?.meanSeaLevelMillibars !== undefined
                      ? `${weather.airPressure.meanSeaLevelMillibars.toFixed(0)} hPa`
                      : '—'}
                  </div>
                </div>
              </div>
            )}

            {/* Factor list */}
            <ul className="divide-y divide-slate-100">
              {factors.slice(0, 4).map((factor) => {
                const impactColor =
                  factor.impact === 'amplifying'
                    ? 'text-amber-700'
                    : factor.impact === 'dispersing'
                      ? 'text-emerald-700'
                      : 'text-slate-600';
                return (
                  <li key={factor.id} className="py-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {factor.title}
                      </span>
                      <span className="font-mono text-xs font-medium text-slate-700 tabular-nums">
                        {factor.metricDisplay}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs">
                      <span className={`font-semibold ${impactColor}`}>
                        {factor.impactLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {factor.explanation}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>

      {/* Live Pollutant Telemetry Table */}
      <section
        aria-label="Live pollutant concentrations"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Measured Air Pollutants
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Live concentrations benchmarked against World Health Organization (WHO 2021) 24-hour guidelines
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {pollutants.length} tracked species
          </span>
        </div>

        {pollutants.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Detailed pollutant species data is loading or unavailable for this exact coordinate.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">Pollutant</th>
                  <th className="px-4 py-3 text-right">Concentration</th>
                  <th className="px-4 py-3">WHO Guideline Ratio</th>
                  <th className="px-6 py-3">Primary Sources &amp; Health Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pollutants.map((pollutant) => {
                  const who = evaluateWhoGuideline(pollutant);
                  const barPct = who
                    ? Math.min(100, Math.round(who.ratioToGuideline * 50))
                    : 0;
                  const isDominant =
                    pollutant.code.toLowerCase() ===
                    pair.dominantPollutant.toLowerCase();

                  return (
                    <tr
                      key={pollutant.code}
                      className="hover:bg-slate-50/60 transition-colors"
                    >
                      <td className="px-6 py-4 align-top">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-sm font-semibold text-slate-900">
                            {formatPollutantCode(pollutant.code)}
                          </span>
                          {isDominant && (
                            <span className="text-[11px] font-semibold text-blue-700">
                              Dominant
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {pollutant.fullName}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-right align-top">
                        <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                          {pollutant.concentration.value.toFixed(1)}
                        </span>
                        <span className="ml-1 font-mono text-xs text-slate-400">
                          {formatConcentrationUnit(pollutant.concentration.units)}
                        </span>
                      </td>

                      <td className="px-4 py-4 align-top">
                        {who ? (
                          <div className="w-40 space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span
                                className={`font-mono font-semibold tabular-nums ${
                                  who.exceedsGuideline
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {who.ratioToGuideline.toFixed(2)}× WHO
                              </span>
                              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                Limit {who.guidelineValue} {who.unitLabel}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full transition-all duration-200 ${
                                  who.ratioToGuideline > 2
                                    ? 'bg-red-600'
                                    : who.exceedsGuideline
                                      ? 'bg-amber-500'
                                      : 'bg-emerald-600'
                                }`}
                                style={{ width: `${Math.max(4, barPct)}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-6 py-4 align-top text-xs leading-relaxed text-slate-600">
                        <p>{pollutant.additionalInfo?.sources || 'Regional ambient emissions.'}</p>
                        {pollutant.additionalInfo?.effects && (
                          <p className="mt-1 text-slate-500">
                            {pollutant.additionalInfo.effects}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
