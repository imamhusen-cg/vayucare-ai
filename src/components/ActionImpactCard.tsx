import { useMemo } from 'react';
import { rankTopActions } from '../utils/actionImpact';
import { isMetroCity } from '../utils/aqi';
import type { AQIData, UserProfile } from '../types';

interface ActionImpactCardProps {
  profile: UserProfile;
  aqiData: AQIData | null;
  isLoading?: boolean;
}

function formatPlainMoveSentence(id: string, savedPct: number, city: string): string {
  switch (id) {
    case 'hepa-purifier':
      return `A purifier cuts your exposure by about ${savedPct}%.`;
    case 'n95-mask':
      return `Wearing an N95 mask cuts commute exposure by about ${savedPct}%.`;
    case 'enclosed-transit':
      return isMetroCity(city)
        ? `Switching to Metro transit cuts exposure by about ${savedPct}%.`
        : `Switching to an AC car or bus cuts exposure by about ${savedPct}%.`;
    case 'work-from-home':
      return `Working from home today cuts your exposure by about ${savedPct}%.`;
    default:
      return `Cuts your daily PM2.5 exposure by about ${savedPct}%.`;
  }
}

export function ActionImpactCard({ profile, aqiData, isLoading = false }: ActionImpactCardProps) {
  const actions = useMemo(() => rankTopActions(profile, aqiData), [profile, aqiData]);
  const city = aqiData?.city || profile.city || 'Delhi';

  return (
    <section
      aria-labelledby="biggest-moves-heading"
      className="pt-5 border-t border-ink-700 space-y-3"
    >
      <h3 id="biggest-moves-heading" className="text-body font-semibold text-ink-100">
        Biggest moves for you today
      </h3>

      {isLoading ? (
        <div className="space-y-2.5" aria-busy="true">
          <div className="h-4 w-full skeleton-bar" />
          <div className="h-4 w-5/6 skeleton-bar" />
        </div>
      ) : actions.length === 0 ? (
        <p className="text-body text-ink-300">
          You&apos;re already using the top protective steps for your profile.
        </p>
      ) : (
        <ul className="divide-y divide-ink-700 surface-card py-1 px-4">
          {actions.slice(0, 3).map((item) => (
            <li key={item.id} className="py-3 text-body text-ink-200">
              {formatPlainMoveSentence(item.id, item.savedPct, city)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
