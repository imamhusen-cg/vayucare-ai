import { describe, it, expect } from 'vitest';
import {
  computeDiurnalData,
  getDiurnalVerdict,
  buildSplinePaths,
} from './diurnal';

describe('Diurnal Pattern Model & Anchoring', () => {
  it('generates 24 hourly points and anchors currentHour exactly to liveAQI', () => {
    const liveAQI = 59;
    const hour = 18;
    const points = computeDiurnalData(liveAQI, hour);

    expect(points).toHaveLength(24);
    expect(points[hour].aqi).toBe(liveAQI);
    expect(points[13].aqi).toBeLessThan(points[7].aqi);
  });

  it('produces localized verdicts for morning, midday, evening, and nocturnal hours', () => {
    const points = computeDiurnalData(160, 12);
    expect(getDiurnalVerdict(points[7]).badge).toBe('Morning Inversion Peak');
    expect(getDiurnalVerdict(points[14]).badge).toBe('Midday Safe Window');
    expect(getDiurnalVerdict(points[19]).badge).toBe('Evening Traffic Surge');
    expect(getDiurnalVerdict(points[2]).badge).toBe('Nocturnal Settling');
    expect(getDiurnalVerdict(points[10]).badge).toBe('Transitional Period');
  });

  it('constructs valid SVG Bezier spline line and closed area paths', () => {
    const data = computeDiurnalData(180, 9).map((d, i) => ({
      ...d,
      x: 40 + i * 20,
      y: 160 - d.aqi * 0.4,
    }));

    const { linePath, areaPath } = buildSplinePaths(data, 164);
    expect(linePath).toMatch(/^M /);
    expect(linePath).toContain(' C ');
    expect(areaPath).toMatch(/Z$/);
    expect(buildSplinePaths([], 164)).toEqual({ linePath: '', areaPath: '' });
  });
});
