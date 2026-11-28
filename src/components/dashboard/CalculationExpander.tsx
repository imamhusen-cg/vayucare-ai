import { useState, useMemo } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { calculateExposureMetrics } from '../../utils/exposure';
import type { AQIData, UserProfile } from '../../types';

interface CalculationExpanderProps {
  aqiData: AQIData | null;
  profile: UserProfile;
}

/**
 * Collapsed-by-default technical exposure figures (ug/day, infiltration %, cabin filter %,
 * cigarette equivalents) kept off the primary mobile view.
 */
export function CalculationExpander({ aqiData, profile }: CalculationExpanderProps) {
  const [open, setOpen] = useState(false);

  const exposure = useMemo(() => calculateExposureMetrics(profile, aqiData), [profile, aqiData]);

  return (
    <section aria-label="Exposure calculation methodology" className="border-t border-ink-700 pt-1">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full min-h-[44px] py-2 flex items-center justify-between text-left text-body font-medium text-ink-100 hover:text-accent-ink transition-colors"
      >
        <span>How is this calculated?</span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-ink-400" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 text-ink-400" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="pb-4 pt-1">
          <div className="surface-card space-y-2.5 text-caption text-ink-300">
            <div className="flex justify-between gap-3">
              <span className="text-ink-400">Baseline unprotected dose</span>
              <span className="text-ink-100 font-medium tabular-nums">
                {exposure.baselineUnprotectedDoseUg} µg/day
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-ink-400">Protected 24h dose</span>
              <span className="text-ink-100 font-medium tabular-nums">
                {exposure.totalProtectedDoseUg} µg/day (-{exposure.totalMitigationPct}%)
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-ink-400">Home air protection</span>
              <span className="text-ink-100 tabular-nums">
                {profile.hasAirPurifier
                  ? `${exposure.homeAirProtectionPct}% (HEPA 82% indoor cut)`
                  : '0% (natural 75% infiltration)'}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-ink-400">Commute shield</span>
              <span className="text-ink-100 tabular-nums">
                {exposure.commuteProtectionPct}% ({profile.commuteMode})
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-ink-400">Berkeley Earth equivalence</span>
              <span className="text-ink-100 tabular-nums">
                {exposure.cigsBefore} to {exposure.cigsAfter} cigs/day
              </span>
            </div>
            {exposure.vulnerabilityLabel && (
              <p className="text-caption text-ink-400 pt-1 border-t border-ink-700">
                Sensitivity weights: {exposure.vulnerabilityLabel}.
              </p>
            )}
            <p className="text-caption text-ink-400">
              Uses ~15 m³/day baseline inhalation, conservative ~45% N95 fit efficiency, and 22
              µg/m³ continuous cigarette equivalence for relative prioritization.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
