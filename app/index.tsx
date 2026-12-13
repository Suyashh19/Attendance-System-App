import { Redirect } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import { usePreLoginStore } from '../store/preLoginStore';

export default function Index() {
 const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
 const hasSeenIntro = usePreLoginStore((s) => s.hasSeenIntro);

 // This root index file is mandatory for Expo Router to match the "/" route.
 // We use a Redirect for a smooth transition to the appropriate group.
 if (isAuthenticated) {
 return <Redirect href="/(tabs)/home" />;
 }

 if (!hasSeenIntro) {
 return <Redirect href="/(auth)/welcome" />;
 }

 return <Redirect href="/(auth)/login" />;
}
