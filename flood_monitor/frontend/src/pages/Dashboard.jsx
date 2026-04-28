import { useQuery } from '@tanstack/react-query';
import { getLatestReading, getTrend, getReadingHistory, getRateOfRise } from '../api/readings';
import { getActiveAlerts } from '../api/alerts';
import { getSummary } from '../api/analytics';
import { getWeather } from '../api/weather';
import { WaterLevelChart } from '../components/dashboard/WaterLevelChart';
import { LiveCameraFeed } from '../components/dashboard/LiveCameraFeed';
import { SirenAlert } from '../components/dashboard/SirenAlert';
import { FloodBadge } from '../components/ui/Badge';
import { formatDateTime, formatTime, getFloodConfig } from '../utils/floodUtils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

const CAMERA_ID = 'd86adafa-e5af-4f83-bf5f-4c7181bc1e83';
const MAX_LEVEL = 7.5;

const LEVEL_SCALE = [
  { label: 'Normal',     min: 0,   max: 3.1, color: '#22c55e' },
  { label: 'Monitor',    min: 3.1, max: 4.1, color: '#f59e0b' },
  { label: 'Alert',      min: 4.1, max: 5.1, color: '#f97316' },
  { label: 'Evacuation', min: 5.1, max: 6.1, color: '#ef4444' },
  { label: 'Critical',   min: 6.1, max: 7.5, color: '#7c3aed' },
];

