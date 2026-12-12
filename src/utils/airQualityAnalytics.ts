import type {
  AqiColor,
  AqiIndex,
  HourlyAirQualityPoint,
  PollutantReading,
  WeatherConditions,
} from '../types/airQuality';

export type SeverityTone =
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'
  | 'very_unhealthy'
  | 'hazardous';

export interface AqiClassification {
  tone: SeverityTone;
  label: string;
  shortLabel: string;
  summary: string;
  textColorClass: string;
  barColorClass: string;
  accentHex: string;
}

export interface WhoGuidelineEvaluation {
  code: string;
  guidelineValue: number;
  unitLabel: string;
  averagingPeriod: string;
  ratioToGuideline: number;
  exceedsGuideline: boolean;
}

export interface ForecastWindowSummary {
  startTime: string;
  endTime: string;
  avgUsAqi: number;
  avgUaqi: number;
  dominantPollutant: string;
  hoursCount: number;
}

export interface DailyForecastSummary {
  dateKey: string;
  label: string;
  minUsAqi: number;
  maxUsAqi: number;
  avgUsAqi: number;
  avgUaqi: number;
  dominantPollutant: string;
  samples: number;
}

export interface ContributingFactor {
  id: string;
  title: string;
  metricDisplay: string;
  impact: 'amplifying' | 'neutral' | 'dispersing';
  impactLabel: string;
  explanation: string;
}

export interface ExposureEstimate {
  estimatedPm25Micrograms: number;
  ventilationRateLMin: number;
  riskTier: 'Low' | 'Moderate' | 'Elevated' | 'High';
  guidance: string;
}

export interface DispersionSimulationInput {
  windSpeedKmh: number;
  temperatureC: number;
  humidityPercent: number;
  uvIndex: number;
  trafficEmissionIndex: number; // 0 to 100
  inversionStrength: number; // 0 to 100
}

export interface DispersionSimulationResult {
  projectedUsAqi: number;
  projectedPm25: number;
  projectedO3Ppb: number;
  projectedNo2Ppb: number;
  dominantPollutant: 'PM2.5' | 'O3' | 'NO2';
  dispersionScore: number; // 0 (trapped) to 100 (rapidly cleared)
  classification: AqiClassification;
  driverExplanation: string;
}

export const WHO_2021_GUIDELINES: Record<
  string,
  { limit: number; unit: string; period: string; label: string }
> = {
  pm25: { limit: 15, unit: 'µg/m³', period: '24-hr WHO guideline', label: 'PM2.5' },
  pm10: { limit: 45, unit: 'µg/m³', period: '24-hr WHO guideline', label: 'PM10' },
  no2: { limit: 13.3, unit: 'ppb', period: '24-hr WHO guideline (~25 µg/m³)', label: 'NO₂' },
  o3: { limit: 51, unit: 'ppb', period: '8-hr WHO peak (~100 µg/m³)', label: 'O₃' },
  so2: { limit: 15.2, unit: 'ppb', period: '24-hr WHO guideline (~40 µg/m³)', label: 'SO₂' },
  co: { limit: 3500, unit: 'ppb', period: '24-hr WHO guideline (~4 mg/m³)', label: 'CO' },
};

/**
 * Normalizes Google Air Quality API color channels (either 0..1 float or 0..255 int)
 * and safely defaults omitted zero channels.
 */
