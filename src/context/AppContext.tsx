import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
} from 'react';
import type { AQIData, UserProfile, GuidanceData, ChatMessage } from '../types';
import { fetchAQI, fetchStationByUid, fetchAQIByGeo } from '../services/aqiService';
import { fetchGuidance } from '../services/geminiService';
import { DEMO_PRESETS } from '../constants/presets';
import {
  loadSavedProfile,
  persistProfile,
  loadCachedAQI,
  saveCachedAQI,
  loadCachedGuidance,
  saveCachedGuidance,
  loadCachedStation,
  saveCachedStation,
  loadSavedChat,
  persistChat,
  loadSavedTheme,
  persistTheme,
  type ThemeMode,
} from '../utils/storage';
import { firebaseAuthService, firestoreSyncService } from '../services/firebase';
import type { User } from 'firebase/auth';

interface AppState {
  profile: UserProfile;
  aqiData: AQIData | null;
  guidanceData: GuidanceData | null;
  guidanceSource: string;
  chatMessages: ChatMessage[];
  isLoadingAQI: boolean;
  isLoadingGuidance: boolean;
  isLocating: boolean;
  aqiError: string | null;
  guidanceError: string | null;
  activeTab: 'routine' | 'indoor' | 'sustainable';
  chatOpen: boolean;
  theme: ThemeMode;
  user: User | null;
  isCloudSynced: boolean;
}

