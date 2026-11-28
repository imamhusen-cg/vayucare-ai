interface GuidanceSkeletonProps {
  message?: string;
  cardCount?: number;
  variant?: 'routine' | 'indoor' | 'sustainable';
}

export function GuidanceSkeleton({ message, cardCount = 2 }: GuidanceSkeletonProps) {
  return (
    <div className="space-y-4 py-2" aria-busy="true" aria-label={message || 'Loading guidance'}>
      {message && <p className="text-caption text-ink-400">{message}</p>}
      {[...Array(cardCount)].map((_, i) => (
        <div key={i} className="space-y-2 py-3 border-t border-ink-700">
          <div className="h-4 w-36 skeleton-bar" />
          <div className="h-3.5 w-full skeleton-bar" />
          <div className="h-3.5 w-4/5 skeleton-bar" />
        </div>
      ))}
    </div>
  );
}
