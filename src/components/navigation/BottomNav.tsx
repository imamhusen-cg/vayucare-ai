import { Home, TrendingUp, User, MessageSquare } from 'lucide-react';

export type NavTab = 'today' | 'forecast' | 'profile';

interface BottomNavProps {
  activeView: NavTab;
  onSelect: (view: NavTab) => void;
  chatOpen?: boolean;
  onToggleChat?: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ElementType }[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'forecast', label: 'Forecast', icon: TrendingUp },
  { id: 'profile', label: 'Profile', icon: User },
];

/**
 * Fixed mobile-first bottom navigation bar with 3 view items (Today, Forecast, Profile)
 * plus a non-overlapping Copilot button so overlays never obscure scrolled content.
 */
export function BottomNav({
  activeView,
  onSelect,
  chatOpen = false,
  onToggleChat,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 inset-x-0 z-30 bg-ink-950/95 border-t border-ink-700"
    >
      <div className="max-w-2xl mx-auto px-2 h-16 grid grid-cols-4 gap-1 items-center">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`pressable relative min-h-[48px] rounded-lg flex flex-col items-center justify-center gap-0.5 text-caption font-medium ${
                isActive ? 'text-accent-ink bg-ink-850' : 'text-ink-400 hover:text-ink-200'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 w-6 h-0.5 rounded-full bg-accent-ink"
                />
              )}
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onToggleChat}
          aria-expanded={chatOpen}
          aria-label={chatOpen ? 'Close copilot' : 'Open copilot'}
          className={`pressable min-h-[48px] rounded-lg flex flex-col items-center justify-center gap-0.5 text-caption font-medium ${
            chatOpen
              ? 'bg-accent text-white'
              : 'text-ink-200 hover:text-accent-ink border-l border-ink-700 rounded-l-none'
          }`}
        >
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
          <span>Copilot</span>
        </button>
      </div>
    </nav>
  );
}
