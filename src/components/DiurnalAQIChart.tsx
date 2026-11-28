import { useState, useMemo, useRef } from 'react';
import { TrendingDown } from 'lucide-react';
import { computeDiurnalData, getDiurnalVerdict, buildSplinePaths } from '../utils/diurnal';
import { DiurnalTooltip } from './diurnal/DiurnalTooltip';
import { DiurnalMilestones } from './diurnal/DiurnalMilestones';

export function DiurnalAQIChart({ currentAQI }: { currentAQI: number }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [currentHour] = useState(() => new Date().getHours());
  const containerRef = useRef<HTMLDivElement>(null);

  const data = useMemo(
    () => computeDiurnalData(currentAQI, currentHour),
    [currentAQI, currentHour]
  );

  const svgWidth = 600;
  const svgHeight = 190;
  const padLeft = 40;
  const padRight = 20;
  const padTop = 30;
  const padBottom = 26;

  const chartWidth = svgWidth - padLeft - padRight;
  const chartHeight = svgHeight - padTop - padBottom;

  const minVal = 0;
  const maxVal = useMemo(
    () => Math.max(300, Math.ceil((Math.max(...data.map((d) => d.aqi)) * 1.15) / 50) * 50),
    [data]
  );

  const points = useMemo(() => {
    return data.map((d, i) => {
      const x = padLeft + (i / 23) * chartWidth;
      const y = padTop + (1 - (d.aqi - minVal) / (maxVal - minVal)) * chartHeight;
      return { x, y, ...d };
    });
  }, [data, chartWidth, chartHeight, padLeft, padTop, maxVal]);

  const { linePath, areaPath } = useMemo(
    () => buildSplinePaths(points, padTop + chartHeight),
    [points, padTop, chartHeight]
  );

  const safeWindowX1 = padLeft + (12 / 23) * chartWidth;
  const safeWindowX2 = padLeft + (16 / 23) * chartWidth;
  const safeWindowWidth = safeWindowX2 - safeWindowX1;

  const activeIndex = hoveredIndex !== null ? hoveredIndex : currentHour;
  const activePoint = points[activeIndex] || points[currentHour] || points[12];
  const verdictInfo = getDiurnalVerdict(activePoint);

  const updateIndexFromClientX = (clientX: number, target: SVGSVGElement) => {
    const rect = target.getBoundingClientRect();
    const width = rect.width || svgWidth;
    const relX = clientX - rect.left;
    const scale = svgWidth / width;
    const svgX = relX * scale;

    const clampedX = Math.max(padLeft, Math.min(svgWidth - padRight, svgX));
    const normalized = (clampedX - padLeft) / chartWidth;
    const hourIndex = Math.min(23, Math.max(0, Math.round(normalized * 23)));
    setHoveredIndex((prev) => (prev === hourIndex ? prev : hourIndex));
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    updateIndexFromClientX(e.clientX, e.currentTarget);
  };

  const handleTouch = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches && e.touches.length > 0) {
      updateIndexFromClientX(e.touches[0].clientX, e.currentTarget);
    }
  };

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    updateIndexFromClientX(e.clientX, e.currentTarget);
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setHoveredIndex((prev) => Math.min(23, (prev ?? currentHour) + 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setHoveredIndex((prev) => Math.max(0, (prev ?? currentHour) - 1));
    } else if (e.key === 'Escape') {
      setHoveredIndex(null);
    }
  };

  const morningPeakVal = points[7]?.aqi || 220;
  const middaySafeVal = points[14]?.aqi || 110;
  const eveningPeakVal = points[19]?.aqi || 210;

  return (
    <div className="surface-subcard space-y-3 pt-3.5" ref={containerRef}>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-ink-100/[0.06]">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-accent/10 border border-accent/20 flex items-center justify-center text-accent">
            <TrendingDown className="w-3 h-3" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-ink-100 tracking-tight flex items-center gap-1.5">
              24-Hour Diurnal Pattern & Safe Window
            </h3>
            <p className="text-[10px] text-ink-400">
              Typical urban diurnal pattern (model estimate anchored to current hour, not a weather
              forecast)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[10px] font-mono">
          <span className="flex items-center gap-1 text-emerald-400">
            <span className="w-2 h-2 rounded-sm bg-emerald-500/80" aria-hidden="true" />
            Midday Safe Window (12–4 PM)
          </span>
          <span className="flex items-center gap-1 text-amber-400">
            <span className="w-2 h-2 rounded-sm bg-amber-500/80" aria-hidden="true" />
            Inversion Peak
          </span>
        </div>
      </div>

      <div className="relative">
        <svg
          role="slider"
          tabIndex={0}
          aria-label="24-hour diurnal AQI trend model anchored to current hour; use Left and Right arrows to inspect hours"
          aria-valuemin={0}
          aria-valuemax={23}
          aria-valuenow={activePoint.hour}
          aria-valuetext={`${activePoint.timeLabel}: projected AQI ${activePoint.aqi}, ${activePoint.category}`}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto cursor-crosshair select-none overflow-visible touch-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredIndex(null)}
          onTouchStart={handleTouch}
          onTouchMove={handleTouch}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
        >
          <defs>
            <linearGradient id="diurnalAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
              <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>

            <linearGradient id="safeWindowBand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, Math.round(maxVal / 2), maxVal].map((val, i) => {
            const y = padTop + (1 - val / maxVal) * chartHeight;
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="rgba(255, 255, 255, 0.06)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="#64748b"
                  fontSize="9"
                  fontFamily="JetBrains Mono"
                >
                  {val}
                </text>
              </g>
            );
          })}

          <rect
            x={safeWindowX1}
            y={padTop}
            width={safeWindowWidth}
            height={chartHeight}
            fill="url(#safeWindowBand)"
            className="transition-all"
          />
          <line
            x1={safeWindowX1}
            y1={padTop}
            x2={safeWindowX1}
            y2={padTop + chartHeight}
            stroke="#10b981"
            strokeOpacity="0.4"
            strokeDasharray="2 2"
            strokeWidth="1"
          />
          <line
            x1={safeWindowX2}
            y1={padTop}
            x2={safeWindowX2}
            y2={padTop + chartHeight}
            stroke="#10b981"
            strokeOpacity="0.4"
            strokeDasharray="2 2"
            strokeWidth="1"
          />

          <path d={areaPath} fill="url(#diurnalAreaGradient)" />
          <path
            d={linePath}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <circle
            cx={points[7]?.x}
            cy={points[7]?.y}
            r="3.5"
            fill="#f59e0b"
            stroke="#06090F"
            strokeWidth="1.5"
          />
          <circle
            cx={points[14]?.x}
            cy={points[14]?.y}
            r="3.5"
            fill="#10b981"
            stroke="#06090F"
            strokeWidth="1.5"
          />

          {points[currentHour] && (
            <g>
              <line
                x1={points[currentHour].x}
                y1={padTop}
                x2={points[currentHour].x}
                y2={padTop + chartHeight}
                stroke="rgba(255, 255, 255, 0.35)"
                strokeDasharray="2 2"
                strokeWidth="1"
              />
              <circle
                cx={points[currentHour].x}
                cy={points[currentHour].y}
                r="4"
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="1.5"
                className="animate-pulse"
              />
            </g>
          )}

          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={padTop + chartHeight}
                stroke="#38bdf8"
                strokeWidth="1.5"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="5"
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="2"
              />
            </g>
          )}

          {[0, 4, 8, 12, 16, 20].map((h) => {
            const pt = points[h];
            if (!pt) return null;
            return (
              <text
                key={h}
                x={pt.x}
                y={svgHeight - 8}
                textAnchor="middle"
                fill={h === 12 ? '#34d399' : '#64748b'}
                fontSize="9"
                fontFamily="JetBrains Mono"
                fontWeight={h === 12 ? '600' : '400'}
              >
                {pt.timeLabel}
              </text>
            );
          })}
        </svg>

        <DiurnalTooltip
          activePoint={activePoint}
          currentHour={currentHour}
          svgWidth={svgWidth}
          verdictInfo={verdictInfo}
        />
      </div>

      <DiurnalMilestones
        morningPeakVal={morningPeakVal}
        middaySafeVal={middaySafeVal}
        eveningPeakVal={eveningPeakVal}
      />
    </div>
  );
}
