import { describe, it, expect } from 'vitest';
import { getCityPockets } from './stationRadar';

describe('Spatial Airshed Station Radar', () => {
  it('returns curated micro-climate pockets for major metro airsheds', () => {
    const delhi = getCityPockets('Delhi', 200);
    const mumbai = getCityPockets('Mumbai', 120);
    const bengaluru = getCityPockets('Bengaluru', 85);

    expect(delhi).toHaveLength(4);
    expect(delhi.some((p) => p.name === 'Anand Vihar')).toBe(true);
    expect(mumbai.some((p) => p.name === 'Colaba Coastal')).toBe(true);
    expect(bengaluru.some((p) => p.name === 'Cubbon Park Area')).toBe(true);
  });

  it('generates bounded procedural airshed pockets for any other Indian city', () => {
    const kota = getCityPockets('Kota', 150);
    expect(kota).toHaveLength(4);
    expect(kota[0].name).toContain('Kota');
    for (const st of kota) {
      expect(st.aqi).toBeGreaterThanOrEqual(20);
      expect(st.aqi).toBeLessThanOrEqual(500);
      expect(st.category).toBeTruthy();
    }
  });
});
