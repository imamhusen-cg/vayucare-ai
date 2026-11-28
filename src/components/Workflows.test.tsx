import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup, within } from '@testing-library/react';
import App from '../App';
import { AppProvider, useApp } from '../context/AppContext';
import { ChatDrawer } from './ChatDrawer';
import { ChatContextStrip } from './chat/ChatContextStrip';
import { AdvisoryModal } from './AdvisoryModal';
import { ProfileBar } from './ProfileBar';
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
        recommendation: 'Avoid outdoor jogging.',
        actions: ['Stretch indoors', 'Keep balcony shut'],
        maskRequired: true,
        outdoorSafe: false,
      },
      afternoon: {
        timeWindow: '12:00 PM – 4:00 PM',
        recommendation: 'Thermal mixing improves dispersion.',
        actions: ['Combine errands'],
        maskRequired: true,
        outdoorSafe: true,
      },
      evening: {
        timeWindow: '5:00 PM – 9:00 PM',
        recommendation: 'Evening traffic peaks.',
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
      plantSuggestions: ['Snake Plant (Foliage)'],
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
      source: 'Google Gemini (gemini-3.5-flash)',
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
      expect(screen.getByText('Live AI')).toBeTruthy();
    });

    fireEvent.click(screen.getByTitle('Copy message'));
    await waitFor(() => expect(screen.getByText('Copied')).toBeTruthy());

    fireEvent.click(screen.getByTitle('Share on WhatsApp'));
    expect(window.open).toHaveBeenCalled();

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

  it('ProfileBar shows exactly 5 quick cities, switches for household toggles, Demo profiles, and ARIA station search', async () => {
    render(
      <AppProvider>
        <ProfileBar />
      </AppProvider>
    );

    await waitFor(() => expect(aqiService.fetchAQI).toHaveBeenCalled());

    const quickGroup = screen.getByRole('group', { name: 'Quick select cities' });
    expect(within(quickGroup).getAllByRole('button')).toHaveLength(5);

    const purifierSwitch = screen.getByRole('switch', { name: 'Air purifier' });
    fireEvent.click(purifierSwitch);
    expect(purifierSwitch.getAttribute('aria-checked')).toBe('true');

    const wfhBtn = screen.getByRole('button', { name: 'WFH' });
    fireEvent.click(wfhBtn);
    expect(wfhBtn.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Demo profiles' }));
    expect(screen.getByText('Kolkata outdoor cyclist')).toBeTruthy();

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

  it('DiurnalAQIChart is collapsed by default, clamps left/right edge tooltips, and dismisses on tap-away', () => {
    render(<DiurnalAQIChart currentAQI={210} />);

    expect(screen.queryByRole('slider')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '24-hour pattern' }));

    const slider = screen.getByRole('slider');
    for (let i = 0; i < 24; i++) {
      fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    }
    const leftEdgeTooltip = screen.getByRole('status');
    expect(leftEdgeTooltip.className).toContain('left-2');

    for (let i = 0; i < 24; i++) {
      fireEvent.keyDown(slider, { key: 'ArrowRight' });
    }
    const rightEdgeTooltip = screen.getByRole('status');
    expect(rightEdgeTooltip.className).toContain('right-2');

    // Tap away outside the chart container dismisses the tooltip
    fireEvent(document, new Event('pointerdown', { bubbles: true }));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('NearbyStationsView lists pockets calmly and supports optional station focus', () => {
    const onSelect = vi.fn();
    render(
      <NearbyStationsView
        city="Delhi"
        activeStationName="ITO Delhi"
        activeAQI={210}
        onSelectStation={onSelect}
      />
    );

    const pocketBtn = screen.getByText('Anand Vihar').closest('button')!;
    fireEvent.click(pocketBtn);
    expect(pocketBtn.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByText('Focus Anand Vihar'));
    expect(onSelect).toHaveBeenCalledWith('Anand Vihar', 244);
  });

  it('App renders calm Today layout, bottom nav (Today/Forecast/Profile + Copilot), Location sheet, and Privacy link', async () => {
    render(<App />);

    expect(screen.getByText('Skip to main content')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /Anand Vihar, Delhi/i })).toBeTruthy();
    });

    // SEO CPCB guide expander starts collapsed and reveals crawlable city links on click
    expect(screen.queryByText(/Understanding CPCB IND-AQI/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Air quality guide & CPCB standards/i }));
    expect(screen.getByText(/Understanding CPCB IND-AQI/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mumbai AQI' }).getAttribute('href')).toBe(
      '/?city=Mumbai'
    );

    // Footer houses AI-generated advice note & expandable Privacy link
    expect(screen.getByText(/AI-generated advice/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Privacy' }));
    expect(screen.getByText(/localStorage/i)).toBeTruthy();

    // Location pill opens bottom sheet
    fireEvent.click(screen.getByLabelText(/Change location/i));
    expect(
      await screen.findByRole('dialog', { name: /Location & household profile/i })
    ).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });

    // Bottom navigation switches to Forecast and Profile, and includes Copilot button
    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Forecast' }));
    expect(await screen.findByRole('heading', { name: 'Nearby areas' })).toBeTruthy();

    fireEvent.click(within(nav).getByRole('button', { name: 'Profile' }));
    expect(screen.getByText('Use current location')).toBeTruthy();

    fireEvent.click(within(nav).getByLabelText('Open copilot'));
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'VayuCare Copilot' })).toBeTruthy();
    });
  });
});
