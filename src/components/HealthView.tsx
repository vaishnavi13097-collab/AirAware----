import { useState } from 'react';
import { ShieldCheck, Activity, Home } from 'lucide-react';
import type {
  AirAwareSnapshot,
  HealthProfileKey,
  MonitoredLocation,
} from '../types/airQuality';
import {
  calculatePersonalExposure,
  classifyUsAqi,
  extractAqiPair,
  formatPollutantCode,
} from '../utils/airQualityAnalytics';

interface HealthViewProps {
  activeLocation: MonitoredLocation;
  snapshot: AirAwareSnapshot | null;
  selectedProfile: HealthProfileKey;
  onSelectProfile: (profile: HealthProfileKey) => void;
}

const PROFILE_META: Array<{
  key: HealthProfileKey;
  label: string;
  description: string;
}> = [
  {
    key: 'generalPopulation',
    label: 'General Adult',
    description: 'Healthy adults without chronic respiratory or cardiac conditions.',
  },
  {
    key: 'children',
    label: 'Children',
    description: 'Developing lungs breathe more air per kilogram of body weight.',
  },
  {
    key: 'elderly',
    label: 'Older Adults',
    description: 'Higher sensitivity to fine particulates and ground-level ozone.',
  },
  {
    key: 'athletes',
    label: 'Outdoor Athletes',
    description: 'Elevated minute ventilation increases inhaled pollutant dose.',
  },
  {
    key: 'lungDiseasePopulation',
    label: 'Asthma / Lung',
    description: 'Heightened airway reactivity to PM2.5, NO₂, SO₂, and ozone.',
  },
  {
    key: 'heartDiseasePopulation',
    label: 'Heart Conditions',
    description: 'Fine particulates can elevate vascular inflammation and blood pressure.',
  },
  {
    key: 'pregnantWomen',
    label: 'Pregnancy',
    description: 'Minimizing fine particulate exposure supports maternal and fetal health.',
  },
];

function getProtectiveActions(usAqi: number, isSensitiveProfile: boolean) {
  const effectiveAqi = isSensitiveProfile ? usAqi + 25 : usAqi;
  if (effectiveAqi <= 50) {
    return {
      outdoorExercise: 'Unrestricted — ideal conditions for running, cycling, and outdoor recreation.',
      respirator: 'Not required for ambient air quality.',
      indoorAir: 'Open windows to refresh indoor air and reduce indoor CO₂ buildup.',
    };
  }
  if (effectiveAqi <= 100) {
    return {
      outdoorExercise: 'Generally safe; choose parks or side streets away from rush-hour traffic corridors.',
      respirator: 'Optional for prolonged commutes near heavy diesel traffic.',
      indoorAir: 'Ventilate during cleaner morning hours; keep HEPA filtration on low speed.',
    };
  }
  if (effectiveAqi <= 150) {
    return {
      outdoorExercise: 'Shorten high-intensity sessions and lower exertion pace outdoors.',
      respirator: 'Recommended N95 or FFP2 mask during extended outdoor exposure.',
      indoorAir: 'Keep windows closed during peak hours and run a HEPA purifier in living spaces.',
    };
  }
  return {
    outdoorExercise: 'Move workouts indoors with filtered air; avoid sustained outdoor cardio.',
    respirator: 'Wear a well-fitted N95 / FFP2 / KN95 respirator whenever outdoors.',
    indoorAir: 'Seal windows and doors, run HEPA air purifiers continuously, and avoid indoor combustion (candles, gas stoves without exhaust).',
  };
}

