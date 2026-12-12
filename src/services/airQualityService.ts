import type { AirAwareSnapshot, HourlyAirQualityPoint } from '../types/airQuality';

export class QuotaExceededError extends Error {
  constructor(message = 'Google Maps Platform quota reached.') {
    super(message);
    this.name = 'QuotaExceededError';
  }
}

/**
 * Deterministic fallback snapshot used ONLY if the upstream Air Quality API is temporarily
 * unreachable or quota-exhausted, so the dashboard remains inspectable without blank errors.
 */
export function buildDeterministicFallbackSnapshot(
  lat: number,
  lng: number,
  notice: string
): AirAwareSnapshot {
  const seed = Math.abs(Math.sin(lat * 12.9898 + lng * 78.233) * 43758.5453) % 1;
  // Realistic urban baseline US AQI (35..148)
  const baseUsAqi = Math.round(38 + seed * 96);
  const baseUaqi = Math.max(18, Math.min(92, Math.round(100 - baseUsAqi * 0.48)));
  const pm25 = Number((8 + seed * 36).toFixed(1));
  const pm10 = Number((pm25 * 1.65).toFixed(1));
  const o3 = Number((26 + (1 - seed) * 34).toFixed(1));
  const no2 = Number((12 + seed * 28).toFixed(1));
  const so2 = Number((2.5 + seed * 6.5).toFixed(1));
  const co = Number((280 + seed * 420).toFixed(0));

  const now = new Date();
  now.setUTCMinutes(0, 0, 0);

  const buildHourly = (offsetHours: number): HourlyAirQualityPoint => {
    const dt = new Date(now.getTime() + offsetHours * 3600 * 1000);
    const hour = dt.getUTCHours();
    // Diurnal wave: higher morning/evening traffic + afternoon ozone
    const diurnal = Math.round(Math.sin(((hour - 4) / 24) * Math.PI * 2) * 14 + Math.cos(offsetHours / 11) * 7);
    const usAqi = Math.max(18, Math.min(220, baseUsAqi + diurnal));
    const uaqi = Math.max(15, Math.min(96, Math.round(100 - usAqi * 0.48)));
    const dom = hour >= 12 && hour <= 17 ? 'o3' : 'pm25';
    return {
      dateTime: dt.toISOString(),
      indexes: [
        {
          code: 'uaqi',
          displayName: 'Universal AQI',
          aqi: uaqi,
          aqiDisplay: String(uaqi),
          category: uaqi >= 80 ? 'Excellent air quality' : uaqi >= 60 ? 'Good air quality' : 'Moderate air quality',
          dominantPollutant: dom,
        },
        {
          code: 'usa_epa',
          displayName: 'AQI (US)',
          aqi: usAqi,
          aqiDisplay: String(usAqi),
          category: usAqi <= 50 ? 'Good air quality' : usAqi <= 100 ? 'Moderate air quality' : 'Unhealthy for sensitive groups',
          dominantPollutant: dom,
        },
      ],
    };
  };

  const forecast: HourlyAirQualityPoint[] = Array.from({ length: 72 }, (_, idx) => buildHourly(idx + 1));
  const history: HourlyAirQualityPoint[] = Array.from({ length: 24 }, (_, idx) => buildHourly(idx - 24));

  return {
    location: { lat, lng },
    fetchedAt: new Date().toISOString(),
    source: 'fallback',
    notice,
    current: {
      dateTime: now.toISOString(),
      regionCode: 'global',
      indexes: [
        {
          code: 'uaqi',
          displayName: 'Universal AQI',
          aqi: baseUaqi,
          aqiDisplay: String(baseUaqi),
          category: baseUaqi >= 80 ? 'Excellent air quality' : baseUaqi >= 60 ? 'Good air quality' : 'Moderate air quality',
          dominantPollutant: pm25 > 18 ? 'pm25' : 'o3',
        },
        {
          code: 'usa_epa',
          displayName: 'AQI (US)',
          aqi: baseUsAqi,
          aqiDisplay: String(baseUsAqi),
          category: baseUsAqi <= 50 ? 'Good air quality' : baseUsAqi <= 100 ? 'Moderate air quality' : 'Unhealthy for sensitive groups',
          dominantPollutant: pm25 > 18 ? 'pm25' : 'o3',
        },
      ],
      pollutants: [
        {
          code: 'pm25',
          displayName: 'PM2.5',
          fullName: 'Fine particulate matter (<2.5µm)',
          concentration: { value: pm25, units: 'MICROGRAMS_PER_CUBIC_METER' },
          additionalInfo: {
            sources: 'Main sources are combustion processes including vehicle exhaust, power plants, and residential heating.',
            effects: 'Fine particles can penetrate deep into the lungs and bloodstream, irritating airways and stressing the cardiovascular system.',
          },
        },
        {
          code: 'pm10',
          displayName: 'PM10',
          fullName: 'Inhalable particulate matter (<10µm)',
          concentration: { value: pm10, units: 'MICROGRAMS_PER_CUBIC_METER' },
          additionalInfo: {
            sources: 'Roadway dust, construction activity, industrial wear, and natural mineral dust.',
            effects: 'Can irritate eyes, nose, and throat and aggravate existing respiratory conditions.',
          },
        },
        {
          code: 'o3',
          displayName: 'O3',
          fullName: 'Ozone',
          concentration: { value: o3, units: 'PARTS_PER_BILLION' },
          additionalInfo: {
            sources: 'Formed chemically in the lower atmosphere when sunlight reacts with nitrogen oxides and volatile organic compounds.',
            effects: 'Irritates airways and can cause coughing, throat soreness, and reduced lung capacity during outdoor exercise.',
          },
        },
        {
          code: 'no2',
          displayName: 'NO2',
          fullName: 'Nitrogen dioxide',
          concentration: { value: no2, units: 'PARTS_PER_BILLION' },
          additionalInfo: {
            sources: 'Emitted primarily by road traffic, diesel engines, and fuel-burning power facilities.',
            effects: 'Increases airway inflammation and worsens symptoms in people with asthma.',
          },
        },
        {
          code: 'so2',
          displayName: 'SO2',
          fullName: 'Sulfur dioxide',
          concentration: { value: so2, units: 'PARTS_PER_BILLION' },
          additionalInfo: {
            sources: 'Industrial processing, fossil-fuel power generation, and maritime shipping emissions.',
            effects: 'Can cause rapid airway constriction in sensitive individuals.',
          },
        },
        {
          code: 'co',
          displayName: 'CO',
          fullName: 'Carbon monoxide',
          concentration: { value: co, units: 'PARTS_PER_BILLION' },
          additionalInfo: {
            sources: 'Incomplete combustion of carbon fuels in motor vehicles and heating systems.',
            effects: 'Reduces oxygen delivery in the bloodstream at elevated concentrations.',
          },
        },
      ],
      healthRecommendations: {
        generalPopulation:
          baseUsAqi <= 50
            ? 'Air quality is favorable for normal outdoor activities and natural indoor ventilation.'
            : baseUsAqi <= 100
              ? 'Air quality is acceptable for most people; keep outdoor exertion balanced if you notice mild throat irritation.'
              : 'Consider reducing prolonged vigorous outdoor exertion and monitor hourly forecast windows for cleaner air.',
        children:
          baseUsAqi <= 50
            ? 'Safe for outdoor play and school sports without restriction.'
            : 'Take periodic breaks during active outdoor play and move prolonged sports indoors if AQI rises.',
        elderly:
          baseUsAqi <= 50
            ? 'Normal outdoor walks and errands are well tolerated.'
            : 'Favor early morning walks when particulate and ozone buildup is typically lower.',
        athletes:
          baseUsAqi <= 50
            ? 'Ideal atmospheric conditions for sustained endurance training outdoors.'
            : 'Shift high-intensity intervals to the lowest-AQI forecast window or train indoors with filtered air.',
        lungDiseasePopulation:
          baseUsAqi <= 50
            ? 'Low respiratory strain; keep rescue medication handy as usual.'
            : 'Limit extended outdoor exposure near busy roads, keep windows closed during peak traffic, and run HEPA filtration.',
        heartDiseasePopulation:
          baseUsAqi <= 50
            ? 'Minimal particulate stress on cardiovascular activity.'
            : 'Avoid heavy exertion outdoors and monitor for shortness of breath or unusual fatigue.',
        pregnantWomen:
          baseUsAqi <= 50
            ? 'Air quality is clean for routine outdoor activity.'
            : 'Reduce time spent near congested roadways and choose parks or clean-air forecast windows.',
      },
    },
    forecast,
    history,
    weather: {
      currentTime: now.toISOString(),
      weatherCondition: {
        type: 'PARTLY_CLOUDY',
        description: { text: 'Partly Cloudy' },
      },
      temperature: { degrees: Number((16 + seed * 12).toFixed(1)), unit: 'CELSIUS' },
      relativeHumidity: Math.round(45 + seed * 32),
      uvIndex: Math.round(2 + (1 - seed) * 6),
      airPressure: { meanSeaLevelMillibars: Math.round(1012 + seed * 14) },
      wind: {
        speed: { value: Number((6 + (1 - seed) * 14).toFixed(1)), unit: 'KILOMETERS_PER_HOUR' },
        direction: { degrees: 245, cardinal: 'WEST_SOUTHWEST' },
      },
      visibility: { distance: 12, unit: 'KILOMETERS' },
      cloudCover: 35,
    },
  };
}

