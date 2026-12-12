export interface LatLng {
  lat: number;
  lng: number;
}

export interface MonitoredLocation {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  isCustom?: boolean;
}

export interface AqiColor {
  red?: number;
  green?: number;
  blue?: number;
  alpha?: number;
}

export interface AqiIndex {
  code: string;
  displayName: string;
  aqi: number;
  aqiDisplay: string;
  color?: AqiColor;
  category: string;
  dominantPollutant?: string;
}

export interface PollutantConcentration {
  value: number;
  units: 'MICROGRAMS_PER_CUBIC_METER' | 'PARTS_PER_BILLION' | string;
}

export interface PollutantAdditionalInfo {
  sources?: string;
  effects?: string;
}

export interface PollutantReading {
  code: string;
  displayName: string;
  fullName: string;
  concentration: PollutantConcentration;
  additionalInfo?: PollutantAdditionalInfo;
}

export interface HealthRecommendations {
  generalPopulation?: string;
  elderly?: string;
  lungDiseasePopulation?: string;
  heartDiseasePopulation?: string;
  athletes?: string;
  pregnantWomen?: string;
  children?: string;
}

export interface CurrentAirQualityResponse {
  dateTime: string;
  regionCode?: string;
  indexes: AqiIndex[];
  pollutants?: PollutantReading[];
  healthRecommendations?: HealthRecommendations;
}

export interface HourlyAirQualityPoint {
  dateTime: string;
  indexes: AqiIndex[];
  pollutants?: PollutantReading[];
  healthRecommendations?: HealthRecommendations;
}

export interface WeatherConditions {
  currentTime?: string;
  timeZone?: { id: string };
  isDaytime?: boolean;
  weatherCondition?: {
    type?: string;
    description?: { text: string; languageCode?: string };
    iconBaseUri?: string;
  };
  temperature?: { degrees: number; unit: string };
  feelsLikeTemperature?: { degrees: number; unit: string };
  relativeHumidity?: number;
  uvIndex?: number;
  precipitation?: {
    probability?: { percent: number; type?: string };
    qpf?: { quantity: number; unit: string };
  };
  airPressure?: { meanSeaLevelMillibars: number };
  wind?: {
    direction?: { degrees: number; cardinal?: string };
    speed?: { value: number; unit: string };
    gust?: { value: number; unit: string };
  };
  visibility?: { distance: number; unit: string };
  cloudCover?: number;
}

export interface AirAwareSnapshot {
  location: LatLng;
  fetchedAt: string;
  source: 'live' | 'fallback';
  current: CurrentAirQualityResponse;
  forecast: HourlyAirQualityPoint[];
  history: HourlyAirQualityPoint[];
  weather: WeatherConditions | null;
  notice?: string;
}

export type HealthProfileKey =
  | 'generalPopulation'
  | 'children'
  | 'elderly'
  | 'athletes'
  | 'lungDiseasePopulation'
  | 'heartDiseasePopulation'
  | 'pregnantWomen';

export type HeatmapLayerType =
  | 'US_AQI'
  | 'UAQI_RED_GREEN'
  | 'PM25_INDIGO_PERSIAN';

export type NavigationView = 'monitor' | 'forecast' | 'health' | 'pollutants';
