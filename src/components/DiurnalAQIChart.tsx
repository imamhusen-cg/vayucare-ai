import { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { computeDiurnalData, buildSplinePaths } from '../utils/diurnal';
import { DiurnalTooltip } from './diurnal/DiurnalTooltip';

interface DiurnalAQIChartProps {
  currentAQI: number;
  defaultOpen?: boolean;
  collapsible?: boolean;
}

export function DiurnalAQIChart({
  currentAQI,
  defaultOpen = false,
  collapsible = true,
}: DiurnalAQIChartProps) {
  const [isExpanded, setIsExpanded] = useState(defaultOpen);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [currentHour] = useState(() => new Date().getHours());
  const chartContainerRef = useRef<HTMLDivElement>(null);

  const data = useMemo(
    () => computeDiurnalData(currentAQI, currentHour),
    [currentAQI, currentHour]
  );

  // Tap-away and Escape dismissal so anchored chart tooltip never gets stuck open
  useEffect(() => {
    if (selectedIndex === null) return;
    const onPointerDown = (e: PointerEvent) => {
      if (chartContainerRef.current && !chartContainerRef.current.contains(e.target as Node)) {
        setSelectedIndex(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedIndex]);

  const svgWidth = 560;
  const svgHeight = 164;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 34;
  const padBottom = 24;

  const chartWidth = svgWidth - padLeft - padRight;
  const chartHeight = svgHeight - padTop - padBottom;

  const maxVal = useMemo(
    () => Math.max(300, Math.ceil((Math.max(...data.map((d) => d.aqi)) * 1.15) / 50) * 50),
    [data]
  );

  const points = useMemo(() => {
    return data.map((d, i) => {
      const x = padLeft + (i / 23) * chartWidth;
      const y = padTop + (1 - d.aqi / maxVal) * chartHeight;
      return { x, y, ...d };
    });
  }, [data, chartWidth, chartHeight, padLeft, padTop, maxVal]);

  const { linePath } = useMemo(
    () => buildSplinePaths(points, padTop + chartHeight),
    [points, padTop, chartHeight]
  );

  const safeWindowX1 = padLeft + (12 / 23) * chartWidth;
  const safeWindowX2 = padLeft + (16 / 23) * chartWidth;
  const safeWindowWidth = safeWindowX2 - safeWindowX1;

  const activePoint = selectedIndex !== null ? points[selectedIndex] : null;

  const updateIndexFromClientX = (clientX: number, target: SVGSVGElement) => {
    const rect = target.getBoundingClientRect();
    const width = rect.width || svgWidth;
    const svgX = ((clientX - rect.left) / width) * svgWidth;
    const clampedX = Math.max(padLeft, Math.min(svgWidth - padRight, svgX));
    const hourIndex = Math.min(
      23,
      Math.max(0, Math.round(((clampedX - padLeft) / chartWidth) * 23))
    );
    setSelectedIndex(hourIndex);
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(23, (prev ?? currentHour) + 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(0, (prev ?? currentHour) - 1));
    } else if (e.key === 'Escape') {
      setSelectedIndex(null);
    }
  };

  const chartBody = (
    <div className="space-y-2 pb-3" ref={chartContainerRef}>
      <p className="text-caption text-ink-400">
        Typical urban diurnal pattern anchored to current hour (not a weather forecast). Tap curve
        to inspect.
      </p>

      <div className="relative surface-card p-3 overflow-hidden">
        <svg
          role="slider"
          tabIndex={0}
          aria-label="24-hour diurnal AQI pattern; use Left and Right arrows to inspect hours"
          aria-valuemin={0}
          aria-valuemax={23}
          aria-valuenow={activePoint ? activePoint.hour : currentHour}
          aria-valuetext={
            activePoint
              ? `${activePoint.timeLabel}: ${activePoint.aqi} AQI, ${activePoint.category}`
              : `${points[currentHour]?.timeLabel || ''}: ${points[currentHour]?.aqi || currentAQI} AQI`
          }
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto cursor-crosshair select-none touch-none"
          onMouseMove={(e) => updateIndexFromClientX(e.clientX, e.currentTarget)}
          onMouseLeave={() => setSelectedIndex(null)}
          onTouchStart={(e) => {
            if (e.touches?.[0]) updateIndexFromClientX(e.touches[0].clientX, e.currentTarget);
          }}
          onTouchMove={(e) => {
            if (e.touches?.[0]) updateIndexFromClientX(e.touches[0].clientX, e.currentTarget);
          }}
          onClick={(e) => updateIndexFromClientX(e.clientX, e.currentTarget)}
          onKeyDown={handleKeyDown}
        >
          {[0, Math.round(maxVal / 2), maxVal].map((val, i) => {
            const y = padTop + (1 - val / maxVal) * chartHeight;
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="rgb(var(--ink-700))"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="rgb(var(--ink-400))"
                  fontSize="11"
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
            fill="rgb(var(--ink-850))"
          />

          <path
            d={linePath}
            fill="none"
            stroke="rgb(var(--accent-ink))"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points[currentHour] && (
            <circle
              cx={points[currentHour].x}
              cy={points[currentHour].y}
              r="3.5"
              fill="rgb(var(--accent-ink))"
              stroke="rgb(var(--ink-950))"
              strokeWidth="1.5"
            />
          )}

          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={padTop + chartHeight}
                stroke="rgb(var(--ink-400))"
                strokeWidth="1"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="4.5"
                fill="rgb(var(--ink-100))"
                stroke="rgb(var(--accent))"
                strokeWidth="2"
              />
            </g>
          )}

          {[0, 6, 12, 18].map((h) => {
            const pt = points[h];
            if (!pt) return null;
            return (
              <text
                key={h}
                x={pt.x}
                y={svgHeight - 6}
                textAnchor="middle"
                fill="rgb(var(--ink-400))"
                fontSize="11"
              >
                {pt.timeLabel}
              </text>
            );
          })}
        </svg>

        {activePoint && (
          <DiurnalTooltip activePoint={activePoint} currentHour={currentHour} svgWidth={svgWidth} />
        )}
      </div>
    </div>
  );

  if (!collapsible) {
    return chartBody;
  }

  return (
    <section aria-label="24-hour pattern" className="border-t border-ink-700">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
        className="w-full min-h-[44px] py-2 flex items-center justify-between text-left text-body font-medium text-ink-100 hover:text-accent-ink transition-colors"
      >
        <span>24-hour pattern</span>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-ink-400" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 text-ink-400" aria-hidden="true" />
        )}
      </button>

      {isExpanded && chartBody}
    </section>
  );
}
