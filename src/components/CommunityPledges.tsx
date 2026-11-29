import { useState, useEffect } from 'react';
import { Users, CheckCircle2, Circle, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  firestoreSyncService,
  DEFAULT_COMMUNITY_PLEDGES,
  type CommunityPledge,
} from '../services/firebase';

export function CommunityPledges() {
  const { user } = useApp();
  const [pledges, setPledges] = useState<CommunityPledge[]>(DEFAULT_COMMUNITY_PLEDGES);
  const [activePledges, setActivePledges] = useState<Set<string>>(
    () => new Set(['pledge-public-transit'])
  );
  const [isUpdating, setIsUpdating] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    firestoreSyncService.getCommunityPledges().then((data) => {
      if (mounted && data.length > 0) {
        setPledges(data);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const togglePledge = async (pledgeId: string) => {
    setIsUpdating(pledgeId);
    const wasActive = activePledges.has(pledgeId);
    const nextSet = new Set(activePledges);
    if (wasActive) {
      nextSet.delete(pledgeId);
    } else {
      nextSet.add(pledgeId);
    }
    setActivePledges(nextSet);

    setPledges((prev) =>
      prev.map((p) => {
        if (p.id === pledgeId) {
          return {
            ...p,
            participantsCount: Math.max(1, p.participantsCount + (wasActive ? -1 : 1)),
          };
        }
        return p;
      })
    );

    await firestoreSyncService.togglePledge(pledgeId, wasActive ? -1 : 1);
    setIsUpdating(null);
  };

  const totalParticipants = pledges.reduce((sum, p) => sum + p.participantsCount, 0);
  const totalCo2Offset = pledges
    .reduce((sum, p) => sum + p.co2OffsetKgPerDay * (p.participantsCount / 50), 0)
    .toFixed(1);
  const totalPm25Offset = pledges
    .reduce((sum, p) => sum + p.pm25OffsetGramsPerDay * (p.participantsCount / 50), 0)
    .toFixed(0);

  return (
    <section
      aria-labelledby="community-pledges-heading"
      className="border-t border-ink-700 pt-4 space-y-3"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2
          id="community-pledges-heading"
          className="text-body font-semibold text-ink-100 flex items-center gap-2"
        >
          <Users className="w-4 h-4 text-accent-ink" aria-hidden="true" />
          <span>Neighborhood Clean-Air Pledges</span>
        </h2>
        <span className="text-caption text-ink-400">
          {totalParticipants.toLocaleString()} joined
        </span>
      </div>

      <p className="text-caption text-ink-300">
        Collective community actions synced to Cloud Firestore. Estimated daily neighborhood offset:
        ~{totalCo2Offset} kg CO₂ and ~{totalPm25Offset} g toxic particulate dust.
      </p>

      <div className="surface-card divide-y divide-ink-700 py-1 px-4">
        {pledges.map((pledge) => {
          const isJoined = activePledges.has(pledge.id);
          return (
            <div key={pledge.id} className="py-3 flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-body font-medium text-ink-100">{pledge.title}</span>
                </div>
                <p className="text-caption text-ink-400">{pledge.description}</p>
                <div className="flex items-center gap-3 text-caption text-ink-500 pt-0.5">
                  <span>{pledge.participantsCount} neighbors pledged</span>
                  {pledge.pm25OffsetGramsPerDay > 0 && (
                    <span>· ~{pledge.pm25OffsetGramsPerDay} g PM2.5/day saved</span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => togglePledge(pledge.id)}
                disabled={isUpdating === pledge.id}
                aria-pressed={isJoined}
                aria-label={`${isJoined ? 'Leave' : 'Join'} pledge: ${pledge.title}`}
                className={`min-h-[44px] min-w-[44px] px-3 rounded-lg flex items-center gap-1.5 text-caption font-medium transition-colors flex-shrink-0 ${
                  isJoined
                    ? 'bg-accent/20 text-accent-ink border border-accent/40'
                    : 'bg-ink-800 text-ink-300 hover:text-ink-100 border border-ink-700'
                }`}
              >
                {isJoined ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-accent-ink" aria-hidden="true" />
                    <span>Pledged</span>
                  </>
                ) : (
                  <>
                    <Circle className="w-4 h-4 text-ink-400" aria-hidden="true" />
                    <span>Pledge</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {user && (
        <div className="flex items-center gap-1.5 text-caption text-accent-ink">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Pledges linked to your Firebase verified session</span>
        </div>
      )}
    </section>
  );
}
