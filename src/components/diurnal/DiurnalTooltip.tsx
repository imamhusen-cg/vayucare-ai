import type { DiurnalChartPoint } from '../../utils/diurnal';

interface DiurnalTooltipProps {
  activePoint: DiurnalChartPoint;
  currentHour: number;
  svgWidth: number;
}

/**
 * Compact chart-anchored tooltip kept strictly inside SVG bounds without edge clipping.
 */
export function DiurnalTooltip({ activePoint, currentHour, svgWidth }: DiurnalTooltipProps) {
  const pct = (activePoint.x / svgWidth) * 100;
  const posClass = pct < 26 ? 'left-2' : pct > 74 ? 'right-2' : '-translate-x-1/2';
  const posStyle = pct >= 26 && pct <= 74 ? { left: `${pct.toFixed(1)}%` } : undefined;

  return (
    <div
      className={`animate-expand-in absolute top-1.5 pointer-events-none z-10 max-w-[calc(100%-16px)] ${posClass}`}
      style={posStyle}
      role="status"
    >
      <div className="bg-ink-950 rounded-md px-2.5 py-1 text-caption text-ink-100 whitespace-nowrap truncate flex items-center gap-1.5">
        <span className="font-medium">
          {activePoint.timeLabel}
          {activePoint.hour === currentHour ? ' · Now' : ''}
        </span>
        <span className="text-ink-400">·</span>
        <span className="font-semibold tabular-nums">{activePoint.aqi}</span>
        <span className="text-ink-300">({activePoint.category})</span>
      </div>
    </div>
  );
}