export async function fetchAirQualitySnapshot(
  lat: number,
  lng: number,
  options?: { forceRefresh?: boolean; signal?: AbortSignal }
): Promise<AirAwareSnapshot> {
  const params = new URLSearchParams({
    lat: lat.toFixed(5),
    lng: lng.toFixed(5),
  });
  if (options?.forceRefresh) {
    params.set('refresh', '1');
  }

  const response = await fetch(`/api/air-quality/snapshot?${params.toString()}`, {
    signal: options?.signal,
  });

  if (response.status === 429) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return buildDeterministicFallbackSnapshot(
      lat,
      lng,
      'Live Google Air Quality quota limit reached — displaying modeled local baseline.'
    );
  }

  if (!response.ok) {
    let payload: { quotaExceeded?: boolean; error?: string } = {};
    try {
      payload = await response.json();
    } catch {
      // ignore parse failure
    }
    if (payload.quotaExceeded) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return buildDeterministicFallbackSnapshot(
        lat,
        lng,
        'Live Google Air Quality quota limit reached — displaying modeled local baseline.'
      );
    }
    return buildDeterministicFallbackSnapshot(
      lat,
      lng,
      payload.error || 'Live telemetry unavailable for this exact point — displaying modeled regional estimate.'
    );
  }

  const data = (await response.json()) as AirAwareSnapshot;
  return data;
}
