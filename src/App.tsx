import { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { AQIDashboard } from './components/AQIDashboard';
import { ActionImpactCard } from './components/ActionImpactCard';
import { PollutantDetailsExpander } from './components/dashboard/PollutantDetailsExpander';
import { CalculationExpander } from './components/dashboard/CalculationExpander';
import { DiurnalAQIChart } from './components/DiurnalAQIChart';
import { DailyGuidanceSection } from './components/tabs/DailyGuidanceSection';
import { NearbyStationsView } from './components/NearbyStationsView';
import { ProfileBar } from './components/ProfileBar';
import { ProfileSheet } from './components/ProfileSheet';
import { BottomNav, type NavTab } from './components/navigation/BottomNav';
import { ChatDrawer } from './components/ChatDrawer';

function AppContent() {
  const { profile, aqiData, isLoadingAQI, chatOpen, setChatOpen } = useApp();
  const [activeView, setActiveView] = useState<NavTab>('today');
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <div className="min-h-screen bg-ink-950 text-ink-100 flex flex-col w-full overflow-x-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-accent focus:text-white focus:font-medium"
      >
        Skip to main content
      </a>

      <Header onOpenLocationSheet={() => setLocationSheetOpen(true)} />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-2xl w-full mx-auto px-4 pt-5 pb-28 space-y-6 focus:outline-none"
      >
        <h1 className="sr-only">VayuCare AI — Urban Air Quality Assistant</h1>

        {activeView === 'today' && (
          <>
            <AQIDashboard />
            <ActionImpactCard
              profile={profile}
              aqiData={aqiData}
              isLoading={isLoadingAQI && !aqiData}
            />
            {aqiData && <PollutantDetailsExpander aqiData={aqiData} />}
            <DailyGuidanceSection />
            {aqiData && (
              <DiurnalAQIChart currentAQI={aqiData.aqi} defaultOpen={false} collapsible={true} />
            )}
            <CalculationExpander aqiData={aqiData} profile={profile} />
          </>
        )}

        {activeView === 'forecast' && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h2 className="text-body font-semibold text-ink-100">
                24-hour pattern &amp; nearby areas
              </h2>
              <p className="text-caption text-ink-400">
                {aqiData?.stationName || profile.city} · Anchored to current reading
              </p>
            </div>
            <DiurnalAQIChart
              currentAQI={aqiData?.aqi ?? 150}
              defaultOpen={true}
              collapsible={false}
            />
            {aqiData && (
              <NearbyStationsView
                city={aqiData.city}
                activeStationName={aqiData.stationName}
                activeAQI={aqiData.aqi}
              />
            )}
          </div>
        )}

        {activeView === 'profile' && (
          <section aria-labelledby="profile-tab-heading" className="space-y-4">
            <h2 id="profile-tab-heading" className="text-body font-semibold text-ink-100">
              Location &amp; household profile
            </h2>
            <ProfileBar />
          </section>
        )}

        <footer className="border-t border-ink-700 pt-4 space-y-2 text-caption text-ink-400">
          <div className="flex items-center justify-between gap-3">
            <span>AI-generated advice · CPCB telemetry</span>
            <button
              type="button"
              onClick={() => setPrivacyOpen(!privacyOpen)}
              aria-expanded={privacyOpen}
              className="min-h-[44px] px-2 text-caption text-accent-ink hover:underline"
            >
              Privacy
            </button>
          </div>
          {privacyOpen && (
            <p className="surface-card text-caption text-ink-300">
              Household preferences are saved only in your browser&apos;s localStorage and sent with
              selected city telemetry to Google Gemini when generating guidance.
            </p>
          )}
        </footer>
      </main>

      <BottomNav
        activeView={activeView}
        onSelect={setActiveView}
        chatOpen={chatOpen}
        onToggleChat={() => setChatOpen(!chatOpen)}
      />
      <ProfileSheet isOpen={locationSheetOpen} onClose={() => setLocationSheetOpen(false)} />
      <ChatDrawer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
