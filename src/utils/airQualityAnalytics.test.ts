import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeContributingFactors,
  calculatePersonalExposure,
  classifyUsAqi,
  estimateUsAqiFromUaqi,
  evaluateWhoGuideline,
  extractAqiPair,
  findOptimalAndPeakWindows,
  normalizeAqiColorToRgb,
  simulateAtmosphericDispersion,
  summarizeDailyForecast,
} from './airQualityAnalytics';
import type { HourlyAirQualityPoint, PollutantReading, WeatherConditions } from '../types/airQuality';

test('normalizeAqiColorToRgb handles normalized floats, 255-scale ints, and omitted zero channels', () => {
  assert.equal(normalizeAqiColorToRgb({ green: 0.8 }), 'rgb(0, 204, 0)');
  assert.equal(normalizeAqiColorToRgb({ red: 48, green: 175, blue: 55 }), 'rgb(48, 175, 55)');
  assert.equal(normalizeAqiColorToRgb(undefined), 'rgb(22, 163, 74)');
});

test('classifyUsAqi maps EPA thresholds accurately', () => {
  assert.equal(classifyUsAqi(28).tone, 'good');
  assert.equal(classifyUsAqi(78).tone, 'moderate');
  assert.equal(classifyUsAqi(125).tone, 'sensitive');
  assert.equal(classifyUsAqi(175).tone, 'unhealthy');
  assert.equal(classifyUsAqi(245).tone, 'very_unhealthy');
  assert.equal(classifyUsAqi(360).tone, 'hazardous');
});

test('extractAqiPair prefers local usa_epa when available and derives consistently from uaqi otherwise', () => {
  const withUs = extractAqiPair([
    { code: 'uaqi', displayName: 'UAQI', aqi: 82, aqiDisplay: '82', category: 'Excellent', dominantPollutant: 'o3' },
    { code: 'usa_epa', displayName: 'AQI (US)', aqi: 44, aqiDisplay: '44', category: 'Good', dominantPollutant: 'pm25' },
  ]);
  assert.equal(withUs.usAqi, 44);
  assert.equal(withUs.uaqi, 82);
  assert.equal(withUs.dominantPollutant, 'pm25');

  const withoutUs = extractAqiPair([
    { code: 'uaqi', displayName: 'UAQI', aqi: 60, aqiDisplay: '60', category: 'Moderate', dominantPollutant: 'no2' },
  ]);
  assert.equal(withoutUs.usAqi, estimateUsAqiFromUaqi(60));
  assert.equal(withoutUs.dominantPollutant, 'no2');
});

test('evaluateWhoGuideline compares pollutant concentrations against WHO 2021 limits', () => {
  const pm25High: PollutantReading = {
    code: 'pm25',
    displayName: 'PM2.5',
    fullName: 'Fine particulate matter',
    concentration: { value: 30, units: 'MICROGRAMS_PER_CUBIC_METER' },
  };
  const result = evaluateWhoGuideline(pm25High);
  assert.ok(result);
  assert.equal(result.ratioToGuideline, 2);
  assert.equal(result.exceedsGuideline, true);

  const pm25Low: PollutantReading = {
    ...pm25High,
    concentration: { value: 7.5, units: 'MICROGRAMS_PER_CUBIC_METER' },
  };
  const lowResult = evaluateWhoGuideline(pm25Low);
  assert.ok(lowResult);
  assert.equal(lowResult.ratioToGuideline, 0.5);
  assert.equal(lowResult.exceedsGuideline, false);
});

