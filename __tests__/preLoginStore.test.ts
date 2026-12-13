jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
}));

import * as SecureStore from 'expo-secure-store';
import { usePreLoginStore, PRE_LOGIN_INTRO_KEY } from '../store/preLoginStore';

describe('usePreLoginStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePreLoginStore.setState({
      hasSeenIntro: false,
      isHydrated: false,
      preferredRole: null,
    });
  });

  it('hydrates hasSeenIntro as false for a fresh install', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce(null);

    await usePreLoginStore.getState().hydrate();

    expect(SecureStore.getItemAsync).toHaveBeenCalledWith(PRE_LOGIN_INTRO_KEY);
    expect(usePreLoginStore.getState().hasSeenIntro).toBe(false);
    expect(usePreLoginStore.getState().isHydrated).toBe(true);
  });

  it('hydrates hasSeenIntro as true when previously seen', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce('true');

    await usePreLoginStore.getState().hydrate();

    expect(usePreLoginStore.getState().hasSeenIntro).toBe(true);
    expect(usePreLoginStore.getState().isHydrated).toBe(true);
  });

  it('marks intro seen and persists to SecureStore', async () => {
    await usePreLoginStore.getState().markIntroSeen();

    expect(usePreLoginStore.getState().hasSeenIntro).toBe(true);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(PRE_LOGIN_INTRO_KEY, 'true');
  });

  it('stores preferred role selected during onboarding', () => {
    usePreLoginStore.getState().setPreferredRole('faculty');
    expect(usePreLoginStore.getState().preferredRole).toBe('faculty');

    usePreLoginStore.getState().setPreferredRole('student');
    expect(usePreLoginStore.getState().preferredRole).toBe('student');
  });
});
