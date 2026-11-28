import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import App from '../App';
import { AppProvider, useApp } from '../context/AppContext';
import { ChatDrawer } from './ChatDrawer';
import { ChatContextStrip } from './chat/ChatContextStrip';
import { AdvisoryModal } from './AdvisoryModal';
import { ProfileBar } from './ProfileBar';
import { TabNav } from './tabs/TabNav';
import { RoutineTab } from './tabs/RoutineTab';
import { SustainableTab } from './tabs/SustainableTab';
import { NearbyStationsView } from './NearbyStationsView';
import { DiurnalAQIChart } from './DiurnalAQIChart';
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
  source: 'CPCB',
  aqiCategory: 'Poor',
  isDemoData: false,
};

const fullGuidance: GuidanceResponse = {
  status: 'ok',
  source: 'Google Gemini (gemini-3.5-flash)',
  data: {
    summary: {
      alertLevel: 'poor',
      headline: 'Poor air quality across Delhi.',
      mainRisk: 'PM2.5 is dangerously elevated at 104 ug/m3.',
    },
    routinePlanner: {
      morning: {
        timeWindow: '6:00 AM – 9:00 AM',
        recommendation: 'Avoid outdoor jogging. Wear N95 during transit.',
        actions: ['Stretch indoors', 'Keep balcony shut'],
        maskRequired: true,
        outdoorSafe: false,
      },
      afternoon: {
        timeWindow: '12:00 PM – 4:00 PM',
        recommendation: 'Thermal mixing improves dispersion. Batch quick errands.',
        actions: ['Combine errands'],
        maskRequired: true,
        outdoorSafe: true,
      },
      evening: {
        timeWindow: '5:00 PM – 9:00 PM',
        recommendation: 'Evening traffic peaks. Seal home early.',
        actions: ['Run purifier'],
        maskRequired: true,
        outdoorSafe: false,
      },
      commuteAdvice: 'Keep car windows closed with cabin recirculation enabled.',
      errandBundling: 'Combine grocery runs into a 30-minute midday block.',
    },
    indoorAQ: {
      windowStrategy: 'Keep exterior doors closed all day except brief midday exchange.',
      purifierAdvice: 'Run HEPA purifier on Auto continuously and Turbo while cooking.',
      zeroCostTips: ['Wet mop twice daily'],
      kitchenTips: ['Run kitchen exhaust'],
      plantSuggestions: ['Snake Plant (Folliage)'],
    },
    sustainableAlternatives: [
      {
        action: 'Use sealed Metro transit',
        category: 'transport',
        healthImpact: 'Cuts commuter inhalation significantly.',
        envImpact: 'Reduces corridor tailpipe emissions.',
        difficulty: 'easy',
        urgency: 'today',
      },
      {
        action: 'Weather-strip door frames',
        category: 'indoor',
        healthImpact: 'Reduces overnight smog infiltration.',
        envImpact: 'Improves thermal insulation.',
        difficulty: 'medium',
        urgency: 'this-week',
      },
    ],
    vulnerableGroupAlerts: {
      children: 'Limit outdoor school recess during peak inversion.',
      seniors: 'Postpone morning walks until after noon.',
      respiratory: 'Keep rescue inhaler accessible at all times.',
    },
  },
};

