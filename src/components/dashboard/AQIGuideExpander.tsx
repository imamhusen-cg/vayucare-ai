import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const FEATURED_CITIES = [
  'Delhi',
  'Mumbai',
  'Bengaluru',
  'Chennai',
  'Kolkata',
  'Hyderabad',
  'Pune',
  'Ahmedabad',
  'Jaipur',
];

const CPCB_GUIDE = [
  { band: '0–50 · Good', note: 'Minimal respiratory impact.' },
  {
    band: '51–100 · Satisfactory',
    note: 'Minor discomfort for sensitive groups; PM2.5 can still exceed the 15 µg/m³ WHO 24h guideline.',
  },
  {
    band: '101–200 · Moderate',
    note: 'Discomfort for asthma or heart conditions; keep outdoor exertion to cleaner midday hours.',
  },
  {
    band: '201–300 · Poor',
    note: 'Limit prolonged outdoor exposure; prefer enclosed transit and N95 masks in traffic.',
  },
  {
    band: '301–400 · Very Poor',
    note: 'Respiratory illness risk on prolonged exposure; avoid outdoor exercise and seal home leaks.',
  },
  {
    band: '401–500+ · Severe',
    note: 'Affects healthy people too; stay indoors and run HEPA filtration where available.',
  },
];

/**
 * Collapsed-by-default educational AQI reference & crawlable Indian city quick-links.
 * Keeps the primary mobile layout calm while providing verified CPCB standards and pollutant units.
 */
export function AQIGuideExpander() {
  const [open, setOpen] = useState(false);
  const { profile, setProfile } = useApp();

  const handleCityLink = (e: React.MouseEvent<HTMLAnchorElement>, city: string) => {
    e.preventDefault();
    setProfile({ ...profile, city });
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('city', city);
      window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}`);
    } catch {
      // Ignore history API restrictions in embedded contexts
    }
  };

  return (
    <section aria-labelledby="aqi-guide-heading" className="border-t border-ink-700 pt-1">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="pressable w-full min-h-[44px] py-2 flex items-center justify-between text-left text-body font-medium text-ink-100 hover:text-accent-ink"
      >
        <span id="aqi-guide-heading">Air quality guide &amp; CPCB standards</span>
        <ChevronDown
          className={`w-4 h-4 text-ink-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="pb-4 pt-1 animate-expand-in space-y-4">
          <div className="surface-card space-y-4 text-caption text-ink-300">
            <div className="space-y-1">
              <h2 className="text-body font-semibold text-ink-100">
                Understanding CPCB IND-AQI &amp; pollutants
              </h2>
              <p>
                India&apos;s Central Pollution Control Board (CPCB) IND-AQI summarizes air pollution
                levels using 24-hour particulate and gas measurements in micrograms per cubic meter
                (µg/m³). PM2.5 (fine particles &le; 2.5 µm) penetrates deepest into the lungs, PM10
                captures coarse dust, while NO2 and O3 reflect traffic and sunlight emissions.
              </p>
            </div>

            <div className="border-t border-ink-700 pt-3 space-y-2">
              <h3 className="text-caption font-semibold text-ink-100">CPCB IND-AQI categories</h3>
              <ul className="space-y-1.5">
                {CPCB_GUIDE.map((item) => (
                  <li key={item.band}>
                    <strong className="text-ink-100 font-medium">{item.band}:</strong> {item.note}
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-ink-700 pt-3 space-y-2">
              <h3 className="text-caption font-semibold text-ink-100">
                Live air quality by Indian city
              </h3>
              <nav aria-label="Featured Indian cities" className="flex flex-wrap gap-x-3 gap-y-2">
                {FEATURED_CITIES.map((city) => (
                  <a
                    key={city}
                    href={`/?city=${encodeURIComponent(city)}`}
                    onClick={(e) => handleCityLink(e, city)}
                    className={`min-h-[44px] inline-flex items-center text-caption hover:underline ${
                      profile.city.toLowerCase() === city.toLowerCase()
                        ? 'text-accent-ink font-semibold'
                        : 'text-ink-300 hover:text-accent-ink'
                    }`}
                  >
                    {city} AQI
                  </a>
                ))}
              </nav>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
