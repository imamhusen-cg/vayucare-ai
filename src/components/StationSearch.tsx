import { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { searchStations } from '../services/aqiService';
import type { StationSearchResult } from '../types';

const QUICK_CITIES = ['Delhi', 'Mumbai', 'Bengaluru', 'Chennai', 'Kolkata'];

interface StationSearchProps {
  activeCity: string;
  onSelectCity: (city: string) => void;
  onSelectStation: (uid: number, stationCity?: string) => Promise<void>;
}

export function StationSearch({ activeCity, onSelectCity, onSelectStation }: StationSearchProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<StationSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed || trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await searchStations(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setSearchResults(results);
          setIsDropdownOpen(true);
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setSearchResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectStation = async (station: StationSearchResult) => {
    setIsDropdownOpen(false);
    setSearchQuery('');
    await onSelectStation(station.uid, station.city || activeCity);
  };

  return (
    <div ref={searchContainerRef} className="relative space-y-3">
      <label
        htmlFor="indian-station-search"
        className="text-caption font-medium text-ink-300 block"
      >
        Search city or CPCB station
      </label>

      <div className="relative">
        <input
          id="indian-station-search"
          type="text"
          role="combobox"
          aria-expanded={isDropdownOpen && (searchResults.length > 0 || !isSearching)}
          aria-controls="station-search-listbox"
          aria-autocomplete="list"
          value={searchQuery}
          onChange={(e) => {
            const val = e.target.value;
            setSearchQuery(val);
            if (val.trim().length < 2) {
              setSearchResults([]);
              setIsSearching(false);
              setIsDropdownOpen(false);
            } else {
              setIsDropdownOpen(true);
            }
          }}
          onFocus={() => {
            if (searchResults.length > 0) setIsDropdownOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsDropdownOpen(false);
          }}
          placeholder="Search city or locality..."
          className="w-full min-h-[44px] bg-ink-850 border border-ink-700 rounded-lg pl-10 pr-11 py-2 text-body text-ink-100 placeholder-ink-500 focus:border-accent-ink transition-colors"
          autoComplete="off"
        />
        <Search
          className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSearchResults([]);
              setIsDropdownOpen(false);
            }}
            className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-400 hover:text-ink-100"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {isSearching && (
        <div className="space-y-1.5" aria-busy="true" aria-label="Searching stations">
          <div className="h-3.5 w-2/3 skeleton-bar" />
        </div>
      )}

      {isDropdownOpen && searchResults.length > 0 && (
        <div
          id="station-search-listbox"
          role="listbox"
          aria-label="Verified CPCB monitoring stations"
          className="bg-ink-950 border border-ink-700 rounded-lg max-h-60 overflow-y-auto divide-y divide-ink-700"
        >
          {searchResults.map((station) => {
            const aqiNum = typeof station.aqi === 'number' ? station.aqi : Number(station.aqi);
            return (
              <button
                key={station.uid}
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => handleSelectStation(station)}
                className="w-full min-h-[44px] text-left px-3 py-2.5 hover:bg-ink-850 flex items-center justify-between gap-3 transition-colors"
              >
                <span className="text-body text-ink-200 truncate">{station.name}</span>
                {!Number.isNaN(aqiNum) && aqiNum > 0 && (
                  <span className="text-caption text-ink-400 tabular-nums flex-shrink-0">
                    AQI {aqiNum}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {isDropdownOpen && searchQuery.length >= 2 && !isSearching && searchResults.length === 0 && (
        <div
          id="station-search-listbox"
          role="status"
          className="surface-card text-caption text-ink-400"
        >
          No matching stations found for &quot;{searchQuery}&quot;.
        </div>
      )}

      {/* Strictly 5 quick-select Indian cities */}
      <div role="group" aria-label="Quick select cities" className="flex flex-wrap gap-2">
        {QUICK_CITIES.map((c) => {
          const isActiveCity = activeCity.toLowerCase() === c.toLowerCase();
          return (
            <button
              key={c}
              type="button"
              aria-pressed={isActiveCity}
              onClick={() => onSelectCity(c)}
              className={`min-h-[44px] px-3.5 rounded-lg text-caption font-medium transition-colors ${
                isActiveCity ? 'bg-accent text-white' : 'bg-ink-850 text-ink-300 hover:text-ink-100'
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>
    </div>
  );
}