export function normalizeAqiColorToRgb(color?: AqiColor): string {
  if (!color) return 'rgb(22, 163, 74)';
  const rRaw = color.red ?? 0;
  const gRaw = color.green ?? 0;
  const bRaw = color.blue ?? 0;
  const isNormalized = rRaw <= 1 && gRaw <= 1 && bRaw <= 1;
  const scale = isNormalized ? 255 : 1;
  const r = Math.max(0, Math.min(255, Math.round(rRaw * scale)));
  const g = Math.max(0, Math.min(255, Math.round(gRaw * scale)));
  const b = Math.max(0, Math.min(255, Math.round(bRaw * scale)));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Classifies US EPA AQI (0–500, lower is cleaner) into semantic health tiers.
 */
export function classifyUsAqi(aqi: number): AqiClassification {
  const safeAqi = Number.isFinite(aqi) ? Math.max(0, aqi) : 0;
  if (safeAqi <= 50) {
    return {
      tone: 'good',
      label: 'Good Air Quality',
      shortLabel: 'Good',
      summary: 'Air quality poses little or no risk for outdoor activity.',
      textColorClass: 'text-emerald-700',
      barColorClass: 'bg-emerald-600',
      accentHex: '#15803D',
    };
  }
  if (safeAqi <= 100) {
    return {
      tone: 'moderate',
      label: 'Moderate Air Quality',
      shortLabel: 'Moderate',
      summary: 'Acceptable air quality; unusually sensitive individuals may experience mild irritation.',
      textColorClass: 'text-amber-700',
      barColorClass: 'bg-amber-500',
      accentHex: '#B45309',
    };
  }
  if (safeAqi <= 150) {
    return {
      tone: 'sensitive',
      label: 'Unhealthy for Sensitive Groups',
      shortLabel: 'Sensitive Groups',
      summary: 'Children, older adults, and people with respiratory or heart conditions should reduce prolonged exertion.',
      textColorClass: 'text-orange-700',
      barColorClass: 'bg-orange-600',
      accentHex: '#C2410C',
    };
  }
  if (safeAqi <= 200) {
    return {
      tone: 'unhealthy',
      label: 'Unhealthy Air Quality',
      shortLabel: 'Unhealthy',
      summary: 'Everyone may begin to experience respiratory effects; limit sustained outdoor exertion.',
      textColorClass: 'text-red-700',
      barColorClass: 'bg-red-600',
      accentHex: '#B91C1C',
    };
  }
  if (safeAqi <= 300) {
    return {
      tone: 'very_unhealthy',
      label: 'Very Unhealthy',
      shortLabel: 'Very Unhealthy',
      summary: 'Health alert: increased risk of respiratory distress across the general population.',
      textColorClass: 'text-purple-700',
      barColorClass: 'bg-purple-700',
      accentHex: '#7E22CE',
    };
  }
  return {
    tone: 'hazardous',
    label: 'Hazardous Air Quality',
    shortLabel: 'Hazardous',
    summary: 'Emergency conditions: avoid outdoor exposure, close windows, and run indoor filtration.',
    textColorClass: 'text-rose-900',
    barColorClass: 'bg-rose-900',
    accentHex: '#881337',
  };
}

/**
 * Converts Universal AQI (0..100, higher is cleaner) into an equivalent US EPA AQI estimate
 * when a local US EPA index is not returned for non-US regions.
 */
export function estimateUsAqiFromUaqi(uaqi: number): number {
  const clamped = Math.max(0, Math.min(100, uaqi));
  if (clamped >= 80) {
    // UAQI 80..100 -> US AQI 0..50
    return Math.round(((100 - clamped) / 20) * 50);
  }
  if (clamped >= 60) {
    // UAQI 60..79 -> US AQI 51..100
    return Math.round(50 + ((80 - clamped) / 20) * 50);
  }
  if (clamped >= 40) {
    // UAQI 40..59 -> US AQI 101..150
    return Math.round(100 + ((60 - clamped) / 20) * 50);
  }
  if (clamped >= 20) {
    // UAQI 20..39 -> US AQI 151..200
    return Math.round(150 + ((40 - clamped) / 20) * 50);
  }
  // UAQI 0..19 -> US AQI 201..350
  return Math.round(200 + ((20 - clamped) / 20) * 150);
}

/**
 * Extracts both UAQI and a consistent 0–500 comparable pollution index (US EPA if present,
 * or derived from UAQI) from an indexes array.
 */
export function extractAqiPair(indexes: AqiIndex[] | undefined): {
  uaqi: number;
  usAqi: number;
  localIndex: AqiIndex | null;
  uaqiIndex: AqiIndex | null;
  dominantPollutant: string;
} {
  const list = indexes ?? [];
  const uaqiIndex = list.find((item) => item.code === 'uaqi') ?? null;
  const usIndex = list.find((item) => item.code === 'usa_epa') ?? null;
  const localIndex = list.find((item) => item.code !== 'uaqi') ?? null;

  const uaqi = uaqiIndex?.aqi ?? 70;
  const usAqi = usIndex?.aqi ?? estimateUsAqiFromUaqi(uaqi);
  const dominantPollutant =
    usIndex?.dominantPollutant ??
    uaqiIndex?.dominantPollutant ??
    localIndex?.dominantPollutant ??
    'pm25';

  return { uaqi, usAqi, localIndex, uaqiIndex, dominantPollutant };
}

export function formatPollutantCode(code?: string): string {
  if (!code) return 'PM2.5';
  const map: Record<string, string> = {
    pm25: 'PM2.5',
    pm10: 'PM10',
    o3: 'O₃',
    no2: 'NO₂',
    so2: 'SO₂',
    co: 'CO',
  };
  return map[code.toLowerCase()] ?? code.toUpperCase();
}

export function formatConcentrationUnit(unit?: string): string {
  if (unit === 'MICROGRAMS_PER_CUBIC_METER') return 'µg/m³';
  if (unit === 'PARTS_PER_BILLION') return 'ppb';
  return unit ?? '';
}

/**
 * Evaluates a pollutant concentration against WHO 2021 air quality guidelines.
 */
export function evaluateWhoGuideline(
  pollutant: PollutantReading
): WhoGuidelineEvaluation | null {
  const key = pollutant.code.toLowerCase();
  const ref = WHO_2021_GUIDELINES[key];
  if (!ref) return null;

  const value = Math.max(0, pollutant.concentration?.value ?? 0);
  const ratio = Number((value / ref.limit).toFixed(2));
  return {
    code: key,
    guidelineValue: ref.limit,
    unitLabel: ref.unit,
    averagingPeriod: ref.period,
    ratioToGuideline: ratio,
    exceedsGuideline: value > ref.limit,
  };
}

/**
 * Finds the cleanest and most polluted contiguous N-hour windows in an hourly forecast.
 */
export function findOptimalAndPeakWindows(
  forecast: HourlyAirQualityPoint[],
  windowHours = 3
): {
  bestWindow: ForecastWindowSummary | null;
  peakWindow: ForecastWindowSummary | null;
} {
  if (!forecast.length) {
    return { bestWindow: null, peakWindow: null };
  }

  const size = Math.max(1, Math.min(windowHours, forecast.length));
  let best: ForecastWindowSummary | null = null;
  let peak: ForecastWindowSummary | null = null;

  for (let i = 0; i <= forecast.length - size; i++) {
    const slice = forecast.slice(i, i + size);
    let sumUs = 0;
    let sumUaqi = 0;
    const dominantCounts: Record<string, number> = {};

    for (const pt of slice) {
      const { uaqi, usAqi, dominantPollutant } = extractAqiPair(pt.indexes);
      sumUs += usAqi;
      sumUaqi += uaqi;
      dominantCounts[dominantPollutant] = (dominantCounts[dominantPollutant] ?? 0) + 1;
    }

    const avgUsAqi = Math.round(sumUs / size);
    const avgUaqi = Math.round(sumUaqi / size);
    const dominantPollutant =
      Object.entries(dominantCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'pm25';

    const candidate: ForecastWindowSummary = {
      startTime: slice[0].dateTime,
      endTime: slice[slice.length - 1].dateTime,
      avgUsAqi,
      avgUaqi,
      dominantPollutant,
      hoursCount: size,
    };

    if (!best || candidate.avgUsAqi < best.avgUsAqi) {
      best = candidate;
    }
    if (!peak || candidate.avgUsAqi > peak.avgUsAqi) {
      peak = candidate;
    }
  }

  return { bestWindow: best, peakWindow: peak };
}

/**
 * Aggregates hourly forecast records into daily min/max/avg AQI cards.
 */
export function summarizeDailyForecast(
  forecast: HourlyAirQualityPoint[]
): DailyForecastSummary[] {
  const buckets: Record<
    string,
    { usValues: number[]; uaqiValues: number[]; dominants: Record<string, number>; date: Date }
  > = {};

  for (const pt of forecast) {
    const dt = new Date(pt.dateTime);
    if (Number.isNaN(dt.getTime())) continue;
    const dateKey = dt.toISOString().slice(0, 10);
    if (!buckets[dateKey]) {
      buckets[dateKey] = { usValues: [], uaqiValues: [], dominants: {}, date: dt };
    }
    const { uaqi, usAqi, dominantPollutant } = extractAqiPair(pt.indexes);
    buckets[dateKey].usValues.push(usAqi);
    buckets[dateKey].uaqiValues.push(uaqi);
    buckets[dateKey].dominants[dominantPollutant] =
      (buckets[dateKey].dominants[dominantPollutant] ?? 0) + 1;
  }

  return Object.entries(buckets)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 4)
    .map(([dateKey, bucket]) => {
      const minUsAqi = Math.min(...bucket.usValues);
      const maxUsAqi = Math.max(...bucket.usValues);
      const avgUsAqi = Math.round(
        bucket.usValues.reduce((acc, v) => acc + v, 0) / bucket.usValues.length
      );
      const avgUaqi = Math.round(
        bucket.uaqiValues.reduce((acc, v) => acc + v, 0) / bucket.uaqiValues.length
      );
      const dominantPollutant =
        Object.entries(bucket.dominants).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'pm25';
      const label = bucket.date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });

      return {
        dateKey,
        label,
        minUsAqi,
        maxUsAqi,
        avgUsAqi,
        avgUaqi,
        dominantPollutant,
        samples: bucket.usValues.length,
      };
    });
}

