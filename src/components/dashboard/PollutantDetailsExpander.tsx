import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { formatPollutant } from '../../utils/aqi';
import type { AQIData } from '../../types';

interface PollutantDetailsExpanderProps {
  aqiData: AQIData;
}

/**
 * Collapsed-by-default 2x2 pollutants grid displaying only pollutant name and value.
 */
export function PollutantDetailsExpander({ aqiData }: PollutantDetailsExpanderProps) {
  const [open, setOpen] = useState(false);

  const pollutants = [
    { label: 'PM2.5', value: formatPollutant(aqiData.pm25) },
    { label: 'PM10', value: formatPollutant(aqiData.pm10) },
    { label: 'NO2', value: formatPollutant(aqiData.no2) },
    { label: 'O3', value: formatPollutant(aqiData.o3) },
  ];

  return (
    <section aria-label="Pollutant details" className="border-t border-ink-700 pt-1">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full min-h-[44px] py-2 flex items-center justify-between text-left text-body font-medium text-ink-100 hover:text-accent-ink transition-colors"
      >
        <span>Details</span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-ink-400" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 text-ink-400" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="pb-4 pt-1">
          <div className="surface-card grid grid-cols-2 gap-4">
            {pollutants.map((item) => (
              <div key={item.label} className="space-y-0.5">
                <p className="text-caption text-ink-400">{item.label}</p>
                <p className="text-body font-medium text-ink-100 tabular-nums">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
