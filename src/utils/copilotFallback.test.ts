import { describe, it, expect } from 'vitest';
import { buildClientCopilotFallback } from './copilotFallback';
import type { AQIData, UserProfile } from '../types';

const baseProfile: UserProfile = {
  city: 'Kochi',
  hasKids: true,
  hasSenior: false,
  hasRespiratoryIssues: false,
  commuteMode: 'Car with AC',
  hasAirPurifier: false,
};

const makeAqi = (overrides: Partial<AQIData> = {}): AQIData => ({
  status: 'live',
  city: 'Kochi',
  aqi: 38,
  pm25: 14,
  pm10: 26,
  no2: 12,
  o3: 15,
  co: 0.4,
  so2: 4,
  dominentPol: 'pm25',
  stationName: 'Vyttila, Kochi',
  lastUpdated: new Date().toISOString(),
  source: 'CPCB',
  aqiCategory: 'Good',
  isDemoData: false,
  ...overrides,
});

describe('buildClientCopilotFallback', () => {
  it('gives proportional safe-activity guidance when AQI is Good without alarmist N95 advice', () => {
    const res = buildClientCopilotFallback(makeAqi({ aqi: 38 }), baseProfile);
    expect(res.text).toContain('Kochi');
    expect(res.text).toContain('AQI 38 (Good)');
    expect(res.text.toLowerCase()).toContain('safe');
    expect(res.text).not.toContain('wear a fitted N95');
    expect(res.followUps).toHaveLength(3);
  });

  it('discloses simulated baseline and high-AQI safeguards for Poor telemetry', () => {
    const res = buildClientCopilotFallback(
      makeAqi({ city: 'Delhi', stationName: 'Anand Vihar', aqi: 290, isDemoData: true }),
      { ...baseProfile, city: 'Delhi' }
    );
    expect(res.text).toContain('simulated fallback baseline');
    expect(res.text).toContain('AQI 290 (Poor)');
    expect(res.text).toContain('N95');
  });

  it('explicitly communicates unavailable AQI when reading is missing without inventing scores', () => {
    const missing = makeAqi({ aqi: Number.NaN, pm25: null });
    const res = buildClientCopilotFallback(missing, baseProfile);
    expect(res.text).toContain('AQI unavailable');
  });
});
