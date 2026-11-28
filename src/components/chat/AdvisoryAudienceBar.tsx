import { Users, Home, GraduationCap } from 'lucide-react';
import type { AdvisoryAudience } from '../../utils/advisories';

const AUDIENCE_OPTIONS = [
  {
    id: 'rwa' as const,
    label: 'Neighborhood RWA',
    shortLabel: 'RWA',
    sub: 'Society & guards',
    icon: Home,
  },
  {
    id: 'family' as const,
    label: 'Household & elders',
    shortLabel: 'Family',
    sub: 'Senior safeguards',
    icon: Users,
  },
  {
    id: 'school' as const,
    label: 'School & parents',
    shortLabel: 'School',
    sub: 'Bus commutes & PT',
    icon: GraduationCap,
  },
];

interface AdvisoryAudienceBarProps {
  audience: AdvisoryAudience;
  disabled: boolean;
  onSelect: (audience: AdvisoryAudience) => void;
}

/**
 * Accessible selector group for choosing the WhatsApp bulletin's target community audience.
 */
export function AdvisoryAudienceBar({ audience, disabled, onSelect }: AdvisoryAudienceBarProps) {
  return (
    <div>
      <span id="advisory-audience-label" className="text-xs font-medium text-ink-300 block mb-2">
        Select target community audience:
      </span>
      <div
        role="group"
        aria-labelledby="advisory-audience-label"
        className="grid grid-cols-3 gap-1.5 sm:gap-2"
      >
        {AUDIENCE_OPTIONS.map((item) => {
          const Icon = item.icon;
          const isSelected = audience === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(item.id)}
              disabled={disabled}
              className={`flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl border text-xs font-medium transition-all touch-manipulation min-h-[58px] ${
                isSelected
                  ? 'bg-ink-800 border-accent/40 text-ink-100 shadow-panel ring-1 ring-accent/30'
                  : 'bg-ink-850/60 border-ink-100/[0.06] text-ink-400 hover:border-ink-100/[0.12] hover:text-ink-200'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 mb-1 ${isSelected ? 'text-accent' : 'text-ink-400'}`}
                aria-hidden="true"
              />
              <span className="text-[10px] sm:text-[11px] font-semibold text-center leading-tight">
                <span className="hidden xs:inline">{item.label}</span>
                <span className="xs:hidden">{item.shortLabel}</span>
              </span>
              <span className="text-[8px] sm:text-[9px] text-ink-400 font-mono mt-0.5 hidden xs:inline">
                {item.sub}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