describe('End-to-End Component Workflows', () => {
  beforeEach(() => {
    localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    vi.spyOn(window, 'open').mockImplementation(() => null);
    vi.mocked(aqiService.fetchAQI).mockResolvedValue(mockAQI);
    vi.mocked(aqiService.fetchStationByUid).mockResolvedValue({
      ...mockAQI,
      city: 'Mumbai',
      stationName: 'Colaba, Mumbai',
      aqi: 95,
    });
    vi.mocked(aqiService.searchStations).mockResolvedValue([
      { uid: 8182, name: 'Lodhi Road, Delhi', aqi: 185, time: '14:00', city: 'Delhi' },
    ]);
    vi.mocked(geminiService.fetchGuidance).mockResolvedValue(fullGuidance);
    vi.mocked(geminiService.sendChatMessage).mockResolvedValue({
      reply: '**Direct Verdict**\nLimit evening play today.',
      followUps: ['Best ventilation hour in Delhi?'],
    });
    vi.mocked(geminiService.generateAdvisory).mockRejectedValue(new Error('offline'));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('ChatDrawer sends queries, handles copy/clear/WhatsApp, and shows offline fallback on failure', async () => {
    function DrawerHarness() {
      const { setChatOpen } = useApp();
      return (
        <>
          <button type="button" onClick={() => setChatOpen(true)}>
            Toggle Copilot
          </button>
          <ChatDrawer />
        </>
      );
    }

    render(
      <AppProvider>
        <DrawerHarness />
      </AppProvider>
    );

    await waitFor(() => expect(geminiService.fetchGuidance).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Toggle Copilot'));

    const input = await screen.findByLabelText(/Ask VayuCare Copilot about air quality/i);
    fireEvent.change(input, { target: { value: 'Safe to jog?' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(screen.getByText(/Limit evening play today/i)).toBeTruthy();
      expect(screen.getByText('Best ventilation hour in Delhi?')).toBeTruthy();
    });

    fireEvent.click(screen.getByTitle('Copy message'));
    await waitFor(() => expect(screen.getByText('Copied')).toBeTruthy());

    fireEvent.click(screen.getByTitle('Share on WhatsApp'));
    expect(window.open).toHaveBeenCalled();

    // Verify failure fallback branch in ChatDrawer
    vi.mocked(geminiService.sendChatMessage).mockRejectedValueOnce(new Error('timeout'));
    fireEvent.click(screen.getByText('Best ventilation hour in Delhi?'));
    await waitFor(() => {
      expect(screen.getByText(/Live AI connection delayed/i)).toBeTruthy();
      expect(screen.getByText('Local Rules')).toBeTruthy();
    });

    fireEvent.click(screen.getByLabelText('Clear chat'));
    expect(screen.getByText('Outdoor safety for children')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'VayuCare Copilot' })).toBeNull();
    });
  });

  it('ChatContextStrip discloses simulated fallback baselines and stale (>3h) station readings', () => {
    const staleDate = new Date(Date.now() - 4 * 3600000).toISOString();
    const { rerender } = render(
      <ChatContextStrip
        aqiData={{ ...mockAQI, lastUpdated: staleDate, stationRecordedAt: staleDate }}
        profile={{
          city: 'Delhi',
          hasKids: false,
          hasSenior: false,
          hasRespiratoryIssues: false,
          commuteMode: 'Metro',
          hasAirPurifier: true,
        }}
      />
    );
    expect(screen.getByText(/Stale \(4h ago\)/i)).toBeTruthy();

    rerender(
      <ChatContextStrip
        aqiData={{ ...mockAQI, isDemoData: true, status: 'fallback' }}
        profile={{
          city: 'Delhi',
          hasKids: false,
          hasSenior: false,
          hasRespiratoryIssues: false,
          commuteMode: 'Metro',
          hasAirPurifier: false,
        }}
      />
    );
    expect(screen.getByText('Simulated baseline')).toBeTruthy();
  });

  it('AdvisoryModal toggles audience, raw markdown, copy, and share actions', async () => {
    const onClose = vi.fn();
    render(
      <AppProvider>
        <AdvisoryModal isOpen={true} onClose={onClose} />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/VayuCare Neighborhood RWA Advisory/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByText('School & parents'));
    await waitFor(() => {
      expect(screen.getByText(/VayuCare School & Parents Health Bulletin/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByText('View raw markdown'));
    expect(screen.getByText(/Formatted preview/i)).toBeTruthy();

    fireEvent.click(screen.getByText('Copy'));
    await waitFor(() => expect(screen.getByText('Copied')).toBeTruthy());

    fireEvent.click(screen.getByText('WhatsApp'));
    expect(window.open).toHaveBeenCalled();
  });

  it('ProfileBar updates commute/risk toggles and StationSearch renders ARIA listbox results', async () => {
    render(
      <AppProvider>
        <ProfileBar />
      </AppProvider>
    );

    await waitFor(() => expect(aqiService.fetchAQI).toHaveBeenCalled());

    const purifierBtn = screen.getByText('Air purifier').closest('button')!;
    fireEvent.click(purifierBtn);
    expect(purifierBtn.getAttribute('aria-pressed')).toBe('true');

    const wfhBtn = screen.getByText('WFH').closest('button')!;
    fireEvent.click(wfhBtn);
    expect(wfhBtn.getAttribute('aria-pressed')).toBe('true');

    const searchInput = screen.getByRole('combobox');
    fireEvent.change(searchInput, { target: { value: 'Lodhi' } });

    await waitFor(
      () => {
        expect(screen.getByRole('listbox')).toBeTruthy();
        expect(screen.getByText('Lodhi Road, Delhi')).toBeTruthy();
      },
      { timeout: 1500 }
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('option'));
    });
    expect(aqiService.fetchStationByUid).toHaveBeenCalledWith(8182, expect.any(AbortSignal));
  });

  it('TabNav supports keyboard arrow navigation while RoutineTab and SustainableTab render alerts', async () => {
    function TabsHarness() {
      const { activeTab } = useApp();
      return (
        <>
          <TabNav />
          {activeTab === 'routine' && <RoutineTab />}
          {activeTab === 'sustainable' && <SustainableTab />}
        </>
      );
    }

    render(
      <AppProvider>
        <TabsHarness />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Avoid outdoor jogging/i)).toBeTruthy();
      expect(screen.getByText(/Targeted safeguards for sensitive individuals/i)).toBeTruthy();
    });

    const routineTab = screen.getByRole('tab', { name: /Daily routine/i });
    fireEvent.keyDown(routineTab, { key: 'End' });

    await waitFor(() => {
      expect(screen.getByText('Use sealed Metro transit')).toBeTruthy();
      expect(screen.getByText('Weather-strip door frames')).toBeTruthy();
    });
  });

  it('NearbyStationsView and DiurnalAQIChart support pointer and keyboard interactions', () => {
    const onSelect = vi.fn();
    render(
      <>
        <NearbyStationsView
          city="Delhi"
          activeStationName="ITO Delhi"
          activeAQI={210}
          onSelectStation={onSelect}
        />
        <DiurnalAQIChart currentAQI={210} />
      </>
    );

    const radarBtn = screen.getByLabelText(/Anand Vihar:/i);
    fireEvent.click(radarBtn);
    expect(radarBtn.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByText('Focus this pocket'));
    expect(onSelect).toHaveBeenCalledWith('Anand Vihar', 244);

    const slider = screen.getByRole('slider');
    vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 600,
      height: 190,
      right: 600,
      bottom: 190,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const beforeVal = Number(slider.getAttribute('aria-valuenow'));
    fireEvent.keyDown(slider, { key: beforeVal < 23 ? 'ArrowRight' : 'ArrowLeft' });
    const afterVal = Number(slider.getAttribute('aria-valuenow'));
    expect(afterVal).not.toBe(beforeVal);

    fireEvent.mouseMove(slider, { clientX: 350 });
    expect(Number(slider.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(12);
    fireEvent.mouseLeave(slider);
    expect(Number(slider.getAttribute('aria-valuenow'))).toBe(beforeVal);
  });

  it('App renders full layout landmarks, skip link, tabs, and floating Copilot toggle', async () => {
    render(<App />);

    expect(screen.getByText('Skip to main content')).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 1, name: /VayuCare AI — Urban Atmospheric/i })
    ).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('Anand Vihar, Delhi')).toBeTruthy();
    });

    // Switch through all tabs using ArrowRight / ArrowLeft
    const routineTab = screen.getByRole('tab', { name: /Daily routine/i });
    fireEvent.keyDown(routineTab, { key: 'ArrowRight' });
    await waitFor(() => {
      expect(screen.getByText('Ventilation strategy')).toBeTruthy();
    });

    const indoorTab = screen.getByRole('tab', { name: /Indoor air/i });
    fireEvent.keyDown(indoorTab, { key: 'ArrowRight' });
    await waitFor(() => {
      expect(screen.getByText('Use sealed Metro transit')).toBeTruthy();
    });

    const copilotToggle = screen.getByLabelText('Open copilot');
    fireEvent.click(copilotToggle);
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'VayuCare Copilot' })).toBeTruthy();
    });
  });

  it('RoutineTab shows error card gracefully when guidance fails to load', async () => {
    vi.mocked(geminiService.fetchGuidance).mockRejectedValueOnce(new Error('Guidance timeout'));
    render(
      <AppProvider>
        <RoutineTab />
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Failed to load AI guidance.')).toBeTruthy();
    });
  });
});
