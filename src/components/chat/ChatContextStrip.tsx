import { useState, useEffect } from 'react';
import { formatTimeAgo, getAQIColor, getCPCBScaleCategory } from '../../utils/aqi';
import type { AQIData, UserProfile } from '../../types';

interface ChatContextStripProps {
  aqiData: AQIData;
  profile: UserProfile;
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

/**
 * Quiet context strip summarizing current location, AQI, data freshness, and commute mode.
 */
export function ChatContextStrip({ aqiData, profile }: ChatContextStripProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const aqiNum = Number(aqiData.aqi);
  const recordedTime = aqiData.stationRecordedAt || aqiData.lastUpdated;
  const ageHours = recordedTime ? (nowMs - new Date(recordedTime).getTime()) / 3600000 : 0;
  const isStale = Number.isFinite(ageHours) && ageHours >= 3;
  const freshnessLabel = aqiData.isDemoData
    ? 'Simulated baseline'
    : isStale
      ? `Stale (${Math.floor(ageHours)}h ago)`
      : recordedTime
        ? formatTimeAgo(recordedTime)
        : 'Timestamp unavailable';

  return (
    <div className="px-4 py-2.5 bg-ink-900 border-b border-ink-700 text-caption text-ink-400 flex flex-wrap items-center gap-x-2 gap-y-1 flex-shrink-0">
      <span className="text-ink-100 font-medium">{aqiData.city}</span>
      <span>·</span>
      <span
        className={`font-semibold tabular-nums ${getAQIColor(aqiNum)} ${getAQIBandClass(aqiNum)}`}
      >
        AQI {aqiNum} ({getCPCBScaleCategory(aqiNum)})
      </span>
      <span>·</span>
      <span className="tabular-nums">PM2.5 {aqiData.pm25 ?? '—'} µg/m³</span>
      <span>·</span>
      <span>{profile.commuteMode}</span>
      <span>·</span>
      <span>{freshnessLabel}</span>
    </div>
  );
}
