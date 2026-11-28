import { Sun, AlertTriangle } from 'lucide-react';

interface DiurnalMilestonesProps {
  morningPeakVal: number;
  middaySafeVal: number;
  eveningPeakVal: number;
}

/**
 * Summarizes the three daily urban boundary-layer air quality milestones.
 */
export function DiurnalMilestones({
  morningPeakVal,
  middaySafeVal,
  eveningPeakVal,
}: DiurnalMilestonesProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-ink-100/[0.06]">
      <div className="bg-ink-900/60 border border-ink-100/[0.06] rounded-lg p-2">
        <div className="flex items-center justify-between mb-0.5">
          <span className="text-[10px] font-medium text-ink-400 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" aria-hidden="true" />
            Morning Inversion (6–9 AM)
          </span>
          <span className="text-[10px] font-mono text-amber-400 font-semibold">
            ~{morningPeakVal} AQI
          </span>
        </div>
        <p className="text-[9px] text-ink-400 leading-tight">
          Cool ground traps nocturnal particulates; boundary layer at ~150m.
        </p>
      </div>

      <div className="bg-emerald-500/[0.07] border border-emerald-500/20 rounded-lg p-2">
        <div className="flex items-center justify-between mb-0.5">
          <span className="text-[10px] font-medium text-emerald-300 flex items-center gap-1">
            <Sun className="w-3 h-3 text-emerald-400" aria-hidden="true" />
            Midday Window (12–4 PM)
          </span>
          <span className="text-[10px] font-mono text-emerald-400 font-semibold">
            ~{middaySafeVal} AQI
          </span>
        </div>
        <p className="text-[9px] text-emerald-300/90 leading-tight">
          Solar heating expands mixing height to ~1800m. <strong>Safest movement window.</strong>
        </p>
      </div>

      <div className="bg-ink-900/60 border border-ink-100/[0.06] rounded-lg p-2">
        <div className="flex items-center justify-between mb-0.5">
          <span className="text-[10px] font-medium text-ink-400 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-orange-400" aria-hidden="true" />
            Evening Surge (6–9 PM)
          </span>
          <span className="text-[10px] font-mono text-orange-400 font-semibold">
            ~{eveningPeakVal} AQI
          </span>
        </div>
        <p className="text-[9px] text-ink-400 leading-tight">
          Sunset cool-down compresses mixing height while evening traffic peaks.
        </p>
      </div>
    </div>
  );
}