/**
 * Explains how live meteorological conditions are currently dispersing or trapping pollutants.
 */
export function analyzeContributingFactors(
  weather: WeatherConditions | null,
  pollutants: PollutantReading[] | undefined,
  dominantPollutant: string
): ContributingFactor[] {
  const factors: ContributingFactor[] = [];

  const windKmh = weather?.wind?.speed?.value ?? null;
  const windCardinal = weather?.wind?.direction?.cardinal?.replace(/_/g, ' ') ?? '';
  if (windKmh !== null) {
    if (windKmh < 8) {
      factors.push({
        id: 'wind',
        title: 'Boundary-Layer Wind',
        metricDisplay: `${windKmh.toFixed(1)} km/h ${windCardinal}`.trim(),
        impact: 'amplifying',
        impactLabel: 'Low dispersion',
        explanation:
          'Light surface winds allow vehicle exhaust and fine aerosols to accumulate near street level.',
      });
    } else if (windKmh >= 18) {
      factors.push({
        id: 'wind',
        title: 'Boundary-Layer Wind',
        metricDisplay: `${windKmh.toFixed(1)} km/h ${windCardinal}`.trim(),
        impact: 'dispersing',
        impactLabel: 'Active ventilation',
        explanation:
          'Sustained airflow is diluting urban emissions and preventing localized particulate stagnation.',
      });
    } else {
      factors.push({
        id: 'wind',
        title: 'Boundary-Layer Wind',
        metricDisplay: `${windKmh.toFixed(1)} km/h ${windCardinal}`.trim(),
        impact: 'neutral',
        impactLabel: 'Moderate mixing',
        explanation:
          'Steady breeze provides moderate horizontal mixing across urban emission corridors.',
      });
    }
  }

  const tempC = weather?.temperature?.degrees ?? null;
  const uvIndex = weather?.uvIndex ?? null;
  if (tempC !== null) {
    const highOzoneFormation = tempC >= 26 && (uvIndex === null || uvIndex >= 5);
    const coldInversionRisk = tempC <= 8 && (windKmh === null || windKmh < 12);

    if (highOzoneFormation) {
      factors.push({
        id: 'thermal',
        title: 'Solar & Thermal Photochemistry',
        metricDisplay: `${tempC.toFixed(1)} °C${uvIndex !== null ? ` · UV ${uvIndex}` : ''}`,
        impact: 'amplifying',
        impactLabel: 'Ozone catalyst',
        explanation:
          'Warm temperatures and solar UV accelerate reactions between NOₓ and VOCs into ground-level ozone.',
      });
    } else if (coldInversionRisk) {
      factors.push({
        id: 'thermal',
        title: 'Thermal Stability & Heating',
        metricDisplay: `${tempC.toFixed(1)} °C`,
        impact: 'amplifying',
        impactLabel: 'Inversion risk',
        explanation:
          'Cool surface air under calm skies can form a shallow thermal lid that traps heating and traffic emissions.',
      });
    } else {
      factors.push({
        id: 'thermal',
        title: 'Thermal Conditions',
        metricDisplay: `${tempC.toFixed(1)} °C${uvIndex !== null ? ` · UV ${uvIndex}` : ''}`,
        impact: 'neutral',
        impactLabel: 'Balanced vertical mixing',
        explanation:
          'Mild temperatures limit photochemical ozone spikes while supporting normal convective mixing.',
      });
    }
  }

  const humidity = weather?.relativeHumidity ?? null;
  if (humidity !== null) {
    if (humidity >= 75) {
      factors.push({
        id: 'humidity',
        title: 'Relative Humidity',
        metricDisplay: `${humidity}%`,
        impact: 'amplifying',
        impactLabel: 'Hygroscopic growth',
        explanation:
          'High moisture causes fine PM2.5 particles to absorb water, increasing aerosol mass and urban haze.',
      });
    } else if (humidity <= 30) {
      factors.push({
        id: 'humidity',
        title: 'Relative Humidity',
        metricDisplay: `${humidity}%`,
        impact: 'amplifying',
        impactLabel: 'Dust resuspension',
        explanation:
          'Dry air increases coarse PM10 dust suspension from roadways, soil, and construction activity.',
      });
    } else {
      factors.push({
        id: 'humidity',
        title: 'Relative Humidity',
        metricDisplay: `${humidity}%`,
        impact: 'dispersing',
        impactLabel: 'Optimal range',
        explanation:
          'Moderate humidity limits both dry dust resuspension and high-moisture haze formation.',
      });
    }
  }

  const precipPercent = weather?.precipitation?.probability?.percent ?? null;
  const pressureMb = weather?.airPressure?.meanSeaLevelMillibars ?? null;
  if (precipPercent !== null && precipPercent >= 45) {
    factors.push({
      id: 'precipitation',
      title: 'Wet Deposition (Rain)',
      metricDisplay: `${precipPercent}% chance`,
      impact: 'dispersing',
      impactLabel: 'Scrubbing effect',
      explanation:
        'Rainfall washes airborne particulates and water-soluble gases out of the lower atmosphere.',
    });
  } else if (pressureMb !== null) {
    const highPressureStagnation = pressureMb >= 1022;
    factors.push({
      id: 'pressure',
      title: 'Barometric Pressure',
      metricDisplay: `${pressureMb.toFixed(0)} hPa`,
      impact: highPressureStagnation ? 'amplifying' : 'neutral',
      impactLabel: highPressureStagnation ? 'Subsidence lid' : 'Normal synoptic flow',
      explanation: highPressureStagnation
        ? 'High-pressure subsidence suppresses vertical air movement, allowing urban pollutants to linger.'
        : 'Standard atmospheric pressure permits normal regional exchange of surface air.',
    });
  }

  // Always include dominant pollutant source driver
  const domObj = (pollutants ?? []).find(
    (p) => p.code.toLowerCase() === dominantPollutant.toLowerCase()
  );
  factors.push({
    id: 'dominant_source',
    title: `Primary Driver (${formatPollutantCode(dominantPollutant)})`,
    metricDisplay: domObj
      ? `${domObj.concentration.value.toFixed(1)} ${formatConcentrationUnit(domObj.concentration.units)}`
      : formatPollutantCode(dominantPollutant),
    impact: 'amplifying',
    impactLabel: 'Dominant contributor',
    explanation:
      domObj?.additionalInfo?.sources ??
      'Combustion from road transport, industrial output, and regional background transport are the leading contributors.',
  });

  return factors;
}

