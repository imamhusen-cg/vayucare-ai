const CPCB_TICKS = [
  { val: 0, pct: 0 },
  { val: 50, pct: 10 },
  { val: 100, pct: 20 },
  { val: 200, pct: 40 },
  { val: 300, pct: 60 },
  { val: 400, pct: 80 },
  { val: 500, pct: 100 },
];

interface AQIScaleBarProps {
  aqi: number;
  animatedAQI: number;
  category: string;
}

/**
 * Accessible 6-segment CPCB National IND-AQI spectrum meter with needle marker.
 */
export function AQIScaleBar({ aqi, animatedAQI, category }: AQIScaleBarProps) {
  const clampedPercent = Math.min(Math.max((aqi / 500) * 100, 1.5), 98.5);

  return (
    <div className="space-y-1.5 pt-1">
      <div
        className="relative pt-4 pb-1"
        role="meter"
        aria-label="CPCB National Air Quality Index"
        aria-valuemin={0}
        aria-valuemax={500}
        aria-valuenow={aqi}
        aria-valuetext={`${aqi} — ${category}`}
      >
        <div
          className="absolute top-0 -translate-x-1/2 flex flex-col items-center transition-all duration-300"
          style={{ left: `${clampedPercent}%` }}
          aria-hidden="true"
        >
          <span className="text-[10px] font-mono font-medium text-ink-200 px-1.5 py-0.2 rounded bg-ink-800 border border-ink-100/[0.1] shadow-subtle mb-0.5">
            {animatedAQI}
          </span>
          <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[5px] border-t-ink-200" />
        </div>

        <div
          className="h-2.5 w-full rounded-full overflow-hidden flex bg-ink-850"
          aria-hidden="true"
        >
          <div style={{ width: '10%' }} className="bg-[#4cc38a]" title="Good (0–50)" />
          <div style={{ width: '10%' }} className="bg-[#84cc16]" title="Satisfactory (51–100)" />
          <div style={{ width: '20%' }} className="bg-[#eab308]" title="Moderate (101–200)" />
          <div style={{ width: '20%' }} className="bg-[#f97316]" title="Poor (201–300)" />
          <div style={{ width: '20%' }} className="bg-[#ef4444]" title="Very Poor (301–400)" />
          <div style={{ width: '20%' }} className="bg-[#991b1b]" title="Severe (401–500)" />
        </div>
      </div>

      <div className="relative h-4 text-[10px] font-mono text-ink-400" aria-hidden="true">
        {CPCB_TICKS.map((tick, idx) => {
          let alignClass = '-translate-x-1/2';
          if (idx === 0) alignClass = 'translate-x-0';
          if (idx === CPCB_TICKS.length - 1) alignClass = '-translate-x-full';
          return (
            <span
              key={tick.val}
              className={`absolute top-0 ${alignClass}`}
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
