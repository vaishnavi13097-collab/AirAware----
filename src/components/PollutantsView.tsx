import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { AirAwareSnapshot, MonitoredLocation } from '../types/airQuality';
import { POLLUTANT_EDUCATION } from '../data/presetLocations';
import {
  formatConcentrationUnit,
  simulateAtmosphericDispersion,
  type DispersionSimulationInput,
} from '../utils/airQualityAnalytics';

interface PollutantsViewProps {
  activeLocation: MonitoredLocation;
  snapshot: AirAwareSnapshot | null;
}

const SCENARIO_PRESETS: Array<{
  id: string;
  label: string;
  params: DispersionSimulationInput;
}> = [
  {
    id: 'inversion',
    label: 'Winter Morning Inversion',
    params: {
      windSpeedKmh: 4,
      temperatureC: 5,
      humidityPercent: 78,
      uvIndex: 2,
      trafficEmissionIndex: 78,
      inversionStrength: 82,
    },
  },
  {
    id: 'ozone-smog',
    label: 'Hot Afternoon Ozone',
    params: {
      windSpeedKmh: 9,
      temperatureC: 35,
      humidityPercent: 38,
      uvIndex: 10,
      trafficEmissionIndex: 72,
      inversionStrength: 40,
    },
  },
  {
    id: 'coastal-front',
    label: 'Breezy Coastal Front',
    params: {
      windSpeedKmh: 28,
      temperatureC: 19,
      humidityPercent: 55,
      uvIndex: 4,
      trafficEmissionIndex: 35,
      inversionStrength: 10,
    },
  },
];

