import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultProfile,
  loadSavedProfile,
  persistProfile,
  loadCachedAQI,
  saveCachedAQI,
  loadCachedStation,
  saveCachedStation,
  loadCachedGuidance,
  saveCachedGuidance,
  loadSavedChat,
  persistChat,
  loadSavedTheme,
  persistTheme,
} from './storage';
import type { AQIData, ChatMessage, GuidanceResponse } from '../types';

describe('LocalStorage State Persistence Utilities', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and restores user profiles while recovering cleanly from invalid JSON', () => {
    expect(loadSavedProfile()).toEqual(defaultProfile);

    persistProfile({ ...defaultProfile, city: 'Mumbai', hasKids: true, hasMask: true });
    const restored = loadSavedProfile();
    expect(restored.city).toBe('Mumbai');
    expect(restored.hasKids).toBe(true);
    expect(restored.hasMask).toBe(true);

    localStorage.setItem('vayucare_profile', '{broken_json');
    expect(loadSavedProfile()).toEqual(defaultProfile);
  });

  it('stores and retrieves last-known AQI cache per city with cachedAt metadata', () => {
    const sample: AQIData = {
      status: 'live',
      city: 'Delhi',
      aqi: 215,
      pm25: 94,
      pm10: 146,
      no2: 42,
      o3: 19,
      co: 1.0,
      so2: 12,
      dominentPol: 'pm25',
      stationName: 'RK Puram',
      lastUpdated: '2026-11-28T12:00:00.000Z',
      source: 'CPCB',
      aqiCategory: 'Poor',
      isDemoData: false,
    };

    saveCachedAQI('Delhi', sample);
    const cached = loadCachedAQI('delhi');
    expect(cached).not.toBeNull();
    expect(cached?.aqi).toBe(215);
    expect(cached?.cachedAt).toBe('2026-11-28T12:00:00.000Z');
  });

  it('persists chat history capped at 20 messages', () => {
    const msgs: ChatMessage[] = Array.from({ length: 25 }, (_, i) => ({
      id: `m-${i}`,
      role: i % 2 === 0 ? 'user' : 'assistant',
      text: `Message ${i}`,
      timestamp: new Date(),
    }));

    persistChat(msgs);
    const restored = loadSavedChat();
    expect(restored).toHaveLength(20);
    expect(restored[0].text).toBe('Message 5');
  });

  it('persists light/dark theme preference and structured guidance cache cleanly', () => {
    expect(loadSavedTheme()).toBe('dark');
    persistTheme('light');
    expect(loadSavedTheme()).toBe('light');

    const sampleGuidance: GuidanceResponse = {
      status: 'ok',
      source: 'Rules',
      data: {
        summary: { alertLevel: 'moderate', headline: 'Moderate', mainRisk: 'PM2.5' },
        routinePlanner: {
          morning: {
            timeWindow: '6-9 AM',
            recommendation: 'Stay in',
            actions: ['Close windows'],
            maskRequired: true,
            outdoorSafe: false,
          },
          afternoon: {
            timeWindow: '12-4 PM',
            recommendation: 'Brief errands',
            actions: [],
            maskRequired: false,
            outdoorSafe: true,
          },
          evening: {
            timeWindow: '5-9 PM',
            recommendation: 'Avoid traffic',
            actions: [],
            maskRequired: true,
            outdoorSafe: false,
          },
          commuteAdvice: 'Use AC',
          errandBundling: 'Midday',
        },
        indoorAQ: {
          windowStrategy: 'Ventilate midday',
          purifierAdvice: 'Wet mop',
          zeroCostTips: [],
          kitchenTips: [],
          plantSuggestions: [],
        },
        sustainableAlternatives: [],
        vulnerableGroupAlerts: { children: null, seniors: null, respiratory: null },
      },
    };

    saveCachedGuidance('Delhi', defaultProfile, sampleGuidance, 160);
    const cached = loadCachedGuidance('delhi', defaultProfile);
    expect(cached?.cachedAqi).toBe(160);
    expect(cached?.data.summary.headline).toBe('Moderate');
  });

  it('stores and retrieves station telemetry by numeric station UID for 0ms loading', () => {
    const sample: AQIData = {
      status: 'live',
      city: 'Bengaluru',
      aqi: 95,
      pm25: 42,
      pm10: 78,
      no2: 24,
      o3: 15,
      co: 0.8,
      so2: 9,
      dominentPol: 'pm25',
      stationName: 'BTM Layout, Bengaluru',
      stationUid: 8182,
      lastUpdated: '2026-11-28T12:00:00.000Z',
      source: 'CPCB',
      aqiCategory: 'Satisfactory',
      isDemoData: false,
    };

    saveCachedStation(8182, sample);
    const cached = loadCachedStation(8182);
    expect(cached).not.toBeNull();
    expect(cached?.stationUid).toBe(8182);
    expect(cached?.stationName).toBe('BTM Layout, Bengaluru');
    expect(loadCachedStation(99999)).toBeNull();
  });
});
