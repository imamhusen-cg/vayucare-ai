import type { AdvisoryAudience } from '../../utils/advisories';

const AUDIENCE_OPTIONS: { id: AdvisoryAudience; label: string }[] = [
  { id: 'rwa', label: 'Neighborhood RWA' },
  { id: 'family', label: 'Household & elders' },
  { id: 'school', label: 'School & parents' },
];

interface AdvisoryAudienceBarProps {
  audience: AdvisoryAudience;
  disabled: boolean;
  onSelect: (audience: AdvisoryAudience) => void;
}

/**
 * Neutral segmented group for selecting the WhatsApp bulletin target audience.
 */
export function AdvisoryAudienceBar({ audience, disabled, onSelect }: AdvisoryAudienceBarProps) {
  return (
    <div className="space-y-2">
      <span id="advisory-audience-label" className="text-caption font-medium text-ink-300 block">
        Target audience
      </span>
      <div
        role="group"
        aria-labelledby="advisory-audience-label"
        className="grid grid-cols-3 gap-2"
      >
        {AUDIENCE_OPTIONS.map((item) => {
          const isSelected = audience === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(item.id)}
              disabled={disabled}
              className={`min-h-[44px] px-2 py-2 rounded-lg text-caption font-medium transition-colors text-center ${
                isSelected ? 'bg-accent text-white' : 'bg-ink-850 text-ink-300 hover:text-ink-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
