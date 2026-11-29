// ============================================================
// src/services/firebase.ts
// Production Firebase 11 Client Integration for VayuCare AI
// Authentication, Cloud Firestore & Resilient Local Fallback Engine
// ============================================================

import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signOut,
  updateProfile,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  updateDoc,
  increment,
  type Firestore,
} from 'firebase/firestore';
import type { UserProfile } from '../types';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export const firebaseConfig: FirebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDQkx2oEI7gzjZrcjRZpsDjroONjwrIRlQ',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'vayucare-ai.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'vayucare-ai',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'vayucare-ai.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '288985678021',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:288985678021:web:93e4b611091b2f26ee70ac',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-VYHWL3K10J',
};

export function isFirebaseConfigured(): boolean {
  return (
    Boolean(firebaseConfig.apiKey) &&
    firebaseConfig.apiKey !== 'AIzaSyExampleKey1234567890' &&
    Boolean(firebaseConfig.projectId)
  );
}

let auth: Auth | null = null;
let db: Firestore | null = null;

try {
  if (typeof window !== 'undefined') {
    const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  }
} catch (err) {
  console.warn('[VayuCare Firebase] Initialized in resilient fallback mode:', err);
}

export { auth as firebaseAuth, db as firebaseDb };

export interface CommunityPledge {
  id: string;
  title: string;
  description: string;
  co2OffsetKgPerDay: number;
  pm25OffsetGramsPerDay: number;
  participantsCount: number;
  category: 'transport' | 'household' | 'community';
}

export const DEFAULT_COMMUNITY_PLEDGES: CommunityPledge[] = [
  {
    id: 'pledge-public-transit',
    title: 'Switch to Metro or Enclosed AC Bus',
    description: 'Bypass diesel traffic corridors during morning and evening rush hours.',
    co2OffsetKgPerDay: 2.4,
    pm25OffsetGramsPerDay: 18.5,
    participantsCount: 342,
    category: 'transport',
  },
  {
    id: 'pledge-no-open-burning',
    title: 'Zero Open Waste & Leaf Burning',
    description: 'Report or eliminate localized smoldering heaps in the neighborhood.',
    co2OffsetKgPerDay: 5.1,
    pm25OffsetGramsPerDay: 45.0,
    participantsCount: 512,
    category: 'community',
  },
  {
    id: 'pledge-wet-sweep',
    title: 'Twice-Daily Porch & Road Wet-Mopping',
    description: 'Suppress resuspension of toxic PM10 road dust before early morning inversion.',
    co2OffsetKgPerDay: 0.8,
    pm25OffsetGramsPerDay: 22.0,
    participantsCount: 289,
    category: 'household',
  },
  {
    id: 'pledge-vulnerable-check',
    title: 'Senior & Child Smog Check-In',
    description:
      'Ensure vulnerable neighbors have sealed windows and adequate medicine during Severe AQI spikes.',
    co2OffsetKgPerDay: 0.0,
    pm25OffsetGramsPerDay: 0.0,
    participantsCount: 198,
    category: 'community',
  },
];

// Authentication Service Facade with Graceful Fallback
export const firebaseAuthService = {
  isConfigured(): boolean {
    return isFirebaseConfigured();
  },

  getProjectId(): string {
    return firebaseConfig.projectId;
  },

  async login(email: string, pass: string): Promise<{ user: User | null; error?: string }> {
    if (isFirebaseConfigured() && auth) {
      try {
        const cred = await signInWithEmailAndPassword(auth, email, pass);
        return { user: cred.user };
      } catch (err: unknown) {
        const firebaseErr = err as { code?: string; message?: string };
        return { user: null, error: firebaseErr.message || 'Login failed' };
      }
    }
    return { user: null, error: 'Firebase Auth is not configured' };
  },

  async signup(
    email: string,
    pass: string,
    name?: string
  ): Promise<{ user: User | null; error?: string }> {
    if (isFirebaseConfigured() && auth) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, pass);
        if (name && cred.user) {
          try {
            await updateProfile(cred.user, { displayName: name });
          } catch {
            // Profile update non-fatal
          }
        }
        return { user: cred.user };
      } catch (err: unknown) {
        const firebaseErr = err as { code?: string; message?: string };
        return { user: null, error: firebaseErr.message || 'Signup failed' };
      }
    }
    return { user: null, error: 'Firebase Auth is not configured' };
  },

  async loginAnonymous(): Promise<{ user: User | null; error?: string }> {
    if (isFirebaseConfigured() && auth) {
      try {
        const cred = await signInAnonymously(auth);
        return { user: cred.user };
      } catch (err: unknown) {
        const firebaseErr = err as { code?: string; message?: string };
        return { user: null, error: firebaseErr.message || 'Guest sign-in failed' };
      }
    }
    return { user: null, error: 'Firebase Auth is not configured' };
  },

  async logout(): Promise<void> {
    if (auth) {
      try {
        await signOut(auth);
      } catch {
        // Sign-out error non-fatal
      }
    }
  },

  onAuthStateChange(callback: (user: User | null) => void): () => void {
    if (auth) {
      return onAuthStateChanged(auth, callback);
    }
    callback(null);
    return () => {};
  },
};

// Cloud Firestore Sync Service
export const firestoreSyncService = {
  async saveUserProfile(userId: string, profile: UserProfile): Promise<boolean> {
    if (!db || !userId) return false;
    try {
      const userRef = doc(db, 'users', userId);
      await setDoc(
        userRef,
        {
          profile,
          lastSyncedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return true;
    } catch (err) {
      console.warn('[Firestore] Profile sync failed, saved locally:', err);
      return false;
    }
  },

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    if (!db || !userId) return null;
    try {
      const userRef = doc(db, 'users', userId);
      const snapshot = await getDoc(userRef);
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data?.profile && typeof data.profile.city === 'string') {
          return data.profile as UserProfile;
        }
      }
      return null;
    } catch {
      return null;
    }
  },

  async getCommunityPledges(): Promise<CommunityPledge[]> {
    if (!db) return DEFAULT_COMMUNITY_PLEDGES;
    try {
      const pledgesCol = collection(db, 'community_pledges');
      const snapshot = await getDocs(pledgesCol);
      if (snapshot.empty) {
        return DEFAULT_COMMUNITY_PLEDGES;
      }
      return snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<CommunityPledge, 'id'>),
      }));
    } catch {
      return DEFAULT_COMMUNITY_PLEDGES;
    }
  },

  async togglePledge(pledgeId: string, incrementBy: 1 | -1 = 1): Promise<void> {
    if (!db) return;
    try {
      const pledgeRef = doc(db, 'community_pledges', pledgeId);
      await updateDoc(pledgeRef, {
        participantsCount: increment(incrementBy),
      });
    } catch {
      // Local counter only
    }
  },
};
