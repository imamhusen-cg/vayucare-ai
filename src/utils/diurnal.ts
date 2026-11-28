import { getCPCBScaleCategory } from './aqi';

export interface DiurnalPoint {
  hour: number;
  timeLabel: string;
  aqi: number;
  category: string;
  isMiddaySafe: boolean;
  isMorningPeak: boolean;
  isEveningPeak: boolean;
}

export interface DiurnalChartPoint extends DiurnalPoint {
  x: number;
  y: number;
}

export interface DiurnalVerdict {
  badge: string;
  badgeClass: string;
  verdict: string;
}

/**
 * Diurnal boundary-layer multipliers reflecting Indian meteorological inversion cycles.
 */
export const DIURNAL_MULTIPLIERS = [
  1.05,
  1.07,
  1.1,
  1.15,
  1.2,
  1.26, // 00:00 - 05:00
  1.32,
  1.38,
  1.35,
  1.26,
  1.1,
  0.9, // 06:00 - 11:00
  0.76,
  0.68,
  0.66,
  0.7,
  0.78,
  0.96, // 12:00 - 17:00
  1.18,
  1.28,
  1.24,
  1.16,
  1.08,
  1.04, // 18:00 - 23:00
];

/**
 * Computes a 24-hour model estimate curve anchored so that `currentHour`
 * matches `liveAQI` exactly.
 */
export function computeDiurnalData(liveAQI: number, currentHour: number): DiurnalPoint[] {
  const baseAQI = Math.max(20, liveAQI || 150);
  const safeHour = Math.min(23, Math.max(0, Math.floor(currentHour)));
  const currentMult = DIURNAL_MULTIPLIERS[safeHour] || 1;

  return DIURNAL_MULTIPLIERS.map((mult, h) => {
    const aqi = Math.round(baseAQI * (mult / currentMult));
    const formattedHour =
      h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`;

    return {
      hour: h,
      timeLabel: formattedHour,
      aqi,
      category: getCPCBScaleCategory(aqi),
      isMiddaySafe: h >= 12 && h <= 16,
      isMorningPeak: h >= 6 && h <= 9,
      isEveningPeak: h >= 18 && h <= 21,
    };
  });
}

/**
 * Returns localized guidance verdict badge & copy for a given diurnal hour.
 */
export function getDiurnalVerdict(point: DiurnalPoint): DiurnalVerdict {
  const h = point.hour;

  if (point.isMiddaySafe) {
    return {
      badge: 'Midday Safe Window',
      badgeClass: 'text-emerald-300 bg-emerald-400/10 border-emerald-400/25',
      verdict:
        'Solar thermal heating expands the boundary layer. Safest window for outdoor errands, light movement & brief ventilation.',
    };
  }
  if (point.isMorningPeak) {
    return {
      badge: 'Morning Inversion Peak',
      badgeClass: 'text-rose-300 bg-rose-400/10 border-rose-400/25',
      verdict:
        'Cold ground traps vehicular emissions close to street level. Avoid outdoor cardio/jogging; keep windows sealed.',
    };
  }
  if (point.isEveningPeak) {
    return {
      badge: 'Evening Traffic Surge',
      badgeClass: 'text-orange-300 bg-orange-400/10 border-orange-400/25',
      verdict:
        'Atmospheric mixing collapses with evening rush hours. Commute with N95 mask; avoid open two-wheeler routes.',
    };
  }
  if (h >= 22 || h <= 5) {
    return {
      badge: 'Nocturnal Settling',
      badgeClass: 'text-indigo-300 bg-indigo-400/10 border-indigo-400/25',
      verdict:
        'Cool overnight air compresses smog near ground. Run bedroom HEPA air purifier on Auto mode with windows shut.',
    };
  }

  return {
    badge: 'Transitional Period',
    badgeClass: 'text-amber-300 bg-amber-400/10 border-amber-400/25',
    verdict:
      'Atmospheric particulate levels transitional. Normal light activity permitted; vulnerable family members take precautions.',
  };
}

/**
 * Generates smooth cubic Bezier spline and area fill SVG paths for diurnal charts.
 */
export function buildSplinePaths(
  points: DiurnalChartPoint[],
  baselineY: number
): { linePath: string; areaPath: string } {
  if (points.length === 0) return { linePath: '', areaPath: '' };

  let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }

  const base = baselineY.toFixed(1);
  const area = `${d} L ${points[points.length - 1].x.toFixed(1)},${base} L ${points[0].x.toFixed(1)},${base} Z`;
  return { linePath: d, areaPath: area };
}
