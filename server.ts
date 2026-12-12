import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 min in-memory session dedup cache
const TILE_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_TILE_CACHE = 180;

const ALLOWED_HEATMAP_TYPES = new Set([
  'US_AQI',
  'UAQI_RED_GREEN',
  'UAQI_INDIGO_PERSIAN',
  'PM25_INDIGO_PERSIAN',
]);

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const snapshotCache = new Map<string, CacheEntry<unknown>>();
const tileCache = new Map<string, CacheEntry<Buffer>>();

function getApiKey(): string {
  return process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
}

function isQuotaError(status: number, bodyText: string): boolean {
  if (status === 429) return true;
  const lower = bodyText.toLowerCase();
  return (
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('over_query_limit')
  );
}

function parseCoordinate(value: unknown, min: number, max: number): number | null {
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function getNextUtcHourIso(offsetHours = 1): string {
  const now = new Date();
  now.setUTCMinutes(0, 0, 0);
  now.setUTCHours(now.getUTCHours() + offsetHours);
  return now.toISOString();
}

async function fetchJsonWithQuotaCheck(
  url: string,
  init: RequestInit
): Promise<{ ok: true; data: any } | { ok: false; status: number; quotaExceeded: boolean; message: string }> {
  const response = await fetch(url, init);
  const text = await response.text();
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      quotaExceeded: isQuotaError(response.status, text),
      message: text.slice(0, 300),
    };
  }
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      status: 502,
      quotaExceeded: false,
      message: 'Malformed upstream JSON response',
    };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  /**
   * Unified AirAware telemetry endpoint:
   * Proxies Google Maps Platform Air Quality API (currentConditions, 96h forecast, 24h history)
   * and Weather API (currentConditions) with 15-minute coordinate caching to conserve quota.
   */
  app.get('/api/air-quality/snapshot', async (req, res) => {
    const lat = parseCoordinate(req.query.lat, -90, 90);
    const lng = parseCoordinate(req.query.lng, -180, 180);

    if (lat === null || lng === null) {
      res.status(400).json({ error: 'Valid lat (-90..90) and lng (-180..180) query parameters are required.' });
      return;
    }

    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: 'Google Maps API key is not configured on the server.',
        missingKey: true,
      });
      return;
    }

    const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    const forceRefresh = req.query.refresh === '1';
    const cached = snapshotCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    const headers = {
      'Content-Type': 'application/json',
      'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
    };

    const currentUrl = `https://airquality.googleapis.com/v1/currentConditions:lookup?key=${encodeURIComponent(apiKey)}`;
    const forecastUrl = `https://airquality.googleapis.com/v1/forecast:lookup?key=${encodeURIComponent(apiKey)}`;
    const historyUrl = `https://airquality.googleapis.com/v1/history:lookup?key=${encodeURIComponent(apiKey)}`;
    const weatherUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
    weatherUrl.searchParams.set('key', apiKey);
    weatherUrl.searchParams.set('location.latitude', String(lat));
    weatherUrl.searchParams.set('location.longitude', String(lng));
    weatherUrl.searchParams.set('unitsSystem', 'METRIC');

    const startTime = getNextUtcHourIso(1);
    const endTime = getNextUtcHourIso(91);

    try {
      const [currentRes, forecastRes, historyRes, weatherRes] = await Promise.all([
        fetchJsonWithQuotaCheck(currentUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            universalAqi: true,
            location: { latitude: lat, longitude: lng },
            extraComputations: [
              'HEALTH_RECOMMENDATIONS',
              'DOMINANT_POLLUTANT_CONCENTRATION',
              'POLLUTANT_CONCENTRATION',
              'LOCAL_AQI',
              'POLLUTANT_ADDITIONAL_INFO',
            ],
            languageCode: 'en',
          }),
        }),
        fetchJsonWithQuotaCheck(forecastUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            universalAqi: true,
            location: { latitude: lat, longitude: lng },
            period: { startTime, endTime },
            pageSize: 96,
            extraComputations: ['LOCAL_AQI', 'DOMINANT_POLLUTANT_CONCENTRATION'],
            languageCode: 'en',
          }),
        }),
        fetchJsonWithQuotaCheck(historyUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            hours: 24,
            pageSize: 24,
            universalAqi: true,
            location: { latitude: lat, longitude: lng },
            extraComputations: ['LOCAL_AQI'],
            languageCode: 'en',
          }),
        }),
        fetchJsonWithQuotaCheck(weatherUrl.toString(), {
          method: 'GET',
          headers: {
            'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          },
        }),
      ]);

      const anyQuota =
        (!currentRes.ok && currentRes.quotaExceeded) ||
        (!forecastRes.ok && forecastRes.quotaExceeded) ||
        (!historyRes.ok && historyRes.quotaExceeded) ||
        (!weatherRes.ok && weatherRes.quotaExceeded);

      if (anyQuota) {
        res.status(429).json({
          quotaExceeded: true,
          error: 'Google Maps Platform API quota reached.',
        });
        return;
      }

      if (!currentRes.ok) {
        res.status(currentRes.status >= 400 && currentRes.status < 600 ? currentRes.status : 502).json({
          error: 'Air Quality data is unavailable for these coordinates.',
          detail: currentRes.message,
        });
        return;
      }

      const forecastPoints = forecastRes.ok && Array.isArray(forecastRes.data?.hourlyForecasts)
        ? forecastRes.data.hourlyForecasts
        : [];
      const historyPoints = historyRes.ok && Array.isArray(historyRes.data?.hoursInfo)
        ? [...historyRes.data.hoursInfo].reverse()
        : [];

      const payload = {
        location: { lat, lng },
        fetchedAt: new Date().toISOString(),
        source: 'live' as const,
        current: currentRes.data,
        forecast: forecastPoints,
        history: historyPoints,
        weather: weatherRes.ok ? weatherRes.data : null,
      };

      snapshotCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        data: payload,
      });

      res.json(payload);
    } catch (err) {
      console.error('AirAware upstream proxy error:', err);
      res.status(502).json({ error: 'Unable to reach Google Air Quality services.' });
    }
  });

  /**
   * Air Quality Heatmap Tile Proxy
   * Fetches 256x256 PNG overlay tiles with required solution ID header and short-term cache.
   */
  app.get('/api/heatmap/:mapType/:z/:x/:y', async (req, res) => {
    const mapType = String(req.params.mapType || '');
    const z = Number.parseInt(req.params.z, 10);
    const x = Number.parseInt(req.params.x, 10);
    const y = Number.parseInt(req.params.y, 10);

    if (!ALLOWED_HEATMAP_TYPES.has(mapType)) {
      res.status(400).send('Invalid heatmap layer type');
      return;
    }

    if (!Number.isInteger(z) || z < 0 || z > 16) {
      res.status(400).send('Invalid zoom level');
      return;
    }

    const maxCoord = 1 << z;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= maxCoord || y < 0 || y >= maxCoord) {
      res.status(400).send('Invalid tile coordinates');
      return;
    }

    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(503).send('API key unavailable');
      return;
    }

    const tileKey = `${mapType}/${z}/${x}/${y}`;
    const cached = tileCache.get(tileKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=900');
      res.send(cached.data);
      return;
    }

    try {
      const upstreamUrl = `https://airquality.googleapis.com/v1/mapTypes/${encodeURIComponent(mapType)}/heatmapTiles/${z}/${x}/${y}?key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(upstreamUrl, {
        method: 'GET',
        headers: {
          'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
        },
      });

      if (!upstream.ok) {
        const errText = await upstream.text();
        if (isQuotaError(upstream.status, errText)) {
          res.status(429).json({ quotaExceeded: true });
          return;
        }
        res.status(upstream.status).send('Tile unavailable');
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      if (tileCache.size >= MAX_TILE_CACHE) {
        const oldestKey = tileCache.keys().next().value;
        if (oldestKey) tileCache.delete(oldestKey);
      }
      tileCache.set(tileKey, { expiresAt: Date.now() + TILE_CACHE_TTL_MS, data: buf });

      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=900');
      res.send(buf);
    } catch {
      res.status(502).send('Failed to retrieve heatmap tile');
    }
  });

  /**
   * Direct ZIP download endpoint for AirAware source archive (< 100 files, no secrets or node_modules).
   */
  app.get('/api/download-zip', (_req, res) => {
    const zipPath = path.resolve(__dirname, 'airaware.zip');
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'Archive not found.' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.download(zipPath, 'airaware.zip');
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AirAware server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AirAware server:', err);
  process.exit(1);
});