export function HealthView({
  activeLocation,
  snapshot,
  selectedProfile,
  onSelectProfile,
}: HealthViewProps) {
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [exertion, setExertion] = useState<'rest' | 'walk' | 'vigorous'>('walk');

  const pair = extractAqiPair(snapshot?.current?.indexes);
  const classification = classifyUsAqi(pair.usAqi);
  const recommendations = snapshot?.current?.healthRecommendations;

  const pm25Reading =
    snapshot?.current?.pollutants?.find((p) => p.code.toLowerCase() === 'pm25')
      ?.concentration.value ?? Math.max(4, Number((pair.usAqi * 0.35).toFixed(1)));

  const exposure = calculatePersonalExposure(pm25Reading, durationMinutes, exertion);
  const isSensitive = selectedProfile !== 'generalPopulation';
  const actions = getProtectiveActions(pair.usAqi, isSensitive);
  const activeProfileInfo =
    PROFILE_META.find((p) => p.key === selectedProfile) ?? PROFILE_META[0];

  const officialAdvice =
    recommendations?.[selectedProfile] ||
    recommendations?.generalPopulation ||
    classification.summary;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Health Risks &amp; Personal Protection — {activeLocation.name}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Tailored guidance based on current US AQI{' '}
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {pair.usAqi}
          </span>{' '}
          ({classification.label}) and dominant pollutant{' '}
          <span className="font-mono font-semibold text-slate-900">
            {formatPollutantCode(pair.dominantPollutant)}
          </span>
          .
        </p>
      </div>

      {/* Sensitivity Profile Selector */}
      <section
        aria-label="Health sensitivity profile selector"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg font-semibold text-slate-900">
            1. Select Your Health Profile
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Saved locally so advisories reflect your respiratory and activity sensitivity
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Health sensitivity profiles"
          className="mt-4 flex flex-wrap gap-2"
        >
          {PROFILE_META.map((profile) => {
            const active = profile.key === selectedProfile;
            return (
              <button
                key={profile.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectProfile(profile.key)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {profile.label}
              </button>
            );
          })}
        </div>

        {/* Active Profile Recommendation */}
        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              Advisory for {activeProfileInfo.label}
            </h3>
            <span className={`text-xs font-semibold ${classification.textColorClass}`}>
              {classification.label}
            </span>
          </div>
          <p
            data-testid="health-profile-advice"
            className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-700"
          >
            {officialAdvice}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {activeProfileInfo.description}
          </p>

          {/* 3-Column Actionable Checklist */}
          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-100 pt-5 md:grid-cols-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Activity className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <span>Outdoor Activity</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {actions.outdoorExercise}
              </p>
            </div>

            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <span>Respiratory Protection</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {actions.respirator}
              </p>
            </div>

            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Home className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <span>Indoor Air &amp; Ventilation</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {actions.indoorAir}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Personal Outdoor PM2.5 Exposure Estimator */}
      <section
        aria-label="Personal outdoor particulate exposure calculator"
        className="grid grid-cols-1 gap-6 rounded-xl border border-slate-200 bg-white p-6 lg:grid-cols-12"
      >
        <div className="space-y-5 lg:col-span-7">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              2. Personal Outdoor Exposure Dose Estimator
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Physical exertion increases breathing volume up to 6× — estimate your cumulative PM2.5 intake at current local levels ({pm25Reading.toFixed(1)} µg/m³).
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="exposure-duration" className="font-medium text-slate-700">
                Planned Outdoor Duration
              </label>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {durationMinutes} min
              </span>
            </div>
            <input
              id="exposure-duration"
              type="range"
              min={15}
              max={240}
              step={15}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400">
              <span>15m</span>
              <span>60m</span>
              <span>120m</span>
              <span>240m</span>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700">
              Activity Intensity
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'rest', label: 'Resting / Sitting (8 L/min)' },
                  { id: 'walk', label: 'Brisk Walk (22 L/min)' },
                  { id: 'vigorous', label: 'Running / Cycling (50 L/min)' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setExertion(mode.id)}
                  className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    exertion === mode.id
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between border-t border-slate-100 pt-5 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Estimated Inhaled PM2.5 Dose
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                data-testid="estimated-pm25-dose"
                className="font-mono text-4xl font-semibold text-slate-900 tabular-nums"
              >
                {exposure.estimatedPm25Micrograms.toFixed(1)}
              </span>
              <span className="font-mono text-xs text-slate-500">µg PM2.5</span>
            </div>
            <div
              className={`mt-1.5 text-xs font-semibold ${
                exposure.riskTier === 'Low'
                  ? 'text-emerald-700'
                  : exposure.riskTier === 'Moderate'
                    ? 'text-amber-700'
                    : exposure.riskTier === 'Elevated'
                      ? 'text-orange-700'
                      : 'text-red-700'
              }`}
            >
              {exposure.riskTier} Exposure Burden · Ventilation {exposure.ventilationRateLMin} L/min
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              {exposure.guidance}
            </p>
          </div>

          <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
            Informational estimate for environmental awareness — not a substitute for clinical medical advice.
          </p>
        </div>
      </section>
    </div>
  );
}