/**
 * Calculates estimated inhaled PM2.5 dose in micrograms based on concentration,
 * outdoor duration (minutes), and physical exertion level.
 */
export function calculatePersonalExposure(
  pm25UgM3: number,
  durationMinutes: number,
  exertion: 'rest' | 'walk' | 'vigorous'
): ExposureEstimate {
  const safePm = Math.max(0, pm25UgM3);
  const safeMin = Math.max(5, Math.min(720, durationMinutes));
  const ventilationByExertion: Record<'rest' | 'walk' | 'vigorous', number> = {
    rest: 8, // L/min
    walk: 22, // L/min
    vigorous: 50, // L/min
  };
  const ventilationRateLMin = ventilationByExertion[exertion];
  // Volume inhaled in cubic meters = (L/min * min) / 1000
  const cubicMetersInhaled = (ventilationRateLMin * safeMin) / 1000;
  const estimatedPm25Micrograms = Number((safePm * cubicMetersInhaled).toFixed(1));

  if (estimatedPm25Micrograms < 15) {
    return {
      estimatedPm25Micrograms,
      ventilationRateLMin,
      riskTier: 'Low',
      guidance:
        'Projected particulate dose stays within low-impact range. Standard outdoor activity is well tolerated.',
    };
  }
  if (estimatedPm25Micrograms < 45) {
    return {
      estimatedPm25Micrograms,
      ventilationRateLMin,
      riskTier: 'Moderate',
      guidance:
        'Noticeable cumulative particulate intake. Sensitive individuals should prefer lower-traffic streets or shorter intervals.',
    };
  }
  if (estimatedPm25Micrograms < 95) {
    return {
      estimatedPm25Micrograms,
      ventilationRateLMin,
      riskTier: 'Elevated',
      guidance:
        'Elevated respiratory dose. Consider shifting vigorous cardio indoors, rescheduling to the cleanest forecast window, or wearing an N95/FFP2 respirator.',
    };
  }
  return {
    estimatedPm25Micrograms,
    ventilationRateLMin,
    riskTier: 'High',
    guidance:
      'High particulate burden. Move extended exercise indoors with HEPA filtration and minimize unprotected exposure.',
  };
}

