import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { AppProvider } from '../context/AppContext';
import { AQIDashboard } from './AQIDashboard';
import { AdvisoryModal } from './AdvisoryModal';
import { ActionImpactCard } from './ActionImpactCard';
import { Header } from './Header';
import { DailyGuidanceSection } from './tabs/DailyGuidanceSection';
import { PollutantDetailsExpander } from './dashboard/PollutantDetailsExpander';
import { CalculationExpander } from './dashboard/CalculationExpander';
import * as aqiService from '../services/aqiService';
import * as geminiService from '../services/geminiService';
import type { AQIData, GuidanceResponse } from '../types';

vi.mock('../services/aqiService');
vi.mock('../services/geminiService');

const mockAQI: AQIData = {
  status: 'live',
  city: 'Delhi',
  aqi: 245,
  pm25: 104,
  pm10: 161,
  no2: 48,
  o3: 22,
  co: 1.2,
  so2: 14,
  dominentPol: 'pm25',
  stationName: 'Anand Vihar, Delhi',
  lastUpdated: new Date().toISOString(),
  source: 'CPCB / State Pollution Control Board (India)',
  aqiCategory: 'Poor',
  isDemoData: false,
};

function makeGuidance(): GuidanceResponse {
  return {
    status: 'ok',
    source: 'Google Gemini (gemini-3.5-flash-lite)',
    data: {
      summary: {
        alertLevel: 'poor',
        headline: 'Poor air quality across Delhi today.',
        mainRisk: 'Elevated PM2.5.',
      },
      routinePlanner: {
        morning: {
          timeWindow: '6:00 AM – 9:00 AM',
          recommendation: 'Avoid outdoor cardio.',
          actions: ['Stretch indoors', 'Wear N95 if stepping out', 'Extra ignored third bullet'],
          maskRequired: true,
          outdoorSafe: false,
        },
        afternoon: {
          timeWindow: '12:00 PM – 4:00 PM',
          recommendation: 'Best window outside.',
          actions: ['Bundle quick errands'],
          maskRequired: true,
          outdoorSafe: false,
        },
        evening: {
          timeWindow: '5:00 PM – 9:00 PM',
          recommendation: 'Evening traffic peaks.',
          actions: ['Close roadside windows', 'Avoid balcony walks'],
          maskRequired: true,
          outdoorSafe: false,
        },
        commuteAdvice: 'Keep car cabin recirculation enabled.',
        errandBundling: 'Bundle midday.',
      },
      indoorAQ: {
        windowStrategy: 'Keep exterior doors sealed except brief midday cross-ventilation.',
        purifierAdvice: 'Wet mop twice daily and keep kitchen exhaust running.',
        zeroCostTips: ['Wet mop floors twice daily'],
        kitchenTips: ['Run chimney before cooking'],
        plantSuggestions: ['Snake Plant (Indoor greenery)'],
      },
      sustainableAlternatives: [
        {
          action: 'Switch to enclosed transit',
          category: 'transport',
          healthImpact: 'Reduces roadside inhalation.',
          envImpact: 'Lowers tailpipe emissions.',
          difficulty: 'easy',
          urgency: 'today',
        },
      ],
      vulnerableGroupAlerts: { children: null, seniors: null, respiratory: null },
    },
  };
}

