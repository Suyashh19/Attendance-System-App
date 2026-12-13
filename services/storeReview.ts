import * as SecureStore from 'expo-secure-store';
import * as StoreReview from 'expo-store-review';
import { create } from 'zustand';
import { openAppStore } from './versionCheck';

export const SUPPORT_EMAIL = 'spgroup177@gmail.com';
export const REVIEW_MILESTONE_COUNT = 10;
export const REVIEW_COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000;

const REVIEW_STORAGE_KEY = 'app_review_prompt_state';
const READ_TIMEOUT_MS = 3000;

export interface ReviewPromptState {
  successCount: number;
  lastPromptedAt: number | null;
  optedOut: boolean;
}

export const DEFAULT_REVIEW_STATE: ReviewPromptState = {
  successCount: 0,
  lastPromptedAt: null,
  optedOut: false,
};

/** Parses persisted review prompt metadata safely. */
export function parseReviewState(raw: string | null | undefined): ReviewPromptState {
  if (!raw) return DEFAULT_REVIEW_STATE;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_REVIEW_STATE;
    return {
      successCount:
        typeof parsed.successCount === 'number' && parsed.successCount >= 0
          ? Math.floor(parsed.successCount)
          : 0,
      lastPromptedAt:
        typeof parsed.lastPromptedAt === 'number' && Number.isFinite(parsed.lastPromptedAt)
          ? parsed.lastPromptedAt
          : null,
      optedOut: Boolean(parsed.optedOut),
    };
  } catch {
    return DEFAULT_REVIEW_STATE;
  }
}

/** Returns true when a milestone is reached, the user hasn't opted out, and cooldown elapsed. */
export function shouldPromptForReview(state: ReviewPromptState, nowMs = Date.now()): boolean {
  if (state.optedOut) return false;
  if (state.successCount < REVIEW_MILESTONE_COUNT) return false;
  if (state.lastPromptedAt !== null && nowMs - state.lastPromptedAt < REVIEW_COOLDOWN_MS) {
    return false;
  }
  return true;
}

async function readReviewState(): Promise<ReviewPromptState> {
  try {
    const raw = await Promise.race<string | null>([
      SecureStore.getItemAsync(REVIEW_STORAGE_KEY),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), READ_TIMEOUT_MS)),
    ]);
    return parseReviewState(raw);
  } catch {
    return DEFAULT_REVIEW_STATE;
  }
}

async function writeReviewState(state: ReviewPromptState): Promise<void> {
  try {
    await SecureStore.setItemAsync(REVIEW_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write errors so core flows never fail
  }
}

/**
 * Triggers Google Play / App Store's native in-app review dialog when available,
 * falling back to opening the Play Store listing in Expo Go or sideloaded builds.
 */
export async function requestNativeOrStoreReview(): Promise<'in_app' | 'store_link'> {
  try {
    const [hasAction, isAvailable] = await Promise.all([
      StoreReview.hasAction(),
      StoreReview.isAvailableAsync(),
    ]);
    if (hasAction && isAvailable) {
      await StoreReview.requestReview();
      return 'in_app';
    }
  } catch {
    // Fall back to direct store link if native review sheet throws
  }
  await openAppStore();
  return 'store_link';
}

interface ReviewPromptStore {
  pendingPrompt: boolean;
  recordPositiveMoment: () => Promise<boolean>;
  markPromptHandled: (optOut?: boolean) => Promise<void>;
  clearPendingPrompt: () => void;
}

export const useReviewPromptStore = create<ReviewPromptStore>((set) => ({
  pendingPrompt: false,

  recordPositiveMoment: async () => {
    const current = await readReviewState();
    const updated: ReviewPromptState = {
      ...current,
      successCount: current.successCount + 1,
    };
    await writeReviewState(updated);
    const shouldShow = shouldPromptForReview(updated);
    if (shouldShow) {
      set({ pendingPrompt: true });
    }
    return shouldShow;
  },

  markPromptHandled: async (optOut = false) => {
    set({ pendingPrompt: false });
    const current = await readReviewState();
    const updated: ReviewPromptState = {
      ...current,
      lastPromptedAt: Date.now(),
      optedOut: current.optedOut || optOut,
    };
    await writeReviewState(updated);
  },

  clearPendingPrompt: () => set({ pendingPrompt: false }),
}));
