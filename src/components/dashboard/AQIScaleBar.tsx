const CPCB_TICKS = [
  { val: 0, pct: 0 },
  { val: 100, pct: 20 },
  { val: 200, pct: 40 },
  { val: 300, pct: 60 },
  { val: 400, pct: 80 },
  { val: 500, pct: 100 },
];

interface AQIScaleBarProps {
  aqi: number;
  category: string;
}

/**
 * Thin CPCB IND-AQI scale bar with accessible meter semantics and clear pointer marker.
 */
export function AQIScaleBar({ aqi, category }: AQIScaleBarProps) {
  const clampedPercent = Math.min(Math.max((aqi / 500) * 100, 1.5), 98.5);

  return (
    <div className="space-y-1.5">
      <div
        className="relative py-2"
        role="meter"
        aria-label="CPCB National Air Quality Index"
        aria-valuemin={0}
        aria-valuemax={500}
        aria-valuenow={aqi}
        aria-valuetext={`${aqi} — ${category}`}
      >
        <div
          className="h-1.5 w-full rounded-full overflow-hidden flex bg-ink-850"
          aria-hidden="true"
        >
          <div style={{ width: '10%' }} className="bg-[#4cc38a]" />
          <div style={{ width: '10%' }} className="bg-[#84cc16]" />
          <div style={{ width: '20%' }} className="bg-[#eab308]" />
          <div style={{ width: '20%' }} className="bg-[#f97316]" />
          <div style={{ width: '20%' }} className="bg-[#ef4444]" />
          <div style={{ width: '20%' }} className="bg-[#991b1b]" />
        </div>

        <div
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-ink-100 border-2 border-ink-950 transition-[left] duration-500 ease-out"
          style={{ left: `${clampedPercent}%` }}
          aria-hidden="true"
        />
      </div>

      <div className="relative h-4 text-caption text-ink-400" aria-hidden="true">
        {CPCB_TICKS.map((tick, idx) => {
          let alignClass = '-translate-x-1/2';
          if (idx === 0) alignClass = 'translate-x-0';
          if (idx === CPCB_TICKS.length - 1) alignClass = '-translate-x-full';
          return (
            <span
              key={tick.val}
              className={`absolute top-0 tabular-nums ${alignClass}`}
              style={{ left: `${tick.pct}%` }}
            >
              {tick.val}
            </span>
          );
        })}
      </div>
    </div>
  );
}
