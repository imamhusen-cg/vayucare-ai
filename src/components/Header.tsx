import { Wind, RefreshCw, MapPin, ChevronDown, Sun, Moon } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface HeaderProps {
  onOpenLocationSheet?: () => void;
}

export function Header({ onOpenLocationSheet }: HeaderProps) {
  const { refreshAQI, isLoadingAQI, profile, theme, toggleTheme } = useApp();

  return (
    <header className="sticky top-0 z-30 bg-ink-950/95 border-b border-ink-700 h-14">
      <div className="max-w-2xl mx-auto px-4 h-full flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-shrink-0">
          <Wind className="w-4 h-4 text-accent-ink" aria-hidden="true" />
          <span className="text-body font-semibold text-ink-100 tracking-tight">VayuCare</span>
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onOpenLocationSheet}
            aria-label={`Change location, current city ${profile.city}`}
            className="pressable min-h-[44px] px-3 rounded-lg bg-ink-850 hover:bg-ink-750 text-body text-ink-100 flex items-center gap-1.5 min-w-0"
          >
            <MapPin className="w-3.5 h-3.5 text-accent-ink flex-shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[120px] xs:max-w-[160px] text-caption font-medium">
              {profile.city}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-ink-400 flex-shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="pressable min-h-[44px] min-w-[44px] rounded-lg bg-ink-850 hover:bg-ink-750 text-ink-200 flex items-center justify-center"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => refreshAQI(true)}
            disabled={isLoadingAQI}
            aria-label="Refresh telemetry data"
            className="pressable min-h-[44px] min-w-[44px] rounded-lg bg-ink-850 hover:bg-ink-750 text-ink-200 flex items-center justify-center disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 transition-transform ${isLoadingAQI ? 'animate-spin text-accent-ink' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </header>
  );
}
