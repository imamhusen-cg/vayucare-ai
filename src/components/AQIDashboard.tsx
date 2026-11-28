import { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { getAQIColor, getCPCBScaleCategory } from '../utils/aqi';
import { AQIScaleBar } from './dashboard/AQIScaleBar';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

function AQISkeleton() {
  return (
    <section className="space-y-4 py-2" aria-busy="true" aria-label="Loading air quality">
      <div className="h-4 w-44 skeleton-bar" />
      <div className="flex items-baseline gap-3">
        <div className="h-12 w-24 skeleton-bar" />
        <div className="h-5 w-28 skeleton-bar" />
      </div>
      <div className="h-4 w-64 skeleton-bar" />
      <div className="h-2 w-full skeleton-bar" />
      <div className="h-3.5 w-36 skeleton-bar" />
    </section>
  );
}

function getAQIBandClass(aqi: number): string {
  if (!Number.isFinite(aqi)) return 'aqi-band-moderate';
  if (aqi <= 50) return 'aqi-band-good';
  if (aqi <= 100) return 'aqi-band-satisfactory';
  if (aqi <= 200) return 'aqi-band-moderate';
  if (aqi <= 300) return 'aqi-band-poor';
  if (aqi <= 400) return 'aqi-band-very-poor';
  return 'aqi-band-severe';
}

function getHeroAdviceLine(aqi: number, pm25: number | null): string {
  if (aqi <= 100 && pm25 !== null && pm25 > 15) {
    return 'Safe by Indian standard, above WHO guideline.';
  }
  if (aqi <= 50) return 'Clean air for outdoor plans. Best time outside: 12–4 PM.';
  if (aqi <= 100) return 'Fine for most people. Best time outside: 12–4 PM.';
  if (aqi <= 200) return 'Moderate air quality. Limit intense outdoor activity.';
  if (aqi <= 300) return 'Poor air quality. Limit time outside and wear an N95 mask.';
  return 'Severe pollution. Stay indoors and avoid outdoor exertion.';
}

function formatUpdatedTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recently';
    return d.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return 'Recently';
  }
}

export function AQIDashboard() {
  const { aqiData, isLoadingAQI, aqiError, refreshAQI } = useApp();
  const aqi = aqiData ? aqiData.aqi : 0;
  const animatedAQI = useAnimatedNumber(aqi, 350, 0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  if (isLoadingAQI && !aqiData) return <AQISkeleton />;

  if (aqiError && !aqiData) {
    return (
      <section className="surface-card space-y-3" role="alert">
        <p className="text-body font-medium text-ink-100">Unable to load air quality data</p>
        <p className="text-caption text-ink-400">{aqiError}</p>
        <button type="button" onClick={() => refreshAQI(true)} className="btn-primary text-body">
          Retry
        </button>
      </section>
    );
  }

  if (!aqiData) return <AQISkeleton />;

  const cpcbCategory = getCPCBScaleCategory(aqi);
  const aqiBandClass = `${getAQIColor(aqi)} ${getAQIBandClass(aqi)}`;
  const recordedTime = aqiData.stationRecordedAt || aqiData.lastUpdated;
  const ageHours = (nowMs - new Date(recordedTime).getTime()) / 3600000;
  const isStaleReading = Number.isFinite(ageHours) && ageHours >= 3;
  const adviceLine = getHeroAdviceLine(aqi, aqiData.pm25);
  const updatedClock = formatUpdatedTime(recordedTime);

  const metaLine = aqiData.isDemoData
    ? 'Estimated baseline · CPCB offline fallback'
    : isStaleReading
      ? `Updated ${Math.floor(ageHours)}h ago · CPCB (stale)`
      : `Updated ${updatedClock} · CPCB`;

  return (
    <section aria-labelledby="aqi-telemetry-heading" className="space-y-4">
      {isLoadingAQI && aqiData && (
        <div
          role="progressbar"
          aria-label="Updating live air quality telemetry"
          className="h-0.5 w-full bg-ink-800 overflow-hidden rounded-full"
        >
          <div className="h-full bg-accent-ink animate-pulse w-full" />
        </div>
      )}

      {aqiError && (
        <div
          role="status"
          className="surface-card flex items-center justify-between gap-3 py-2.5 px-3.5"
        >
          <span className="text-caption text-ink-300">{aqiError}</span>
          <button
            type="button"
            onClick={() => refreshAQI(true)}
            className="text-caption font-medium text-accent-ink min-h-[44px] px-2 flex-shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <div className="space-y-3">
        <div>
          <h1 id="aqi-telemetry-heading" className="text-body font-medium text-ink-300 break-words">
            {aqiData.stationName || aqiData.city}
          </h1>
          {typeof aqiData.stationDistanceKm === 'number' &&
            (aqiData.stationDistanceKm >= 2 ||
              !aqiData.stationName?.toLowerCase().includes(aqiData.city?.toLowerCase())) && (
              <p className="text-caption text-ink-400">
                Nearest CPCB station to {aqiData.city} · ~{aqiData.stationDistanceKm} km away
              </p>
            )}
        </div>

        <div className="flex items-baseline gap-3 flex-wrap">
          <span className={`text-display font-semibold tabular-nums ${aqiBandClass}`}>
            {animatedAQI}
          </span>
          <span className={`text-body font-semibold ${aqiBandClass}`}>{cpcbCategory}</span>
        </div>

        <p className="text-body text-ink-200">{adviceLine}</p>

        <AQIScaleBar aqi={aqi} category={cpcbCategory} />

        <p className="text-caption text-ink-400">{metaLine}</p>
      </div>
    </section>
  );
}
