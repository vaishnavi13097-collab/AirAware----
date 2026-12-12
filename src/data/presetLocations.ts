import type { MonitoredLocation } from '../types/airQuality';

export const PRESET_LOCATIONS: MonitoredLocation[] = [
  {
    id: 'san-francisco',
    name: 'San Francisco',
    region: 'California, US',
    lat: 37.7749,
    lng: -122.4194,
  },
  {
    id: 'new-york',
    name: 'New York',
    region: 'New York, US',
    lat: 40.7128,
    lng: -74.006,
  },
  {
    id: 'london',
    name: 'London',
    region: 'United Kingdom',
    lat: 51.5074,
    lng: -0.1278,
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    region: 'Japan',
    lat: 35.6762,
    lng: 139.6503,
  },
  {
    id: 'delhi',
    name: 'New Delhi',
    region: 'India',
    lat: 28.6139,
    lng: 77.209,
  },
  {
    id: 'sydney',
    name: 'Sydney',
    region: 'Australia',
    lat: -33.8688,
    lng: 151.2093,
  },
];

export const POLLUTANT_EDUCATION: Record<
  string,
  {
    symbol: string;
    name: string;
    diameterOrFormula: string;
    primarySources: string;
    healthImpact: string;
    mitigation: string;
  }
> = {
  pm25: {
    symbol: 'PM2.5',
    name: 'Fine Particulate Matter',
    diameterOrFormula: '≤ 2.5 µm diameter',
    primarySources:
      'Motor vehicle exhaust, power generation, residential heating, industrial combustion, and wildfire smoke.',
    healthImpact:
      'Microscopic particles penetrate deep into lung alveoli and enter the bloodstream, elevating cardiovascular and respiratory risk.',
    mitigation:
      'Use true HEPA air purifiers indoors and wear fitted N95/FFP2 respirators during elevated episodes.',
  },
  pm10: {
    symbol: 'PM10',
    name: 'Coarse Particulate Matter',
    diameterOrFormula: '≤ 10 µm diameter',
    primarySources:
      'Road dust resuspension, construction sites, agricultural tillage, coastal sea spray, and pollen fragments.',
    healthImpact:
      'Deposits in upper airways and bronchi, triggering coughing, sinus irritation, and asthma flare-ups.',
    mitigation:
      'Keep windows closed during dry windy periods and rinse nasal passages after dusty commutes.',
  },
  o3: {
    symbol: 'O₃',
    name: 'Ground-Level Ozone',
    diameterOrFormula: 'Photochemical oxidant',
    primarySources:
      'Secondary pollutant formed when nitrogen oxides (NOₓ) and volatile organic compounds react in bright sunlight and heat.',
    healthImpact:
      'Inflames airway linings, reduces lung capacity during exercise, and worsens asthma symptoms — typically peaking mid-afternoon.',
    mitigation:
      'Schedule outdoor workouts in early morning or evening hours when solar UV intensity is lower.',
  },
  no2: {
    symbol: 'NO₂',
    name: 'Nitrogen Dioxide',
    diameterOrFormula: 'Traffic combustion gas',
    primarySources:
      'Diesel and petrol road vehicles, gas stoves, shipping ports, and fossil-fuel power stations.',
    healthImpact:
      'Increases bronchial reactivity, lowers resistance to respiratory infections, and compounds childhood asthma risk.',
    mitigation:
      'Choose walking or cycling corridors set back at least one block from congested arterial highways.',
  },
  so2: {
    symbol: 'SO₂',
    name: 'Sulfur Dioxide',
    diameterOrFormula: 'Industrial sulfur gas',
    primarySources:
      'Coal and heavy-oil combustion, maritime bunker fuel, metal smelting, and volcanic plumes.',
    healthImpact:
      'Causes rapid airway constriction and throat irritation, especially for people with asthma during physical exertion.',
    mitigation:
      'Limit outdoor exposure downwind of heavy industrial corridors during calm weather.',
  },
  co: {
    symbol: 'CO',
    name: 'Carbon Monoxide',
    diameterOrFormula: 'Incomplete combustion gas',
    primarySources:
      'Idling engines in enclosed garages or congested traffic, biomass burning, and unvented heating appliances.',
    healthImpact:
      'Binds to hemoglobin and reduces oxygen transport to vital organs, causing fatigue, headaches, and cardiovascular strain.',
    mitigation:
      'Maintain vehicle exhaust ventilation, avoid idling in garages, and install indoor CO detectors.',
  },
};
