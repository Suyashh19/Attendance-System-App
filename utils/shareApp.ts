import { Share } from 'react-native';

export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.suyashpatil.attendance';

/** Opens the system share sheet so students or faculty can share the app with colleagues. */
export async function shareAppWithFaculty(): Promise<void> {
  try {
    await Share.share({
      message: `Hello,\nTry Attendance System for fast, proxy-free class attendance in 10–15 seconds without paper roll calls.\n\n${PLAY_STORE_URL}`,
    });
  } catch {
    // Share sheet dismissed or unavailable
  }
}
