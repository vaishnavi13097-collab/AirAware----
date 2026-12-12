import { useMemo, useState } from 'react';
import { Clock, TrendingDown, TrendingUp } from 'lucide-react';
import type { AirAwareSnapshot, MonitoredLocation } from '../types/airQuality';
import {
  classifyUsAqi,
  extractAqiPair,
  findOptimalAndPeakWindows,
  formatPollutantCode,
  summarizeDailyForecast,
} from '../utils/airQualityAnalytics';

interface ForecastViewProps {
  activeLocation: MonitoredLocation;
  snapshot: AirAwareSnapshot | null;
  isLoading: boolean;
}

type HorizonHours = 24 | 48 | 96;
type ScaleMode = 'us_aqi' | 'uaqi';

function formatHourShort(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleTimeString([], { hour: 'numeric', hour12: true });
}

function formatDayHour(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString([], {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatAxisTick(iso: string, includeWeekday: boolean): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  if (!includeWeekday) {
    return dt.toLocaleTimeString([], { hour: 'numeric', hour12: true });
  }
  const day = dt.toLocaleDateString([], { weekday: 'short' });
  const hr = dt.toLocaleTimeString([], { hour: 'numeric', hour12: true }).replace(' ', '').toLowerCase();
  return `${day} ${hr}`;
}

export function ForecastView({
  activeLocation,
  snapshot,
  isLoading,
}: ForecastViewProps) {
  const [horizon, setHorizon] = useState<HorizonHours>(48);
  const [scale, setScale] = useState<ScaleMode>('us_aqi');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const forecastPoints = snapshot?.forecast ?? [];
  const historyPoints = snapshot?.history ?? [];

  const visibleForecast = useMemo(
    () => forecastPoints.slice(0, horizon),
    [forecastPoints, horizon]
  );

  const chartSeries = useMemo(() => {
    return visibleForecast.map((pt) => {
      const pair = extractAqiPair(pt.indexes);
      return {
        dateTime: pt.dateTime,
        usAqi: pair.usAqi,
        uaqi: pair.uaqi,
        value: scale === 'us_aqi' ? pair.usAqi : pair.uaqi,
        dominantPollutant: pair.dominantPollutant,
        classification: classifyUsAqi(pair.usAqi),
      };
    });
  }, [visibleForecast, scale]);

  const { bestWindow, peakWindow } = useMemo(
    () => findOptimalAndPeakWindows(visibleForecast, 3),
    [visibleForecast]
  );

  const dailySummaries = useMemo(
    () => summarizeDailyForecast(forecastPoints),
    [forecastPoints]
  );

  const historyStats = useMemo(() => {
    if (!historyPoints.length) return null;
    const values = historyPoints.map((pt) => extractAqiPair(pt.indexes).usAqi);
    const avg = Math.round(values.reduce((acc, v) => acc + v, 0) / values.length);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return { avg, min, max, count: values.length };
  }, [historyPoints]);

  // Full-width SVG chart geometry (matches 1216px desktop card width cleanly)
  const svgWidth = 1120;
  const svgHeight = 260;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 36;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const maxY = useMemo(() => {
    if (scale === 'uaqi') return 100;
    const peakVal = chartSeries.reduce((m, p) => Math.max(m, p.value), 50);
    return Math.max(100, Math.ceil((peakVal + 20) / 50) * 50);
  }, [chartSeries, scale]);

  const coords = useMemo(() => {
    if (chartSeries.length === 0) return [];
    const denom = Math.max(1, chartSeries.length - 1);
    return chartSeries.map((pt, i) => {
      const x = padLeft + (i / denom) * plotW;
      const y = padTop + plotH - (Math.min(maxY, pt.value) / maxY) * plotH;
      return { x, y, ...pt };
    });
  }, [chartSeries, maxY, plotW, plotH]);

  const linePath = useMemo(() => {
    if (!coords.length) return '';
    return coords
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
  }, [coords]);

  const areaPath = useMemo(() => {
    if (!coords.length) return '';
    const first = coords[0];
    const last = coords[coords.length - 1];
    const baseY = (padTop + plotH).toFixed(1);
    return `${linePath} L ${last.x.toFixed(1)} ${baseY} L ${first.x.toFixed(1)} ${baseY} Z`;
  }, [coords, linePath, plotH]);

  const activePoint =
    selectedIndex !== null && coords[selectedIndex]
      ? coords[selectedIndex]
      : coords[0] ?? null;

  const yTicks =
    scale === 'uaqi'
      ? [0, 25, 50, 75, 100]
      : [0, Math.round(maxY * 0.25), Math.round(maxY * 0.5), Math.round(maxY * 0.75), maxY];

  const moderateThresholdY =
    scale === 'us_aqi' && maxY >= 50
      ? padTop + plotH - (50 / maxY) * plotH
      : null;

  return (
    <div className="space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Air Quality Forecast — {activeLocation.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Hourly pollution predictions and optimal outdoor scheduling windows up to 4 days ahead.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Forecast horizon"
            className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1"
          >
            {([24, 48, 96] as HorizonHours[]).map((hrs) => (
              <button
                key={hrs}
                type="button"
                onClick={() => {
                  setHorizon(hrs);
                  setSelectedIndex(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  horizon === hrs
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {hrs} Hours
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Index scale"
            className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1"
          >
            <button
              type="button"
              onClick={() => setScale('us_aqi')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                scale === 'us_aqi'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              US AQI
            </button>
            <button
              type="button"
              onClick={() => setScale('uaqi')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                scale === 'uaqi'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Universal AQI
            </button>
          </div>
        </div>
      </div>

      {/* Optimal Clean-Air Window & Peak Warning Strip */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
            <span>Best Outdoor Window</span>
            <TrendingDown className="h-4 w-4" aria-hidden="true" />
          </div>
          {bestWindow ? (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                  {bestWindow.avgUsAqi}
                </span>
                <span className="text-xs font-medium text-slate-500">US AQI avg</span>
              </div>
              <p className="mt-1.5 text-xs font-medium text-slate-800">
                {formatDayHour(bestWindow.startTime)} – {formatHourShort(bestWindow.endTime)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Cleanest {bestWindow.hoursCount}-hour window for outdoor exercise or home ventilation.
              </p>
            </>
          ) : (
            <p className="mt-3 text-xs text-slate-500">Forecast loading...</p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700">
            <span>Peak Pollution Window</span>
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
          </div>
          {peakWindow ? (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                  {peakWindow.avgUsAqi}
                </span>
                <span className="text-xs font-medium text-slate-500">US AQI avg</span>
              </div>
              <p className="mt-1.5 text-xs font-medium text-slate-800">
                {formatDayHour(peakWindow.startTime)} – {formatHourShort(peakWindow.endTime)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Driven primarily by {formatPollutantCode(peakWindow.dominantPollutant)}. Plan indoor alternatives.
              </p>
            </>
          ) : (
            <p className="mt-3 text-xs text-slate-500">Forecast loading...</p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Past 24-Hour Baseline</span>
            <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          {historyStats ? (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                  {historyStats.avg}
                </span>
                <span className="text-xs font-medium text-slate-500">US AQI 24h avg</span>
              </div>
              <p className="mt-1.5 font-mono text-xs text-slate-700 tabular-nums">
                Range: {historyStats.min} – {historyStats.max} US AQI
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Observed across the last {historyStats.count} hourly station intervals.
              </p>
            </>
          ) : (
            <p className="mt-3 text-xs text-slate-500">Historical trend unavailable for this point.</p>
          )}
        </section>
      </div>

      {/* Main Precision Interactive SVG Forecast Chart */}
      <section
        aria-label="Hourly air quality forecast chart"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Hourly Trajectory ({visibleForecast.length} Hours)
            </h2>
            <p className="text-xs text-slate-500">
              Move pointer or tap along the curve to inspect exact hourly AQI and dominant species
            </p>
          </div>

          {activePoint && (
            <div
              data-testid="forecast-inspect-readout"
              className="flex flex-wrap items-center gap-3 text-xs"
            >
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatDayHour(activePoint.dateTime)}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono font-semibold text-blue-700 tabular-nums">
                {scale === 'us_aqi'
                  ? `US AQI ${activePoint.usAqi}`
                  : `UAQI ${activePoint.uaqi}`}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className={`font-semibold ${activePoint.classification.textColorClass}`}>
                {activePoint.classification.shortLabel}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono text-slate-600">
                {formatPollutantCode(activePoint.dominantPollutant)}
              </span>
            </div>
          )}
        </div>

        {isLoading && coords.length === 0 ? (
          <div className="mt-4 h-[260px] animate-pulse rounded-lg bg-slate-50" />
        ) : coords.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Hourly forecast records are unavailable for this location.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="h-[260px] w-full min-w-[680px] select-none"
              role="img"
              aria-label={`Hourly ${scale === 'us_aqi' ? 'US AQI' : 'Universal AQI'} forecast graph`}
            >
              <defs>
                <linearGradient id="airawareAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563EB" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal calibration gridlines */}
              {yTicks.map((tick) => {
                const y = padTop + plotH - (tick / maxY) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgWidth - padRight}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 font-mono text-[11px]"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Good / Moderate threshold guide line */}
              {moderateThresholdY !== null && (
                <g>
                  <line
                    x1={padLeft}
                    y1={moderateThresholdY}
                    x2={svgWidth - padRight}
                    y2={moderateThresholdY}
                    stroke="#16A34A"
                    strokeOpacity="0.35"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  <text
                    x={svgWidth - padRight}
                    y={moderateThresholdY - 5}
                    textAnchor="end"
                    className="fill-emerald-700 font-mono text-[10px]"
                  >
                    Good threshold (50)
                  </text>
                </g>
              )}

              {/* Area & primary forecast curve */}
              <path d={areaPath} fill="url(#airawareAreaGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="2.25"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Active crosshair & point */}
              {activePoint && (
                <g>
                  <line
                    x1={activePoint.x}
                    y1={padTop}
                    x2={activePoint.x}
                    y2={padTop + plotH}
                    stroke="#94A3B8"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="5"
                    fill="#1D4ED8"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              )}

              {/* X-axis timestamps (evenly spaced without overlap) */}
              {Array.from({ length: Math.min(8, coords.length) }, (_, tickIdx) => {
                const count = Math.min(8, coords.length);
                const dataIdx =
                  count <= 1
                    ? 0
                    : Math.round((tickIdx / (count - 1)) * (coords.length - 1));
                const pt = coords[dataIdx];
                if (!pt) return null;
                return (
                  <text
                    key={`${tickIdx}-${pt.dateTime}`}
                    x={pt.x}
                    y={svgHeight - 10}
                    textAnchor={
                      tickIdx === 0
                        ? 'start'
                        : tickIdx === count - 1
                          ? 'end'
                          : 'middle'
                    }
                    className="fill-slate-500 font-mono text-[11px]"
                  >
                    {formatAxisTick(pt.dateTime, horizon > 24)}
                  </text>
                );
              })}

              {/* Interactive scrub hit zones */}
              {coords.map((pt, idx) => {
                const sliceW = plotW / Math.max(1, coords.length);
                return (
                  <rect
                    key={`hit-${pt.dateTime}`}
                    x={pt.x - sliceW / 2}
                    y={padTop}
                    width={sliceW}
                    height={plotH}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => setSelectedIndex(idx)}
                  />
                );
              })}
            </svg>
          </div>
        )}
      </section>

      {/* 4-Day Daily Outlook Grid */}
      <section aria-label="Multi-day air quality outlook" className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          4-Day Daily Outlook
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {dailySummaries.map((day) => {
            const cls = classifyUsAqi(day.avgUsAqi);
            const barWidth = Math.min(100, Math.max(10, (day.maxUsAqi / 250) * 100));
            return (
              <div
                key={day.dateKey}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {day.label}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    {formatPollutantCode(day.dominantPollutant)}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {day.avgUsAqi}
                  </span>
                  <span className="text-xs text-slate-500">avg US AQI</span>
                </div>

                <div className={`mt-1 text-xs font-semibold ${cls.textColorClass}`}>
                  {cls.shortLabel}
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${cls.barColorClass}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <div className="flex justify-between font-mono text-[11px] text-slate-500 tabular-nums">
                    <span>Low {day.minUsAqi}</span>
                    <span>Peak {day.maxUsAqi}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