describe('Core UI Components', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(aqiService.fetchAQI).mockResolvedValue(mockAQI);
    vi.mocked(geminiService.fetchGuidance).mockResolvedValue(makeGuidance());
    vi.mocked(geminiService.generateAdvisory).mockRejectedValue(new Error('offline'));
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('Header displays minimal controls without CPCB FEED badge and triggers location sheet & sync', async () => {
    const onOpenLocation = vi.fn();
    render(
      <AppProvider>
        <Header onOpenLocationSheet={onOpenLocation} />
      </AppProvider>
    );

    expect(screen.getByText('VayuCare')).toBeTruthy();
    expect(screen.queryByText(/CPCB Feed/i)).toBeNull();
    expect(screen.queryByLabelText(/copilot/i)).toBeNull();

    fireEvent.click(screen.getByLabelText('Switch to light mode'));
    expect(document.documentElement.dataset.theme).toBe('light');
    fireEvent.click(screen.getByLabelText('Switch to dark mode'));
    expect(document.documentElement.dataset.theme).toBe('dark');

    fireEvent.click(screen.getByLabelText(/Change location/i));
    expect(onOpenLocation).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Refresh telemetry data'));
    await waitFor(() => {
      expect(vi.mocked(aqiService.fetchAQI)).toHaveBeenCalled();
    });
  });

  it('AQIDashboard renders clean Hero, single CPCB caption, station distance when >=5km, resolves Satisfactory+WHO mixed message, and shows Retry on error', async () => {
    vi.mocked(aqiService.fetchAQI).mockResolvedValueOnce({
      ...mockAQI,
      city: 'Tumakuru',
      stationName: 'Peenya, Bengaluru, Karnataka, India',
      stationDistanceKm: 54.8,
      aqi: 82,
      aqiCategory: 'Satisfactory',
      pm25: 50,
    });

    render(
      <AppProvider>
        <AQIDashboard />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Peenya, Bengaluru, Karnataka, India')).toBeTruthy();
      expect(screen.getByText('Nearest CPCB station to Tumakuru · ~54.8 km away')).toBeTruthy();
      expect(screen.getByText('Satisfactory')).toBeTruthy();
      expect(screen.getByText('Safe by Indian standard, above WHO guideline.')).toBeTruthy();
      expect(screen.getByText(/Updated .* · CPCB/)).toBeTruthy();
    });
    expect(screen.queryByText(/IND-AQI/i)).toBeNull();
    expect(screen.queryByText(/Live station telemetry/i)).toBeNull();

    cleanup();
    localStorage.clear();
    vi.mocked(aqiService.fetchAQI).mockRejectedValueOnce(new Error('Network down'));
    render(
      <AppProvider>
        <AQIDashboard />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
      expect(screen.getByText('Retry')).toBeTruthy();
    });
  });

  it('ActionImpactCard renders one plain sentence per move and empty state when optimized', () => {
    const unprotected = {
      city: 'Delhi',
      hasKids: false,
      hasSenior: false,
      hasRespiratoryIssues: false,
      commuteMode: 'Cycle' as const,
      hasAirPurifier: false,
    };

    const { rerender } = render(<ActionImpactCard profile={unprotected} aqiData={mockAQI} />);
    expect(screen.getByText('Biggest moves for you today')).toBeTruthy();
    expect(screen.getByText(/A purifier cuts your exposure by about/i)).toBeTruthy();
    expect(screen.queryByText(/Model estimate/i)).toBeNull();

    rerender(
      <ActionImpactCard
        profile={{ ...unprotected, hasAirPurifier: true, commuteMode: 'Work From Home' }}
        aqiData={mockAQI}
      />
    );
    expect(
      screen.getByText(/You're already using the top protective steps for your profile/i)
    ).toBeTruthy();
  });

  it('PollutantDetailsExpander and CalculationExpander start collapsed and reveal details on demand', () => {
    const profile = {
      city: 'Delhi',
      hasKids: true,
      hasSenior: false,
      hasRespiratoryIssues: false,
      commuteMode: 'Car with AC' as const,
      hasAirPurifier: false,
    };

    render(
      <>
        <PollutantDetailsExpander aqiData={mockAQI} />
        <CalculationExpander aqiData={mockAQI} profile={profile} />
      </>
    );

    expect(screen.queryByText('104.0 μg/m³')).toBeNull();
    expect(screen.queryByText(/Baseline unprotected dose/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByText('104.0 μg/m³')).toBeTruthy();
    expect(screen.getByText('48.0 μg/m³')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'How is this calculated?' }));
    expect(screen.getByText(/Baseline unprotected dose/i)).toBeTruthy();
    expect(screen.getByText(/Berkeley Earth equivalence/i)).toBeTruthy();
  });

  it('DailyGuidanceSection displays Morning, Midday, Evening caution once each (max 2 bullets) without guidance engine banner', async () => {
    render(
      <AppProvider>
        <DailyGuidanceSection />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Morning')).toBeTruthy();
      expect(screen.getByText('Midday')).toBeTruthy();
      expect(screen.getByText('Evening caution')).toBeTruthy();
    });

    expect(screen.queryByText(/Guidance engine:/i)).toBeNull();
    expect(screen.queryByText('Extra ignored third bullet')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Indoor air & longer-term swaps/i }));
    expect(screen.getByText(/Keep exterior doors sealed/i)).toBeTruthy();
    expect(screen.getByText(/Switch to enclosed transit/i)).toBeTruthy();
  });

  it('AdvisoryModal loads fallback bulletin, switches to Hindi, and closes on Escape', async () => {
    const onClose = vi.fn();
    render(
      <AppProvider>
        <AdvisoryModal isOpen={true} onClose={onClose} />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/VayuCare Neighborhood RWA Advisory/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByText('हिन्दी'));
    await waitFor(() => {
      expect(screen.getByText(/वायुकेयर आरडब्ल्यूए/i)).toBeTruthy();
    });

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