export function PollutantsView({ activeLocation, snapshot }: PollutantsViewProps) {
  const weather = snapshot?.weather ?? null;

  const buildLocalPreset = (): DispersionSimulationInput => ({
    windSpeedKmh: Math.round(weather?.wind?.speed?.value ?? 12),
    temperatureC: Math.round(weather?.temperature?.degrees ?? 20),
    humidityPercent: Math.round(weather?.relativeHumidity ?? 54),
    uvIndex: Math.round(weather?.uvIndex ?? 4),
    trafficEmissionIndex: 55,
    inversionStrength: 35,
  });

  const [simInput, setSimInput] = useState<DispersionSimulationInput>(buildLocalPreset);
  const [activePresetId, setActivePresetId] = useState<string | null>('local');
  const simResult = simulateAtmosphericDispersion(simInput);

  const updateSlider = (patch: Partial<DispersionSimulationInput>) => {
    setActivePresetId(null);
    setSimInput((prev) => ({ ...prev, ...patch }));
  };

  const liveByCode: Record<string, { value: number; unit: string }> = {};
  for (const p of snapshot?.current?.pollutants ?? []) {
    liveByCode[p.code.toLowerCase()] = {
      value: p.concentration.value,
      unit: formatConcentrationUnit(p.concentration.units),
    };
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Pollutants &amp; Atmospheric Factors
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Explore how meteorology, emissions, and photochemistry combine to shape air quality in{' '}
          {activeLocation.name} and worldwide.
        </p>
      </div>

      {/* Interactive Atmospheric Dispersion Simulator */}
      <section
        aria-label="Interactive atmospheric dispersion simulator"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Atmospheric Dispersion Simulator
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Adjust weather and emission factors to see why pollution spikes even when traffic stays constant
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SCENARIO_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSimInput(preset.params);
                    setActivePresetId(preset.id);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isSelected
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setSimInput(buildLocalPreset());
                setActivePresetId('local');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                activePresetId === 'local'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Sync Local Weather</span>
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Controls Column */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-wind" className="font-medium text-slate-700">
                  Wind Speed
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {simInput.windSpeedKmh} km/h
                </span>
              </div>
              <input
                id="sim-wind"
                type="range"
                min={2}
                max={45}
                value={simInput.windSpeedKmh}
                onChange={(e) => updateSlider({ windSpeedKmh: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-emissions" className="font-medium text-slate-700">
                  Urban Traffic &amp; Emissions
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {simInput.trafficEmissionIndex}%
                </span>
              </div>
              <input
                id="sim-emissions"
                type="range"
                min={10}
                max={100}
                value={simInput.trafficEmissionIndex}
                onChange={(e) =>
                  updateSlider({ trafficEmissionIndex: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-inversion" className="font-medium text-slate-700">
                  Thermal Inversion Lid
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {simInput.inversionStrength}%
                </span>
              </div>
              <input
                id="sim-inversion"
                type="range"
                min={0}
                max={100}
                value={simInput.inversionStrength}
                onChange={(e) =>
                  updateSlider({ inversionStrength: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-temp" className="font-medium text-slate-700">
                  Air Temperature
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {simInput.temperatureC}°C
                </span>
              </div>
              <input
                id="sim-temp"
                type="range"
                min={-5}
                max={44}
                value={simInput.temperatureC}
                onChange={(e) =>
                  updateSlider({ temperatureC: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-uv" className="font-medium text-slate-700">
                  Solar UV Index
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  UV {simInput.uvIndex}
                </span>
              </div>
              <input
                id="sim-uv"
                type="range"
                min={0}
                max={12}
                value={simInput.uvIndex}
                onChange={(e) => updateSlider({ uvIndex: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-humidity" className="font-medium text-slate-700">
                  Relative Humidity
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {simInput.humidityPercent}%
                </span>
              </div>
              <input
                id="sim-humidity"
                type="range"
                min={15}
                max={95}
                value={simInput.humidityPercent}
                onChange={(e) =>
                  updateSlider({ humidityPercent: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>
          </div>

          {/* Simulation Output Column */}
          <div className="flex flex-col justify-between border-t border-slate-100 pt-5 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">
                  Simulated US AQI
                </span>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  Dispersion {simResult.dispersionScore}/100
                </span>
              </div>

              <div className="mt-1 flex items-baseline gap-2.5">
                <span
                  data-testid="sim-projected-aqi"
                  className="font-mono text-4xl font-semibold text-slate-900 tabular-nums"
                >
                  {simResult.projectedUsAqi}
                </span>
                <span className={`text-sm font-semibold ${simResult.classification.textColorClass}`}>
                  {simResult.classification.shortLabel}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-100 py-3">
                <div>
                  <div className="text-[11px] text-slate-500">PM2.5</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {simResult.projectedPm25} µg/m³
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Ozone (O₃)</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {simResult.projectedO3Ppb} ppb
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">NO₂</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {simResult.projectedNo2Ppb} ppb
                  </div>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                <span className="font-semibold text-slate-800">
                  Dominant: {simResult.dominantPollutant}.{' '}
                </span>
                {simResult.driverExplanation}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Scientific Pollutant Encyclopedia */}
      <section aria-label="Air pollutant reference encyclopedia" className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Understanding Major Air Pollutants
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Object.entries(POLLUTANT_EDUCATION).map(([code, item]) => {
            const live = liveByCode[code];
            return (
              <article
                key={code}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="font-mono text-base font-semibold text-slate-900">
                        {item.symbol}{' '}
                        <span className="font-sans text-sm font-semibold text-slate-700">
                          — {item.name}
                        </span>
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.diameterOrFormula}
                      </p>
                    </div>
                    {live && (
                      <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums whitespace-nowrap shrink-0">
                        {live.value.toFixed(1)} {live.unit}
                      </span>
                    )}
                  </div>

                  <dl className="mt-3.5 space-y-2.5 text-xs leading-relaxed">
                    <div>
                      <dt className="font-semibold text-slate-800">Primary Sources</dt>
                      <dd className="mt-0.5 text-slate-600">{item.primarySources}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-800">Health Effects</dt>
                      <dd className="mt-0.5 text-slate-600">{item.healthImpact}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-800">How to Reduce Exposure</dt>
                      <dd className="mt-0.5 text-slate-600">{item.mitigation}</dd>
                    </div>
                  </dl>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
