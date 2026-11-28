import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchAQI, fetchStationByUid, fetchAQIByGeo, searchStations } from './aqiService';
import { fetchGuidance, sendChatMessage, generateAdvisory } from './geminiService';
import type { UserProfile, AQIData } from '../types';

const profile: UserProfile = {
  city: 'Delhi',
  hasKids: true,
  hasSenior: false,
  hasRespiratoryIssues: false,
  commuteMode: 'Metro',
  hasAirPurifier: true,
};

const aqiData: AQIData = {
  status: 'live',
  city: 'Delhi',
  aqi: 150,
  pm25: 75,
  pm10: 116,
  no2: 40,
  o3: 18,
  co: 1.0,
  so2: 10,
  dominentPol: 'pm25',
  stationName: 'Lodhi Road',
  lastUpdated: '2026-11-26T12:00:00Z',
  source: 'CPCB',
  aqiCategory: 'Moderate',
  isDemoData: false,
};

describe('Frontend API Services', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('fetchAQI passes real station values through untouched and flags missing estimates', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ...aqiData, aqi: 153, pm25: 153, pm10: 50 }),
    });

    const realResult = await fetchAQI('Delhi');
    expect(fetchMock).toHaveBeenCalledWith('/api/aqi/city?city=Delhi', { signal: undefined });
    expect(realResult.pm25).toBe(153);
    expect(realResult.pm10).toBe(50);
    expect(realResult.pm25Estimated).toBe(false);
    expect(realResult.pm10Estimated).toBe(false);

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ...aqiData, aqi: 153, pm25: null, pm10: null }),
    });
    const estResult = await fetchAQI('Delhi');
    expect(estResult.pm25).toBe(76);
    expect(estResult.pm25Estimated).toBe(true);
    expect(estResult.pm10Estimated).toBe(true);
  });

  it('fetchAQI handles HTTP error and fetchStationByUid / fetchAQIByGeo succeed cleanly', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 502 });
    await expect(fetchAQI('Delhi')).rejects.toThrow('AQI API error: 502');

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ...aqiData, stationUid: 8182 }),
    });
    const stationRes = await fetchStationByUid(8182);
    expect(stationRes.stationUid).toBe(8182);

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ...aqiData, city: 'Mumbai' }),
    });
    const geoRes = await fetchAQIByGeo(19.07, 72.87);
    expect(geoRes.city).toBe('Mumbai');

    fetchMock.mockResolvedValueOnce({ ok: false, status: 400 });
    await expect(fetchStationByUid(999)).rejects.toThrow('Station fetch error: 400');

    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(fetchAQIByGeo(28.6, 77.2)).rejects.toThrow('Geo AQI error: 500');
  });

  it('searchStations skips short queries, returns station results, and handles HTTP error', async () => {
    expect(await searchStations('a')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        status: 'ok',
        data: [{ uid: 8182, name: 'Lodhi Road, Delhi', aqi: 140 }],
      }),
    });
    const hits = await searchStations('Lodhi');
    expect(hits).toHaveLength(1);
    expect(hits[0].uid).toBe(8182);

    fetchMock.mockResolvedValueOnce({ ok: false, status: 503 });
    expect(await searchStations('delhi')).toEqual([]);
  });

  it('geminiService functions return structured responses and throw on non-ok status', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ status: 'ok', data: {}, source: 'Local' }),
    });
    const guidance = await fetchGuidance(profile, aqiData);
    expect(guidance.status).toBe('ok');

    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(fetchGuidance(profile, aqiData)).rejects.toThrow('Guidance API error: 500');

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        reply: 'Wear N95',
        suggestedFollowUps: ['Q1'],
        source: 'Google Gemini',
      }),
    });
    const chat = await sendChatMessage('Hello', profile, aqiData);
    expect(chat).toEqual({ reply: 'Wear N95', followUps: ['Q1'], source: 'Google Gemini' });

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ reply: '   ' }),
    });
    await expect(sendChatMessage('Hello', profile, aqiData)).rejects.toThrow('Empty chat reply');

    fetchMock.mockResolvedValueOnce({ ok: false, status: 429 });
    await expect(sendChatMessage('Hello', profile, aqiData)).rejects.toThrow('Chat error');

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ advisory: '*Bulletin*' }),
    });
    expect(await generateAdvisory(profile, aqiData, 'rwa', 'en')).toBe('*Bulletin*');

    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(generateAdvisory(profile, aqiData)).rejects.toThrow('Advisory error');
  });
});