interface AppContextType extends AppState {
  setProfile: (profile: UserProfile) => void;
  loadPreset: (presetId: string) => void;
  refreshAQI: (force?: boolean) => void;
  selectStation: (uid: number, stationCity?: string) => Promise<void>;
  selectCurrentLocation: () => Promise<void>;
  addChatMessage: (msg: ChatMessage) => void;
  clearChat: () => void;
  setActiveTab: (tab: 'routine' | 'indoor' | 'sustainable') => void;
  setChatOpen: (open: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  signInAnonymous: () => Promise<void>;
  signInEmail: (email: string, pass: string) => Promise<{ user: User | null; error?: string }>;
  signUpEmail: (
    email: string,
    pass: string,
    name?: string
  ) => Promise<{ user: User | null; error?: string }>;
  signOut: () => Promise<void>;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfileState] = useState<UserProfile>(loadSavedProfile);
  const [aqiData, setAqiData] = useState<AQIData | null>(() => {
    const p = loadSavedProfile();
    return loadCachedAQI(p.city);
  });
  const [guidanceData, setGuidanceData] = useState<GuidanceData | null>(() => {
    const p = loadSavedProfile();
    return loadCachedGuidance(p.city, p)?.data ?? null;
  });
  const [guidanceSource, setGuidanceSource] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(loadSavedChat);
  const [isLoadingAQI, setIsLoadingAQI] = useState(false);
  const [isLoadingGuidance, setIsLoadingGuidance] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [aqiError, setAqiError] = useState<string | null>(null);
  const [guidanceError, setGuidanceError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'routine' | 'indoor' | 'sustainable'>('routine');
  const [chatOpen, setChatOpen] = useState(false);
  const [theme, setThemeState] = useState<ThemeMode>(loadSavedTheme);
  const [user, setUser] = useState<User | null>(null);
  const [isCloudSynced, setIsCloudSynced] = useState<boolean>(false);

  const profileRef = useRef(profile);
  const aqiDataRef = useRef(aqiData);

  // Synchronize Firebase Auth state and Cloud Firestore profile
  useEffect(() => {
    const unsubscribe = firebaseAuthService.onAuthStateChange(async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setIsCloudSynced(true);
        const cloudProfile = await firestoreSyncService.getUserProfile(firebaseUser.uid);
        if (cloudProfile && cloudProfile.city) {
          setProfileState(cloudProfile);
          persistProfile(cloudProfile);
        } else {
          await firestoreSyncService.saveUserProfile(firebaseUser.uid, profileRef.current);
        }
      } else {
        setIsCloudSynced(false);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    persistTheme(theme);
  }, [theme]);

  useEffect(() => {
    const cityLabel = aqiData?.city || profile.city;
    if (cityLabel) {
      document.title = `${cityLabel} Live Air Quality & CPCB AQI — VayuCare AI`;
    }
  }, [aqiData?.city, profile.city]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    aqiDataRef.current = aqiData;
  }, [aqiData]);

  // Monotonic request IDs and AbortControllers prevent stale responses and race conditions
  const aqiReqIdRef = useRef(0);
  const guidanceReqIdRef = useRef(0);
  const aqiAbortRef = useRef<AbortController | null>(null);
  const guidanceAbortRef = useRef<AbortController | null>(null);
  // Prevents city-change effect from overwriting an explicit station or GPS selection
  const skipNextCityFetchRef = useRef(false);
  // Prevents profile-options effect from firing a redundant guidance call on the same render as a city change
  const lastFetchedCityRef = useRef<string | null>(null);

  const loadGuidance = useCallback(
    async (targetProfile: UserProfile, data: AQIData, silentError = false) => {
      guidanceAbortRef.current?.abort();
      const controller = new AbortController();
      guidanceAbortRef.current = controller;
      const reqId = ++guidanceReqIdRef.current;

      setIsLoadingGuidance(true);
      if (!silentError) setGuidanceError(null);

      try {
        const guidance = await fetchGuidance(targetProfile, data, controller.signal);
        if (reqId !== guidanceReqIdRef.current) return;
        setGuidanceData(guidance.data);
        setGuidanceSource(guidance.source);
        saveCachedGuidance(targetProfile.city, targetProfile, guidance, data.aqi);
        setGuidanceError(null);
      } catch (err) {
        if (isAbortError(err) || reqId !== guidanceReqIdRef.current) return;
        if (!silentError) {
          setGuidanceError('Failed to load AI guidance.');
        }
      } finally {
        if (reqId === guidanceReqIdRef.current) {
          setIsLoadingGuidance(false);
        }
      }
    },
    []
  );

  const refreshAQI = useCallback(
    async (force = false) => {
      const activeProfile = profileRef.current;
      aqiAbortRef.current?.abort();
      const controller = new AbortController();
      aqiAbortRef.current = controller;
      const reqId = ++aqiReqIdRef.current;

      // Instant load: surface cached telemetry & cached guidance synchronously so screen never flashes
      const cached = loadCachedAQI(activeProfile.city);
      if (cached) {
        setAqiData(cached);
      }
      const cachedGuidance = loadCachedGuidance(activeProfile.city, activeProfile);
      if (cachedGuidance) {
        setGuidanceData(cachedGuidance.data);
        setGuidanceSource(cachedGuidance.source);
        setGuidanceError(null);
      }

      setIsLoadingAQI(true);
      setAqiError(null);
      lastFetchedCityRef.current = activeProfile.city;

      try {
        const data = await fetchAQI(activeProfile.city, controller.signal);
        if (reqId !== aqiReqIdRef.current) return;
        const freshData: AQIData = { ...data, cachedAt: undefined };
        saveCachedAQI(activeProfile.city, freshData);
        setAqiData(freshData);

        const guidanceStillFresh =
          !force && Boolean(cachedGuidance) && cachedGuidance?.cachedAqi === freshData.aqi;
        if (!guidanceStillFresh) {
          await loadGuidance(profileRef.current, freshData);
        }
      } catch (err) {
        if (isAbortError(err) || reqId !== aqiReqIdRef.current) return;
        setAqiError(
          cached
            ? 'Could not refresh live telemetry — showing cached reading.'
            : 'Could not load AQI data. Showing estimated values.'
        );
      } finally {
        if (reqId === aqiReqIdRef.current) {
          setIsLoadingAQI(false);
        }
      }
    },
    [loadGuidance]
  );

  const syncCityFromStation = useCallback((resolvedCity: string | undefined): UserProfile => {
    const currentProfile = profileRef.current;
    const newCity = resolvedCity || currentProfile.city;
    if (!newCity || newCity === currentProfile.city) {
      return currentProfile;
    }
    const nextProfile = { ...currentProfile, city: newCity };
    skipNextCityFetchRef.current = true;
    lastFetchedCityRef.current = newCity;
    setProfileState(nextProfile);
    persistProfile(nextProfile);
    return nextProfile;
  }, []);

  const selectStation = useCallback(
    async (uid: number, stationCity?: string) => {
      aqiAbortRef.current?.abort();
      const controller = new AbortController();
      aqiAbortRef.current = controller;
      const reqId = ++aqiReqIdRef.current;

      const cachedStation = loadCachedStation(uid);
      if (cachedStation) {
        setAqiData(cachedStation);
        syncCityFromStation(stationCity || cachedStation.city);
      }

      setIsLoadingAQI(true);
      setAqiError(null);

      try {
        const data = await fetchStationByUid(uid, controller.signal);
        if (reqId !== aqiReqIdRef.current) return;

        saveCachedStation(uid, data);
        setAqiData(data);
        const nextProfile = syncCityFromStation(stationCity || data.city);
        await loadGuidance(nextProfile, data);
      } catch (err) {
        if (isAbortError(err) || reqId !== aqiReqIdRef.current) return;
        setAqiError('Could not load station data.');
      } finally {
        if (reqId === aqiReqIdRef.current) {
          setIsLoadingAQI(false);
        }
      }
    },
    [loadGuidance, syncCityFromStation]
  );

  const selectCurrentLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      setAqiError('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    setIsLoadingAQI(true);
    setAqiError(null);

    return new Promise<void>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          aqiAbortRef.current?.abort();
          const controller = new AbortController();
          aqiAbortRef.current = controller;
          const reqId = ++aqiReqIdRef.current;

          try {
            const { latitude, longitude } = position.coords;
            const data = await fetchAQIByGeo(latitude, longitude, controller.signal);
            if (reqId !== aqiReqIdRef.current) {
              resolve();
              return;
            }

            if (!data) throw new Error('Could not fetch air quality for your location.');

            saveCachedAQI(data.city, data);
            setAqiData(data);
            const nextProfile = syncCityFromStation(data.city);
            await loadGuidance(nextProfile, data);
            resolve();
          } catch (err: unknown) {
            if (isAbortError(err) || reqId !== aqiReqIdRef.current) {
              resolve();
              return;
            }
            const msg =
              err instanceof Error ? err.message : 'Could not fetch air quality for your location.';
            setAqiError(msg);
            reject(err);
          } finally {
            setIsLocating(false);
            if (reqId === aqiReqIdRef.current) {
              setIsLoadingAQI(false);
            }
          }
        },
        (error) => {
          setIsLocating(false);
          setIsLoadingAQI(false);
          let message = 'Location access was denied.';
          if (error.code === error.TIMEOUT) message = 'Location request timed out.';
          if (error.code === error.POSITION_UNAVAILABLE)
            message = 'Location information unavailable.';
          setAqiError(message);
          reject(new Error(message));
        },
        { timeout: 8000, maximumAge: 60000, enableHighAccuracy: true }
      );
    });
  }, [loadGuidance, syncCityFromStation]);

  const setProfile = useCallback(
    (newProfile: UserProfile) => {
      setProfileState(newProfile);
      persistProfile(newProfile);
      if (user?.uid) {
        firestoreSyncService.saveUserProfile(user.uid, newProfile).catch(() => {});
      }
    },
    [user]
  );

  const signInAnonymous = useCallback(async () => {
    const res = await firebaseAuthService.loginAnonymous();
    if (res.user) {
      setUser(res.user);
      setIsCloudSynced(true);
    }
  }, []);

  const signInEmail = useCallback(async (email: string, pass: string) => {
    return firebaseAuthService.login(email, pass);
  }, []);

  const signUpEmail = useCallback(async (email: string, pass: string, name?: string) => {
    return firebaseAuthService.signup(email, pass, name);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseAuthService.logout();
    setUser(null);
    setIsCloudSynced(false);
  }, []);

  const loadPreset = useCallback(
    (presetId: string) => {
      const preset = DEMO_PRESETS.find((p) => p.id === presetId);
      if (preset) {
        setProfile(preset.profile);
      }
    },
    [setProfile]
  );

  const addChatMessage = useCallback((msg: ChatMessage) => {
    setChatMessages((prev) => {
      const next = [...prev, msg].slice(-20);
      persistChat(next);
      return next;
    });
  }, []);

  const clearChat = useCallback(() => {
    setChatMessages([]);
    persistChat([]);
  }, []);

  // Load AQI on mount and whenever city changes via search/quick-chip/preset
  useEffect(() => {
    if (skipNextCityFetchRef.current) {
      skipNextCityFetchRef.current = false;
      return;
    }
    refreshAQI();
  }, [profile.city, refreshAQI]);

  // Update AI guidance when non-city household/commute options change (coalesced with short debounce)
  useEffect(() => {
    const currentAqi = aqiDataRef.current;
    if (!currentAqi || lastFetchedCityRef.current !== profile.city) return;

    const cachedGuidance = loadCachedGuidance(profile.city, profile);
    if (cachedGuidance && cachedGuidance.cachedAqi === currentAqi.aqi) {
      setGuidanceData(cachedGuidance.data);
      setGuidanceSource(cachedGuidance.source);
      return;
    }

    const timer = setTimeout(() => {
      loadGuidance(profileRef.current, currentAqi, true);
    }, 180);
    return () => clearTimeout(timer);
  }, [profile, loadGuidance]);

  // Abort any pending requests on unmount
  useEffect(() => {
    return () => {
      aqiAbortRef.current?.abort();
      guidanceAbortRef.current?.abort();
    };
  }, []);

  const value = useMemo<AppContextType>(
    () => ({
      profile,
      aqiData,
      guidanceData,
      guidanceSource,
      chatMessages,
      isLoadingAQI,
      isLoadingGuidance,
      isLocating,
      aqiError,
      guidanceError,
      activeTab,
      chatOpen,
      theme,
      user,
      isCloudSynced,
      setProfile,
      loadPreset,
      refreshAQI,
      selectStation,
      selectCurrentLocation,
      addChatMessage,
      clearChat,
      setActiveTab,
      setChatOpen,
      setTheme,
      toggleTheme,
      signInAnonymous,
      signInEmail,
      signUpEmail,
      signOut,
    }),
    [
      profile,
      aqiData,
      guidanceData,
      guidanceSource,
      chatMessages,
      isLoadingAQI,
      isLoadingGuidance,
      isLocating,
      aqiError,
      guidanceError,
      activeTab,
      chatOpen,
      theme,
      user,
      isCloudSynced,
      setProfile,
      loadPreset,
      refreshAQI,
      selectStation,
      selectCurrentLocation,
      addChatMessage,
      clearChat,
      setTheme,
      toggleTheme,
      signInAnonymous,
      signInEmail,
      signUpEmail,
      signOut,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
