import { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { GuidanceSkeleton } from './GuidanceSkeleton';
import type { TimeWindow } from '../../types';

function extractBullets(window: TimeWindow): string[] {
  const candidates =
    window.actions && window.actions.length > 0
      ? window.actions
      : window.recommendation
        ? [window.recommendation]
        : [];
  return candidates.slice(0, 2);
}

/**
 * Consolidated daily guidance: displays Morning, Midday, and Evening time windows once each
 * with at most 2 concise bullets, plus a collapsible section for Indoor AQ & Longer-term steps.
 */
export function DailyGuidanceSection() {
  const { guidanceData, isLoadingGuidance, guidanceError, aqiData, profile, refreshAQI } = useApp();
  const [careOpen, setCareOpen] = useState(false);

  if (isLoadingGuidance && !guidanceData) {
    return <GuidanceSkeleton message="Loading daily routine guidance..." cardCount={3} />;
  }

  if (guidanceError && !guidanceData) {
    return (
      <section className="surface-card space-y-2" role="alert">
        <p className="text-body text-ink-200">{guidanceError}</p>
        <button type="button" onClick={() => refreshAQI(true)} className="btn-secondary text-body">
          Retry
        </button>
      </section>
    );
  }

  if (!guidanceData) {
    return <GuidanceSkeleton cardCount={3} />;
  }

  const r = guidanceData.routinePlanner;
  const iaq = guidanceData.indoorAQ;
  const aqiNum = aqiData ? Number(aqiData.aqi) : 120;
  const isEveningWarning = aqiNum > 100;

  const windows: {
    id: string;
    title: string;
    time: string;
    bullets: string[];
    showWarning?: boolean;
  }[] = [
    {
      id: 'morning',
      title: 'Morning',
      time: r.morning.timeWindow,
      bullets: extractBullets(r.morning),
    },
    {
      id: 'midday',
      title: 'Midday',
      time: r.afternoon.timeWindow,
      bullets: extractBullets(r.afternoon),
    },
    {
      id: 'evening',
      title: isEveningWarning ? 'Evening caution' : 'Evening',
      time: r.evening.timeWindow,
      bullets: extractBullets(r.evening),
      showWarning: isEveningWarning,
    },
  ];

  const activeAlerts = [
    guidanceData.vulnerableGroupAlerts.children
      ? `Children: ${guidanceData.vulnerableGroupAlerts.children}`
      : null,
    guidanceData.vulnerableGroupAlerts.seniors
      ? `Seniors: ${guidanceData.vulnerableGroupAlerts.seniors}`
      : null,
    guidanceData.vulnerableGroupAlerts.respiratory
      ? `Respiratory: ${guidanceData.vulnerableGroupAlerts.respiratory}`
      : null,
  ].filter(Boolean) as string[];

  return (
    <section
      aria-labelledby="daily-guidance-heading"
      className="border-t border-ink-700 pt-4 space-y-4"
    >
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 id="daily-guidance-heading" className="text-body font-semibold text-ink-100">
            Daily routine
          </h3>
          {isLoadingGuidance && <span className="text-caption text-ink-400">Updating...</span>}
        </div>
        <p className="text-caption text-ink-400">{guidanceData.summary.headline}</p>
      </div>

      <div className="surface-card divide-y divide-ink-700 py-1 px-4">
        {windows.map((win) => (
          <div key={win.id} className="py-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-body font-medium text-ink-100 flex items-center gap-1.5">
                {win.showWarning && (
                  <AlertTriangle
                    className="w-4 h-4 text-[#eab308] flex-shrink-0"
                    aria-hidden="true"
                  />
                )}
                {win.title}
              </span>
              <span className="text-caption text-ink-400">{win.time}</span>
            </div>
            <ul className="space-y-1 text-caption text-ink-300 list-disc pl-4">
              {win.bullets.map((b, idx) => (
                <li key={idx}>{b}</li>
              ))}
            </ul>
          </div>
        ))}

        {r.commuteAdvice && (
          <div className="py-3 space-y-1">
            <span className="text-body font-medium text-ink-100">
              Commute ({profile.commuteMode})
            </span>
            <p className="text-caption text-ink-300">{r.commuteAdvice}</p>
          </div>
        )}

        {activeAlerts.length > 0 && (
          <div className="py-3 space-y-1">
            <span className="text-body font-medium text-ink-100">Household care</span>
            <ul className="space-y-1 text-caption text-ink-300 list-disc pl-4">
              {activeAlerts.map((msg, i) => (
                <li key={i}>{msg}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Merged secondary guidance (Indoor AQ + Sustainable swaps) */}
      <div className="border-t border-ink-700 pt-1">
        <button
          type="button"
          onClick={() => setCareOpen(!careOpen)}
          aria-expanded={careOpen}
          className="w-full min-h-[44px] py-2 flex items-center justify-between text-left text-body font-medium text-ink-100 hover:text-accent-ink transition-colors"
        >
          <span>Indoor air &amp; longer-term swaps</span>
          {careOpen ? (
            <ChevronUp className="w-4 h-4 text-ink-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-ink-400" aria-hidden="true" />
          )}
        </button>

        {careOpen && (
          <div className="pb-2 pt-1">
            <div className="surface-card divide-y divide-ink-700 py-1 px-4 space-y-0">
              <div className="py-3 space-y-1">
                <p className="text-body font-medium text-ink-100">Windows &amp; ventilation</p>
                <p className="text-caption text-ink-300">{iaq.windowStrategy}</p>
              </div>
              <div className="py-3 space-y-1">
                <p className="text-body font-medium text-ink-100">
                  {profile.hasAirPurifier ? 'Purifier schedule' : 'Low-cost indoor dust control'}
                </p>
                <p className="text-caption text-ink-300">{iaq.purifierAdvice}</p>
              </div>
              {guidanceData.sustainableAlternatives &&
                guidanceData.sustainableAlternatives.length > 0 && (
                  <div className="py-3 space-y-2">
                    <p className="text-body font-medium text-ink-100">Sustainable habits</p>
                    <ul className="space-y-1.5 text-caption text-ink-300 list-disc pl-4">
                      {guidanceData.sustainableAlternatives.slice(0, 3).map((alt, i) => (
                        <li key={i}>
                          <strong className="text-ink-200 font-medium">{alt.action}:</strong>{' '}
                          {alt.healthImpact}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
