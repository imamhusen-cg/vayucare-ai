import { useState, useMemo } from 'react';
import { getCityPockets } from '../utils/stationRadar';

interface NearbyStationsViewProps {
  city: string;
  activeStationName: string;
  activeAQI: number;
  onSelectStation?: (name: string, aqi: number) => void;
}

/**
 * Quiet flat list comparing surrounding urban micro-climate pockets without visual radar clutter.
 */
export function NearbyStationsView({
  city,
  activeStationName,
  activeAQI,
  onSelectStation,
}: NearbyStationsViewProps) {
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);

  const stations = useMemo(() => getCityPockets(city, activeAQI), [city, activeAQI]);

  return (
    <section
      aria-label="Nearby monitoring pockets"
      className="space-y-3 pt-4 border-t border-ink-700"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-body font-semibold text-ink-100">Nearby areas</h3>
        <span className="text-caption text-ink-400 truncate max-w-[180px]">
          vs {activeStationName}
        </span>
      </div>

      <ul className="surface-card divide-y divide-ink-700 py-1 px-4">
        {stations.map((st) => {
          const isSelected = selectedStationId === st.id;
          const deltaText = st.aqiDelta > 0 ? `+${st.aqiDelta}` : `${st.aqiDelta}`;

          return (
            <li key={st.id} className="py-3 space-y-2">
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedStationId(isSelected ? null : st.id)}
                className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0">
                  <p className="text-body font-medium text-ink-100 truncate">{st.name}</p>
                  <p className="text-caption text-ink-400">
                    {st.distanceKm} km {st.direction} · {st.areaType}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-body font-semibold text-ink-100 tabular-nums">{st.aqi} AQI</p>
                  <p className="text-caption text-ink-400 tabular-nums">{deltaText} delta</p>
                </div>
              </button>

              {isSelected && onSelectStation && (
                <button
                  type="button"
                  onClick={() => onSelectStation(st.name, st.aqi)}
                  className="pressable animate-expand-in btn-secondary text-caption w-full justify-center"
                >
                  Focus {st.name}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
