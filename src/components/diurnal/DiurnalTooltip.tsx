import { Clock } from 'lucide-react';
import { getAQIColor, getAQIBadgeClass } from '../../utils/aqi';
import type { DiurnalChartPoint, DiurnalVerdict } from '../../utils/diurnal';

interface DiurnalTooltipProps {
  activePoint: DiurnalChartPoint;
  currentHour: number;
  svgWidth: number;
  verdictInfo: DiurnalVerdict;
}

/**
 * Floating dark-glass tooltip displaying hourly AQI projection and activity verdict.
 */
export function DiurnalTooltip({
  activePoint,
  currentHour,
  svgWidth,
  verdictInfo,
}: DiurnalTooltipProps) {
  return (
    <div
      className="absolute top-1 pointer-events-none z-20 transition-all duration-150 ease-out"
      style={{
        left: `${((activePoint.x / svgWidth) * 100).toFixed(1)}%`,
        transform:
          activePoint.hour < 5
            ? 'translateX(0%)'
            : activePoint.hour > 18
              ? 'translateX(-100%)'
              : 'translateX(-50%)',
      }}
    >
      <div className="bg-[#090e17]/95 backdrop-blur-xl border border-ink-100/[0.14] rounded-xl p-2.5 sm:p-3 shadow-panel min-w-[190px] sm:min-w-[220px] max-w-[260px] space-y-1.5">
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-ink-100/[0.08]">
          <div className="flex items-center gap-1.5 text-xs text-ink-200 font-mono font-medium">
            <Clock className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            <span>{activePoint.timeLabel}</span>
            {activePoint.hour === currentHour && (
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-accent/20 text-accent font-semibold">
                NOW
              </span>
            )}
          </div>
          <span
            className={`text-[9px] font-mono px-1.5 py-0.2 rounded border font-medium ${verdictInfo.badgeClass}`}
          >
            {verdictInfo.badge}
          </span>
        </div>

        <div className="flex items-baseline justify-between pt-0.5">
          <div className="flex items-baseline gap-1.5">
            <span className={`text-xl font-bold font-mono ${getAQIColor(activePoint.aqi)}`}>
              {activePoint.aqi}
            </span>
            <span className="text-[10px] text-ink-400 font-mono">Projected AQI</span>
          </div>
          <span
            className={`text-[10px] font-mono px-2 py-0.5 rounded border ${getAQIBadgeClass(activePoint.aqi)}`}
          >
            {activePoint.category}
          </span>
        </div>

        <div className="pt-1.5 border-t border-ink-100/[0.07]">
          <p className="text-[11px] text-ink-200 leading-snug font-sans">{verdictInfo.verdict}</p>
        </div>
      </div>
    </div>
  );
}
