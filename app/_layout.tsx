import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { View, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { colors } from '../constants/theme';
import { queryClient, queryPersister, CACHE_MAX_AGE } from '../services/queryClient';
import { warmUpServer } from '../services/api';
import { ServerWakeBanner } from '../components/ServerWakeBanner';
import { DialogHost } from '../components/DialogHost';
import { AppUpdateModal } from '../components/AppUpdateModal';
import { useSettingsStore } from '../store/settingsStore';
import { usePreLoginStore } from '../store/preLoginStore';
import { UnoInteractiveAssistant } from '../components/onboarding/UnoInteractiveAssistant';

import '../global.css';

// Wake the free-tier server while the splash screen is still up
warmUpServer();

// Same page colour behind every screen, so nothing flashes white during transitions
const appTheme = {
 ...DefaultTheme,
 colors: { ...DefaultTheme.colors, background: colors.bg, card: colors.card, text: colors.text, border: colors.border, primary: colors.primary },
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync().catch(() => null);

function AuthRedirectHandler() {
 const { isAuthenticated, isHydrated } = useAuthStore();
 const { hasSeenIntro, isHydrated: isIntroHydrated } = usePreLoginStore();
 const segments = useSegments();
 const router = useRouter();
 const navigationState = useRootNavigationState();

 useEffect(() => {
 // Wait until navigation is mounted and auth + intro state are hydrated
 if (!navigationState?.key || !isHydrated || !isIntroHydrated) return;

 const inAuthGroup = segments[0] === '(auth)';
 const isForgotPassword = segments[segments.length - 1] === 'forgot-password';
 const targetAuthRoute = hasSeenIntro ? '/(auth)/login' : '/(auth)/welcome';

 if (!isAuthenticated && !inAuthGroup) {
 if (segments[segments.length - 1] !== 'login' && segments[segments.length - 1] !== 'welcome') {
 const timer = setTimeout(() => {
 router.replace(targetAuthRoute);
 }, 1);
 return () => clearTimeout(timer);
 }
 } else if (isAuthenticated && inAuthGroup && !isForgotPassword) {
 const timer = setTimeout(() => {
 router.replace('/(tabs)/home');
 }, 1);
 return () => clearTimeout(timer);
 }
 }, [isAuthenticated, segments, navigationState?.key, isHydrated, hasSeenIntro, isIntroHydrated]);

 return null;
}

function RootLayoutNav() {
  const navigationState = useRootNavigationState();
  const isNavReady = !!navigationState?.key;

  return (
    <ThemeProvider value={appTheme}>
      <AuthRedirectHandler />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="subject/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="lecture-detail" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="leave" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="leave-requests" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
      </Stack>
      {isNavReady && <UnoInteractiveAssistant />}
    </ThemeProvider>
  );
}

export default function RootLayout() {
 const [isReady, setIsReady] = useState(false);
 const { hydrate } = useAuthStore();
 // If the fonts fail to load the app still opens, in the system font
 const [fontsLoaded, fontError] = useFonts({
 PlusJakartaSans_400Regular,
 PlusJakartaSans_500Medium,
 PlusJakartaSans_600SemiBold,
 PlusJakartaSans_700Bold,
 PlusJakartaSans_800ExtraBold,
 });
 const fontsReady = fontsLoaded || !!fontError;

 useEffect(() => {
 async function init() {
 try {
 await Promise.all([hydrate(), useSettingsStore.getState().hydrate(), usePreLoginStore.getState().hydrate()]);
 } catch (err) {
 console.warn('[RootLayout] Hydration error:', err);
 } finally {
 setIsReady(true);
 }
 }
 init();
 }, [hydrate]);

 // Hide the splash screen only after hydration, and once the fonts are in
 useEffect(() => {
 if (isReady && fontsReady) SplashScreen.hideAsync().catch(() => null);
 }, [isReady, fontsReady]);

 // Keep Android 3-button system navigation icons dark against the light app background
 useEffect(() => {
   if (Platform.OS === 'android') {
     try {
       NavigationBar.setStyle('light');
     } catch {
       // Ignore on unsupported environments
     }
   }
 }, []);

 if (!isReady || !fontsReady) {
 return null;
 }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <View className="flex-1 bg-light">
          <StatusBar style="light" />
          <PersistQueryClientProvider
            client={queryClient}
            persistOptions={{ persister: queryPersister, maxAge: CACHE_MAX_AGE }}
          >
            <RootLayoutNav />
          </PersistQueryClientProvider>
          <ServerWakeBanner />
          <DialogHost />
          <AppUpdateModal />
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