/**
 * Interactive atmospheric dispersion simulator used in the Pollutants & Factors explorer
 * to demonstrate how wind, UV/temperature, humidity, inversion, and emissions interact.
 */
export function simulateAtmosphericDispersion(
  input: DispersionSimulationInput
): DispersionSimulationResult {
  const wind = Math.max(1, Math.min(60, input.windSpeedKmh));
  const temp = Math.max(-10, Math.min(48, input.temperatureC));
  const humidity = Math.max(10, Math.min(100, input.humidityPercent));
  const uv = Math.max(0, Math.min(12, input.uvIndex));
  const emissions = Math.max(5, Math.min(100, input.trafficEmissionIndex));
  const inversion = Math.max(0, Math.min(100, input.inversionStrength));

  // Ventilation & dispersion factor: stronger wind disperses; stronger inversion traps
  const windFactor = 1 / (0.35 + Math.pow(wind / 14, 0.85));
  const inversionMultiplier = 1 + (inversion / 100) * 1.15;
  const hygroscopicBoost = humidity > 70 ? 1 + ((humidity - 70) / 30) * 0.28 : 1;

  const projectedPm25 = Number(
    Math.min(280, Math.max(2, emissions * 0.55 * windFactor * inversionMultiplier * hygroscopicBoost)).toFixed(1)
  );

  const projectedNo2Ppb = Number(
    Math.min(220, Math.max(3, emissions * 0.62 * windFactor * (1 + (inversion / 100) * 0.75))).toFixed(1)
  );

  // Photochemical ozone rises with temperature, UV, and precursor emissions, tempered by high wind
  const thermalOzoneFactor = Math.max(0.25, (temp - 5) / 28);
  const uvFactor = 0.4 + (uv / 10) * 1.15;
  const projectedO3Ppb = Number(
    Math.min(
      180,
      Math.max(10, (18 + emissions * 0.48) * thermalOzoneFactor * uvFactor * Math.min(1.4, windFactor + 0.25))
    ).toFixed(1)
  );

  // Approximate US AQI sub-indices
  const pm25Aqi = projectedPm25 <= 12
    ? (projectedPm25 / 12) * 50
    : projectedPm25 <= 35.4
      ? 50 + ((projectedPm25 - 12) / 23.4) * 50
      : projectedPm25 <= 55.4
        ? 100 + ((projectedPm25 - 35.4) / 20) * 50
        : projectedPm25 <= 150.4
          ? 150 + ((projectedPm25 - 55.4) / 95) * 50
          : 200 + ((projectedPm25 - 150.4) / 100) * 100;

  const o3Aqi = projectedO3Ppb <= 54
    ? (projectedO3Ppb / 54) * 50
    : projectedO3Ppb <= 70
      ? 50 + ((projectedO3Ppb - 54) / 16) * 50
      : projectedO3Ppb <= 85
        ? 100 + ((projectedO3Ppb - 70) / 15) * 50
        : 150 + ((projectedO3Ppb - 85) / 20) * 50;

  const no2Aqi = projectedNo2Ppb <= 53
    ? (projectedNo2Ppb / 53) * 50
    : projectedNo2Ppb <= 100
      ? 50 + ((projectedNo2Ppb - 53) / 47) * 50
      : 100 + ((projectedNo2Ppb - 100) / 100) * 100;

  const projectedUsAqi = Math.min(400, Math.round(Math.max(pm25Aqi, o3Aqi, no2Aqi)));

  let dominantPollutant: 'PM2.5' | 'O3' | 'NO2' = 'PM2.5';
  if (o3Aqi >= pm25Aqi && o3Aqi >= no2Aqi) {
    dominantPollutant = 'O3';
  } else if (no2Aqi > pm25Aqi && no2Aqi > o3Aqi) {
    dominantPollutant = 'NO2';
  }

  const dispersionScore = Math.max(
    5,
    Math.min(100, Math.round((wind / 35) * 70 + (1 - inversion / 100) * 30))
  );

  let driverExplanation =
    'Active wind circulation is diluting local emissions before concentrations can build.';
  if (dominantPollutant === 'O3' && temp >= 25 && uv >= 6) {
    driverExplanation =
      'Strong solar UV and warm air are converting urban NOₓ and VOCs into ground-level ozone faster than wind can clear it.';
  } else if (inversion >= 60 && wind <= 10) {
    driverExplanation =
      'A strong thermal inversion combined with stagnant wind is trapping fine PM2.5 and NO₂ close to the surface.';
  } else if (emissions >= 75) {
    driverExplanation =
      'Heavy traffic and combustion output are outpacing atmospheric dilution, elevating particulate matter.';
  }

  return {
    projectedUsAqi,
    projectedPm25,
    projectedO3Ppb,
    projectedNo2Ppb,
    dominantPollutant,
    dispersionScore,
    classification: classifyUsAqi(projectedUsAqi),
    driverExplanation,
  };
}
