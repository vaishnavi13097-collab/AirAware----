# AirAware

Smart air quality monitoring, 96-hour pollution forecasting, contributing factor analysis, and personalized health risk advisories.

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set your Google Maps Platform API key:
   ```bash
   cp .env.example .env
   ```
   Enable **Maps JavaScript API**, **Places API (New)**, **Air Quality API**, and **Weather API** on your Google Cloud project, and set `VITE_GOOGLE_MAPS_API_KEY` in `.env`.
3. Run the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## Scripts

- `npm run dev` — Start Express + Vite dev server on port 3000
- `npm run build` — Build production client bundle to `dist/`
- `npm run lint` — TypeScript typecheck (`tsc --noEmit`)
- `npx tsx --test src/utils/airQualityAnalytics.test.ts` — Run unit tests