test('findOptimalAndPeakWindows identifies lowest and highest 3-hour windows', () => {
  const hourly: HourlyAirQualityPoint[] = [
    { dateTime: '2026-12-12T06:00:00Z', indexes: [{ code: 'usa_epa', displayName: 'US', aqi: 90, aqiDisplay: '90', category: 'Moderate', dominantPollutant: 'pm25' }] },
    { dateTime: '2026-12-12T07:00:00Z', indexes: [{ code: 'usa_epa', displayName: 'US', aqi: 120, aqiDisplay: '120', category: 'Sensitive', dominantPollutant: 'pm25' }] },
    { dateTime: '2026-12-12T08:00:00Z', indexes: [{ code: 'usa_epa', displayName: 'US', aqi: 110, aqiDisplay: '110', category: 'Sensitive', dominantPollutant: 'pm25' }] },
    { dateTime: '2026-12-12T09:00:00Z', indexes: [{ code: 'usa_epa', displayName: 'US', aqi: 30, aqiDisplay: '30', category: 'Good', dominantPollutant: 'o3' }] },
    { dateTime: '2026-12-12T10:00:00Z', indexes: [{ code: 'usa_epa', displayName: 'US', aqi: 24, aqiDisplay: '24', category: 'Good', dominantPollutant: 'o3' }] },
    { dateTime: '2026-12-12T11:00:00Z', indexes: [{ code: 'usa_epa', displayName: 'US', aqi: 36, aqiDisplay: '36', category: 'Good', dominantPollutant: 'o3' }] },
  ];

  const { bestWindow, peakWindow } = findOptimalAndPeakWindows(hourly, 3);
  assert.ok(bestWindow && peakWindow);
  assert.equal(bestWindow.startTime, '2026-12-12T09:00:00Z');
  assert.equal(bestWindow.avgUsAqi, 30);
  assert.equal(peakWindow.startTime, '2026-12-12T06:00:00Z');
  assert.equal(peakWindow.avgUsAqi, 107);

  const daily = summarizeDailyForecast(hourly);
  assert.equal(daily.length, 1);
  assert.equal(daily[0].minUsAqi, 24);
  assert.equal(daily[0].maxUsAqi, 120);
});

test('analyzeContributingFactors identifies stagnation and photochemical ozone catalysts', () => {
  const weather: WeatherConditions = {
    temperature: { degrees: 31, unit: 'CELSIUS' },
    uvIndex: 8,
    relativeHumidity: 80,
    wind: { speed: { value: 4.2, unit: 'KILOMETERS_PER_HOUR' }, direction: { degrees: 180, cardinal: 'SOUTH' } },
    airPressure: { meanSeaLevelMillibars: 1025 },
  };
  const factors = analyzeContributingFactors(weather, undefined, 'o3');
  assert.ok(factors.some((f) => f.id === 'wind' && f.impact === 'amplifying'));
  assert.ok(factors.some((f) => f.id === 'thermal' && f.impactLabel === 'Ozone catalyst'));
  assert.ok(factors.some((f) => f.id === 'humidity' && f.impact === 'amplifying'));
});

test('calculatePersonalExposure scales inhaled dose with exertion and duration', () => {
  const rest = calculatePersonalExposure(35, 60, 'rest');
  const vigorous = calculatePersonalExposure(35, 60, 'vigorous');
  assert.ok(vigorous.estimatedPm25Micrograms > rest.estimatedPm25Micrograms * 5);
  assert.equal(vigorous.riskTier, 'High');
});

test('simulateAtmosphericDispersion reduces pollution as wind increases and rises with emissions', () => {
  const calmHighEmissions = simulateAtmosphericDispersion({
    windSpeedKmh: 4,
    temperatureC: 18,
    humidityPercent: 60,
    uvIndex: 3,
    trafficEmissionIndex: 85,
    inversionStrength: 75,
  });
  const windyLowEmissions = simulateAtmosphericDispersion({
    windSpeedKmh: 30,
    temperatureC: 18,
    humidityPercent: 50,
    uvIndex: 3,
    trafficEmissionIndex: 25,
    inversionStrength: 10,
  });

  assert.ok(calmHighEmissions.projectedUsAqi > windyLowEmissions.projectedUsAqi);
  assert.ok(calmHighEmissions.projectedPm25 > windyLowEmissions.projectedPm25);
  assert.ok(windyLowEmissions.dispersionScore > calmHighEmissions.dispersionScore);
});
