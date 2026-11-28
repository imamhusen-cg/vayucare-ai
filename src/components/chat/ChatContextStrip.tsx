import { useState, useEffect } from 'react';
import { MapPin, Compass, Clock, AlertTriangle } from 'lucide-react';
import { formatTimeAgo, getAQIBadgeClass, getCPCBScaleCategory } from '../../utils/aqi';
import type { AQIData, UserProfile } from '../../types';

interface ChatContextStripProps {
  aqiData: AQIData;
  profile: UserProfile;
}

/**
 * Displays active CPCB station telemetry, freshness/fallback status, and household flags inside Copilot.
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
  const freshnessLabel = recordedTime ? formatTimeAgo(recordedTime) : 'Timestamp unavailable';

  return (
    <div className="px-4 py-2.5 bg-ink-900/50 border-b border-ink-100/[0.06] flex-shrink-0 space-y-1.5">
      <div className="flex items-center flex-wrap gap-1.5 text-[11px] pb-0.5">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-ink-850 border border-ink-100/[0.08] text-ink-200 whitespace-nowrap">
          <MapPin className="w-3 h-3 text-accent flex-shrink-0" aria-hidden="true" />
          <span className="font-medium text-ink-100">{aqiData.city}</span>
          <span className="text-ink-400 truncate max-w-[140px]">• {aqiData.stationName}</span>
        </span>

        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] font-medium whitespace-nowrap ${getAQIBadgeClass(aqiNum)}`}
        >
          AQI {aqiNum} • {getCPCBScaleCategory(aqiNum)}
        </span>

        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-ink-850 border border-ink-100/[0.08] text-ink-300 font-mono text-[10px] whitespace-nowrap">
          PM2.5: <strong className="text-ink-100">{aqiData.pm25 ?? '—'}</strong> µg/m³
          {aqiData.pm25Estimated ? ' (est.)' : ''}
        </span>

        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-ink-850 border border-ink-100/[0.08] text-ink-300 text-[10px] whitespace-nowrap">
          <Compass className="w-3 h-3 text-accent flex-shrink-0" aria-hidden="true" />
          <span>{profile.commuteMode}</span>
        </span>

        {aqiData.isDemoData ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-[10px] whitespace-nowrap">
            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
            Simulated baseline
          </span>
        ) : (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] whitespace-nowrap ${
              isStale
                ? 'bg-amber-500/15 border-amber-400/30 text-amber-300'
                : 'bg-ink-850 border-ink-100/[0.08] text-ink-400'
            }`}
          >
            <Clock className="w-3 h-3" aria-hidden="true" />
            {isStale ? `Stale (${Math.floor(ageHours)}h ago)` : freshnessLabel}
          </span>
        )}
      </div>

      <div className="flex items-center flex-wrap gap-1 text-[10px] font-mono">
        <span className="text-ink-400 uppercase tracking-wider text-[10px] mr-0.5">Profile:</span>
        {profile.hasKids && (
          <span className="px-1.5 py-0.2 rounded bg-amber-400/10 text-amber-300 border border-amber-400/20 whitespace-nowrap">
            Children (+25% lung factor)
          </span>
        )}
        {profile.hasSenior && (
          <span className="px-1.5 py-0.2 rounded bg-indigo-400/10 text-indigo-300 border border-indigo-400/20 whitespace-nowrap">
            Seniors
          </span>
        )}
        {profile.hasRespiratoryIssues && (
          <span className="px-1.5 py-0.2 rounded bg-rose-400/10 text-rose-300 border border-rose-400/20 whitespace-nowrap">
            Asthma/COPD
          </span>
        )}
        {profile.hasAirPurifier ? (
          <span className="px-1.5 py-0.2 rounded bg-emerald-400/10 text-emerald-300 border border-emerald-400/20 whitespace-nowrap">
            HEPA Purifier Active
          </span>
        ) : (
          <span className="px-1.5 py-0.2 rounded bg-ink-850 text-ink-400 border border-ink-100/[0.06] whitespace-nowrap">
            No Air Purifier
          </span>
        )}
      </div>
    </div>
  );
}
