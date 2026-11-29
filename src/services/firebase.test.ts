import { describe, it, expect } from 'vitest';
import {
  firebaseConfig,
  isFirebaseConfigured,
  DEFAULT_COMMUNITY_PLEDGES,
  firebaseAuthService,
  firestoreSyncService,
} from './firebase';

describe('Firebase Client Service', () => {
  it('exposes valid Firebase configuration for vayucare-ai', () => {
    expect(firebaseConfig.projectId).toBe('vayucare-ai');
    expect(firebaseConfig.authDomain).toBe('vayucare-ai.firebaseapp.com');
    expect(firebaseConfig.apiKey).toMatch(/^AIza/);
    expect(isFirebaseConfigured()).toBe(true);
    expect(firebaseAuthService.getProjectId()).toBe('vayucare-ai');
  });

  it('provides default community clean-air pledges with positive offsets', () => {
    expect(DEFAULT_COMMUNITY_PLEDGES.length).toBeGreaterThanOrEqual(4);
    for (const pledge of DEFAULT_COMMUNITY_PLEDGES) {
      expect(pledge.id).toBeDefined();
      expect(pledge.title).toBeDefined();
      expect(pledge.participantsCount).toBeGreaterThan(0);
      expect(pledge.co2OffsetKgPerDay).toBeGreaterThanOrEqual(0);
    }
  });

  it('handles offline fallback gracefully for authentication and firestore', async () => {
    // Unauthenticated user profile fetch returns null safely
    const profile = await firestoreSyncService.getUserProfile('');
    expect(profile).toBeNull();

    // Default community pledges returned on empty or offline Firestore
    const pledges = await firestoreSyncService.getCommunityPledges();
    expect(pledges.length).toBeGreaterThanOrEqual(4);
  });
});
