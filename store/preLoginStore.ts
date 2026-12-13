import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

export const PRE_LOGIN_INTRO_KEY = 'pre_login_intro_seen_v1';
const HYDRATE_TIMEOUT_MS = 1500;

export type PreferredRole = 'faculty' | 'student';

interface PreLoginState {
  hasSeenIntro: boolean;
  isHydrated: boolean;
  preferredRole: PreferredRole | null;
  hydrate: () => Promise<void>;
  markIntroSeen: () => Promise<void>;
  setPreferredRole: (role: PreferredRole) => void;
}

async function readWithTimeout(key: string): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      SecureStore.getItemAsync(key),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), HYDRATE_TIMEOUT_MS);
      }),
    ]);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const usePreLoginStore = create<PreLoginState>((set) => ({
  hasSeenIntro: false,
  isHydrated: false,
  preferredRole: null,

  hydrate: async () => {
    const val = await readWithTimeout(PRE_LOGIN_INTRO_KEY);
    set({ hasSeenIntro: val === 'true', isHydrated: true });
  },

  markIntroSeen: async () => {
    set({ hasSeenIntro: true });
    try {
      await SecureStore.setItemAsync(PRE_LOGIN_INTRO_KEY, 'true');
    } catch {
      // Non-fatal if keystore write fails
    }
  },

  setPreferredRole: (role) => {
    set({ preferredRole: role });
  },
}));
