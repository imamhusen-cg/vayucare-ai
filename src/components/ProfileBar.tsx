import { useState, useMemo } from 'react';
import { LocateFixed, ChevronDown, Cloud, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isMetroCity } from '../utils/aqi';
import { normalizeCommuteMode } from '../utils/exposure';
import { DEMO_PRESETS } from '../constants/presets';
import { StationSearch } from './StationSearch';
import type { UserProfile, CommuteMode } from '../types';

const HOUSEHOLD_TOGGLES: {
  key: keyof Pick<UserProfile, 'hasKids' | 'hasSenior' | 'hasRespiratoryIssues' | 'hasAirPurifier'>;
  label: string;
}[] = [
  { key: 'hasKids', label: 'Children' },
  { key: 'hasSenior', label: 'Seniors' },
  { key: 'hasRespiratoryIssues', label: 'Asthma / COPD' },
  { key: 'hasAirPurifier', label: 'Air purifier' },
];

interface ProfileBarProps {
  onClose?: () => void;
}

/**
 * Location & household preferences form rendered cleanly inside both the Profile sheet and Profile tab.
 */
export function ProfileBar({ onClose }: ProfileBarProps) {
  const {
    profile,
    setProfile,
    selectStation,
    selectCurrentLocation,
    loadPreset,
    isLocating,
    isLoadingAQI,
    theme,
    setTheme,
    user,
    isCloudSynced,
    signInAnonymous,
    signOut,
  } = useApp();
  const [demoOpen, setDemoOpen] = useState(false);

  const hasMetro = isMetroCity(profile.city);
  const activeCommute = normalizeCommuteMode(profile.commuteMode);

  const commuteOptions: { mode: CommuteMode; label: string }[] = useMemo(
    () => [
      { mode: 'Cycle', label: 'Cycle' },
      { mode: 'Auto/Open Transit', label: 'Auto' },
      { mode: 'Car with AC', label: 'AC Car' },
      { mode: 'Metro', label: hasMetro ? 'Metro' : 'AC Bus' },
      { mode: 'Work From Home', label: 'WFH' },
    ],
    [hasMetro]
  );

  const update = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => {
    setProfile({ ...profile, [key]: value });
  };

  return (
    <div className="space-y-5">
      {/* Station Search + Quick City Chips + GPS Trigger */}
      <div className="space-y-3">
        <StationSearch
          activeCity={profile.city}
          onSelectCity={(city) => {
            update('city', city);
            onClose?.();
          }}
          onSelectStation={async (uid, stationCity) => {
            await selectStation(uid, stationCity);
            onClose?.();
          }}
        />

        <button
          type="button"
          onClick={async () => {
            await selectCurrentLocation();
            onClose?.();
          }}
          disabled={isLocating || isLoadingAQI}
          className="pressable w-full btn-secondary text-caption gap-2 justify-center"
        >
          <LocateFixed
            className={`w-4 h-4 text-accent-ink ${isLocating ? 'animate-pulse' : ''}`}
            aria-hidden="true"
          />
          <span>{isLocating ? 'Detecting exact location...' : 'Use current location'}</span>
        </button>
      </div>

      {/* Segmented Control for Daily Commute Mode */}
      <div className="border-t border-ink-700 pt-4 space-y-2.5">
        <span id="commute-mode-label" className="text-caption font-medium text-ink-300 block">
          Commute mode
        </span>
        <div
          role="group"
          aria-labelledby="commute-mode-label"
          className="grid grid-cols-5 bg-ink-950 rounded-lg p-1 gap-1"
        >
          {commuteOptions.map((opt) => {
            const isSelected = activeCommute === opt.mode || profile.commuteMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                aria-pressed={isSelected}
                onClick={() => update('commuteMode', opt.mode)}
                className={`min-h-[44px] px-1.5 rounded-md text-caption font-medium transition-colors text-center ${
                  isSelected ? 'bg-accent text-white' : 'text-ink-400 hover:text-ink-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Simple Household Toggles */}
      <div className="border-t border-ink-700 pt-4 space-y-1">
        <span
          id="household-risk-label"
          className="text-caption font-medium text-ink-300 block mb-2"
        >
          Household profile
        </span>
        <div
          role="group"
          aria-labelledby="household-risk-label"
          className="divide-y divide-ink-700"
        >
          {HOUSEHOLD_TOGGLES.map((item) => {
            const isActive = Boolean(profile[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                role="switch"
                aria-checked={isActive}
                onClick={() => update(item.key, !isActive)}
                className="w-full min-h-[44px] py-2.5 flex items-center justify-between text-left text-body text-ink-100"
              >
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                    isActive ? 'bg-accent' : 'bg-ink-850'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-white block transition-transform duration-200 ${
                      isActive ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Appearance (Dark / Light theme) */}
      <div className="border-t border-ink-700 pt-4 space-y-2.5">
        <span id="appearance-label" className="text-caption font-medium text-ink-300 block">
          Appearance
        </span>
        <div
          role="group"
          aria-labelledby="appearance-label"
          className="grid grid-cols-2 bg-ink-950 rounded-lg p-1 gap-1"
        >
          {(['dark', 'light'] as const).map((mode) => {
            const isSelected = theme === mode;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setTheme(mode)}
                className={`min-h-[44px] px-3 rounded-md text-caption font-medium transition-colors capitalize ${
                  isSelected ? 'bg-accent text-white' : 'text-ink-400 hover:text-ink-200'
                }`}
              >
                {mode}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cloud Sync & Firebase Authentication */}
      <div className="border-t border-ink-700 pt-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-caption font-medium text-ink-300 flex items-center gap-1.5">
            <Cloud className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" />
            <span>Cloud backup &amp; sync</span>
          </span>
          {isCloudSynced && (
            <span className="text-caption text-accent-ink font-medium flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Synced</span>
            </span>
          )}
        </div>

        {user ? (
          <div className="surface-card p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-caption font-medium text-ink-100 truncate">
                  {user.displayName || user.email || 'Guest User (Cloud Active)'}
                </p>
                <p className="text-[11px] text-ink-400">Firebase Firestore · vayucare-ai</p>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="text-caption text-ink-400 hover:text-ink-200 min-h-[44px] px-2 flex-shrink-0"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={signInAnonymous}
              className="pressable w-full btn-secondary text-caption gap-2 justify-center"
            >
              <Cloud className="w-4 h-4 text-accent-ink" aria-hidden="true" />
              <span>1-Click Cloud Sync (Guest)</span>
            </button>
            <p className="text-[11px] text-ink-400 text-center">
              Back up household preferences and sync across devices via Cloud Firestore.
            </p>
          </div>
        )}
      </div>

      {/* Optional Demo Profiles (removed from top header) */}
      <div className="border-t border-ink-700 pt-2">
        <button
          type="button"
          onClick={() => setDemoOpen(!demoOpen)}
          aria-expanded={demoOpen}
          className="pressable w-full min-h-[44px] py-2 flex items-center justify-between text-left text-body font-medium text-ink-300 hover:text-ink-100"
        >
          <span>Demo profiles</span>
          <ChevronDown
            className={`w-4 h-4 text-ink-400 transition-transform duration-200 ${demoOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {demoOpen && (
          <div className="space-y-2 pt-2 animate-expand-in">
            {DEMO_PRESETS.map((preset) => {
              const p = preset.profile;
              const isSelected =
                profile.city === p.city &&
                profile.hasKids === p.hasKids &&
                profile.hasSenior === p.hasSenior &&
                profile.hasRespiratoryIssues === p.hasRespiratoryIssues &&
                profile.commuteMode === p.commuteMode &&
                profile.hasAirPurifier === p.hasAirPurifier;

              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    loadPreset(preset.id);
                    onClose?.();
                  }}
                  className={`w-full min-h-[44px] px-3 py-2.5 rounded-lg text-left transition-colors ${
                    isSelected ? 'bg-accent text-white' : 'bg-ink-850 text-ink-200 hover:bg-ink-750'
                  }`}
                >
                  <p className="text-body font-medium">{preset.label}</p>
                  <p className={`text-caption ${isSelected ? 'text-white/90' : 'text-ink-400'}`}>
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