function WaterLevelScale({ waterLevel = 0 }) {
  const wl  = parseFloat(waterLevel || 0);
  const pct = Math.min((wl / MAX_LEVEL) * 100, 100);

  const currentSeg = LEVEL_SCALE.find(s => wl >= s.min && wl < s.max)
    || LEVEL_SCALE[LEVEL_SCALE.length - 1];

  return (
    <div>
      <div className="relative mb-1 h-6">
        <div
          className="absolute flex flex-col items-center"
          style={{ left: `${Math.min(pct, 97)}%`, transform: 'translateX(-50%)' }}>
          <div className="w-0.5 h-4 bg-white opacity-80" />
          <span
            className="text-xs font-semibold px-1.5 py-0.5 rounded whitespace-nowrap mt-0.5"
            style={{ backgroundColor: currentSeg.color, color: '#fff', fontSize: '10px' }}>
            {wl.toFixed(2)}m
          </span>
        </div>
      </div>

      <div className="flex h-3 rounded-full overflow-hidden">
        {LEVEL_SCALE.map(seg => (
          <div
            key={seg.label}
            style={{
              width:           `${((seg.max - seg.min) / MAX_LEVEL) * 100}%`,
              backgroundColor: seg.color,
              opacity:         wl >= seg.min ? 1 : 0.3,
            }}
          />
        ))}
      </div>

      <div className="flex mt-3 gap-2">
        {LEVEL_SCALE.map(seg => {
          const isActive = wl >= seg.min && wl < seg.max;
          return (
            <div
              key={seg.label}
              className="flex-1 rounded-lg p-2 text-center border transition-all"
              style={{
                borderColor:     isActive ? seg.color : 'transparent',
                backgroundColor: isActive ? seg.color + '18' : 'var(--color-background-secondary)',
              }}>
              <div
                className="w-2 h-2 rounded-full mx-auto mb-1.5"
                style={{ backgroundColor: seg.color }}
              />
              <div
                className="text-xs font-medium"
                style={{ color: isActive ? seg.color : 'var(--color-text-secondary)', fontSize: '10px' }}>
                {seg.label}
              </div>
              <div className="text-gray-500 mt-0.5" style={{ fontSize: '9px' }}>
                {seg.min}–{seg.max}m
              </div>
              {isActive && (
                <div
                  className="text-xs font-bold mt-1 rounded px-1"
                  style={{ color: seg.color, fontSize: '9px' }}>
                  CURRENT
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeatherCard({ weather }) {
  if (!weather) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
          Weather — Lumban, Laguna
        </div>
        <div className="flex items-center justify-center h-32 text-slate-600 text-sm">
          Loading weather data...
        </div>
      </div>
    );
  }

  const ICON_MAP = {
    'Sunny': '☀️', 'Clear': '🌙', 'Partly cloudy': '⛅', 'Cloudy': '☁️',
    'Overcast': '☁️', 'Mist': '🌫️', 'Fog': '🌫️',
    'Light rain': '🌦️', 'Moderate rain': '🌧️', 'Heavy rain': '⛈️',
    'Thundery outbreaks': '⛈️', 'Patchy rain': '🌦️',
  };

  const icon = Object.entries(ICON_MAP).find(([k]) =>
    weather.description?.toLowerCase().includes(k.toLowerCase())
  )?.[1] || '🌤️';

  const uvLabel = weather.uv <= 2 ? 'Low'
    : weather.uv <= 5 ? 'Moderate'
    : weather.uv <= 7 ? 'High'
    : 'Very High';

  const weatherItems = [
    { icon: '💧', value: `${weather.humidity}%`,      label: 'Humidity' },
    { icon: '🌧',  value: `${weather.rain} mm`,        label: 'Rainfall' },
    { icon: '💨', value: `${weather.wind} kph`,        label: 'Wind Speed' },
    { icon: '🌡',  value: `UV ${weather.uv} · ${uvLabel}`, label: 'UV Index' },
  ];

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
      <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
        Weather — Lumban, Laguna
      </div>

      <div className="flex items-center gap-4 pb-4 mb-4 border-b border-slate-700">
        <span style={{ fontSize: 40 }}>{icon}</span>
        <div>
          <div className="text-4xl font-semibold text-white">{weather.temp}°C</div>
          <div className="text-sm text-slate-400 mt-1">
            {weather.description} · Feels {weather.feels_like}°C
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {weatherItems.map(item => (
          <div
            key={item.label}
            className="bg-slate-900 rounded-xl p-3 flex items-center gap-3">
            <span style={{ fontSize: 20, width: 24, textAlign: 'center' }}>{item.icon}</span>
            <div>
              <div className="text-sm font-medium text-white">{item.value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{item.label}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: reading } = useQuery({
    queryKey:       ['latest-reading'],
    queryFn:        () => getLatestReading(CAMERA_ID),
    refetchInterval: 30000,
  });

  const { data: trend } = useQuery({
    queryKey:       ['trend'],
    queryFn:        () => getTrend(CAMERA_ID),
    refetchInterval: 30000,
  });

  const { data: rate } = useQuery({
    queryKey:       ['rate-of-rise'],
    queryFn:        () => getRateOfRise(CAMERA_ID),
    refetchInterval: 60000,
  });

  const { data: alerts = [] } = useQuery({
    queryKey:       ['active-alerts'],
    queryFn:        getActiveAlerts,
    refetchInterval: 15000,
  });

  const { data: summary } = useQuery({
    queryKey:       ['summary'],
    queryFn:        getSummary,
    refetchInterval: 60000,
  });

  const { data: historyData } = useQuery({
    queryKey:       ['history', CAMERA_ID],
    queryFn:        () => getReadingHistory(CAMERA_ID, { limit: 48 }),
    refetchInterval: 60000,
  });

  const { data: weather } = useQuery({
    queryKey:       ['weather'],
    queryFn:        getWeather,
    refetchInterval: 300000,
    retry:          1,
  });

  const level    = reading?.flood_level || 'NORMAL';
  const config   = getFloodConfig(level);
  const wl       = parseFloat(reading?.water_level_m || 0);
  const activeAlert = alerts[0];

  const rateVal   = rate?.rate_per_hour || 0;
  const rateSign  = rateVal > 0 ? '+' : '';
  const rateTrend = rate?.trend || 'STABLE';
  const rateColor = rateTrend === 'RISING' ? 'text-red-400'
    : rateTrend === 'FALLING' ? 'text-green-400'
    : 'text-slate-400';

  const TrendIcon = trend?.trend === 'RISING'
    ? TrendingUp
    : trend?.trend === 'FALLING'
    ? TrendingDown
    : Minus;

  const trendColor = trend?.trend === 'RISING' ? 'text-red-400'
    : trend?.trend === 'FALLING' ? 'text-green-400'
    : 'text-slate-400';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            Pagsanjan–Lumban River — Real-time Monitoring
          </p>
        </div>
        <div className="text-xs text-slate-500">
          Last update: {formatDateTime(reading?.captured_at)}
        </div>
      </div>

      {activeAlert && <SirenAlert level={activeAlert.flood_level} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        <div
          className="rounded-2xl p-5 border-2 flex flex-col justify-between"
          style={{
            borderColor:     config.color,
            backgroundColor: config.color + '12',
          }}>
          <div>
            <div className="flex items-center gap-2 mb-3">
              {activeAlert && (
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 blink inline-block" />
              )}
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Flood Status
              </span>
            </div>
            <div className="text-3xl font-bold mb-2" style={{ color: config.color }}>
              {config.label}
            </div>
            {activeAlert && (
              <div className="text-xs text-red-400 font-medium mt-1">
                ⚠ Siren Active — Alerts Dispatched
              </div>
            )}
          </div>
          <div className="mt-4 text-xs text-slate-500">
            📍 Lumban Bridge · CAM-LUMBAN-01
          </div>
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Water Level
            </span>
            <span className="text-xs text-slate-500">{formatTime(reading?.captured_at)}</span>
          </div>
          <div
            className="text-6xl font-bold mb-3"
            style={{ color: config.color }}>
            {wl.toFixed(2)}m
          </div>
          <div className="flex items-center gap-2 mb-3">
            <TrendIcon size={15} className={trendColor} />
            <span className={`text-sm font-medium ${trendColor}`}>
              {trend?.trend || 'STABLE'}
            </span>
            {trend?.delta_m != null && (
              <span className="text-xs text-slate-500">
                ({trend.delta_m > 0 ? '+' : ''}{trend.delta_m?.toFixed(3)}m)
              </span>
            )}
          </div>
          <div className="text-xs text-slate-500">
            Confidence: {reading?.confidence != null
              ? `${(reading.confidence * 100).toFixed(0)}%`
              : '--'}
          </div>
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
            Quick Stats
          </div>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div className="bg-slate-900 rounded-xl p-3">
              <div className={`text-2xl font-bold ${rateColor}`}>
                {rateSign}{rateVal.toFixed(2)}
                <span className="text-sm font-normal ml-1">m/hr</span>
              </div>
              <div className="text-xs text-slate-500 mt-1">Rate of Rise</div>
            </div>
            <div className="bg-slate-900 rounded-xl p-3">
              <div className={`text-2xl font-bold ${alerts.length > 0 ? 'text-red-400' : 'text-green-400'}`}>
                {alerts.length}
              </div>
              <div className="text-xs text-slate-500 mt-1">Active Alerts</div>
            </div>
          </div>
          <div className="bg-slate-900 rounded-xl p-3 flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-white">
                {summary?.sos?.pending || 0} Pending SOS
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {summary?.sos?.total || 0} total requests
              </div>
            </div>
            <span className="text-2xl">🆘</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-slate-800 border border-slate-700 rounded-2xl p-5">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-5">
            River Level Scale
          </div>
          <WaterLevelScale waterLevel={reading?.water_level_m} />
        </div>

        <WeatherCard weather={weather} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <LiveCameraFeed cameraId={CAMERA_ID} />
        <WaterLevelChart data={historyData?.data || []} />
      </div>

      {alerts.length > 0 && (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
            Active Alerts
          </h3>
          <div className="space-y-3">
            {alerts.map(alert => {
              const acfg = getFloodConfig(alert.flood_level);
              return (
                <div
                  key={alert.id}
                  className="flex items-center justify-between p-4 rounded-xl border"
                  style={{
                    backgroundColor: acfg.color + '10',
                    borderColor:     acfg.color + '40',
                  }}>
                  <div className="flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full blink" style={{ backgroundColor: acfg.color }} />
                    <div>
                      <div className="text-sm font-medium text-white">{alert.location_name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {alert.barangay_name} · {formatDateTime(alert.triggered_at)}
                        {alert.siren_active && (
                          <span className="ml-2 text-red-400">🔊 Siren</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <FloodBadge level={alert.flood_level} size="sm" />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}