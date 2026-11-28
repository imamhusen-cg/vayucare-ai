import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ProfileBar } from './ProfileBar';

interface ProfileSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Mobile-first bottom sheet opened from the Header location pill for quick city/household changes.
 */
export function ProfileSheet({ isOpen, onClose }: ProfileSheetProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
      previousFocused?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-ink-950/80 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-sheet-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in w-full sm:max-w-lg bg-ink-900 border-t sm:border border-ink-700 rounded-t-2xl sm:rounded-xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 h-14 border-b border-ink-700 flex items-center justify-between flex-shrink-0">
          <h2 id="profile-sheet-title" className="text-body font-semibold text-ink-100">
            Location &amp; household profile
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close location settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-400 hover:text-ink-100 rounded-lg"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto overscroll-contain">
          <ProfileBar onClose={onClose} />
        </div>
      </div>
    </div>
  );
}
