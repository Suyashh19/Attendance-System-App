import { DEFAULT_CALENDAR, validateCalendar, type SemesterCalendar } from './academicYear';

/** Which view the faculty's Subjects tab opens on. */
export type HomeStart = 'semester' | 'years';

/** Allowed attendance code window in seconds (10s to 1 minute). */
export const MIN_SESSION_SECONDS = 10;
export const MAX_SESSION_SECONDS = 60;
export const SESSION_SECONDS_OPTIONS = [10, 15, 30] as const;

export interface AppSettings {
  /** The months each semester runs (faculty) */
  calendar: SemesterCalendar;
  /** Ask "Start attendance?" before opening a session (faculty) */
  confirmStart: boolean;
  /** Open the Subjects tab inside the running semester, or on the list of academic years (faculty) */
  homeStart: HomeStart;
  /** Seconds the attendance window stays open when this faculty starts a session */
  sessionSeconds: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  calendar: DEFAULT_CALENDAR,
  confirmStart: true,
  homeStart: 'semester',
  sessionSeconds: 15,
};

/** Saved settings read back from the phone. Anything missing or unusable falls back to its default. */
export function parseSettings(raw: string | null | undefined): AppSettings {
  if (!raw) return DEFAULT_SETTINGS;

  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (!data || typeof data !== 'object') return DEFAULT_SETTINGS;

  const calendar: SemesterCalendar = {
    oddStart: data.calendar?.oddStart,
    oddEnd: data.calendar?.oddEnd,
    evenStart: data.calendar?.evenStart,
    evenEnd: data.calendar?.evenEnd,
  };

  return {
    calendar: validateCalendar(calendar) ? DEFAULT_CALENDAR : calendar,
    confirmStart: typeof data.confirmStart === 'boolean' ? data.confirmStart : DEFAULT_SETTINGS.confirmStart,
    homeStart: data.homeStart === 'years' ? 'years' : 'semester',
    sessionSeconds: isSessionSeconds(data.sessionSeconds) ? data.sessionSeconds : DEFAULT_SETTINGS.sessionSeconds,
  };
}

export function isSessionSeconds(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= MIN_SESSION_SECONDS && (value as number) <= MAX_SESSION_SECONDS;
}

/** Validates a manual seconds input string against the allowed 10s–60s window. */
export function validateCustomSessionSeconds(raw: string): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return { value: null, error: `Enter a whole number between ${MIN_SESSION_SECONDS} and ${MAX_SESSION_SECONDS} seconds.` };
  }
  const parsed = Number(trimmed);
  if (!isSessionSeconds(parsed)) {
    return { value: null, error: `Attendance time must be between ${MIN_SESSION_SECONDS} and ${MAX_SESSION_SECONDS} seconds (1 minute).` };
  }
  return { value: parsed, error: null };
}

export function sameCalendar(a: SemesterCalendar, b: SemesterCalendar): boolean {
  return a.oddStart === b.oddStart && a.oddEnd === b.oddEnd && a.evenStart === b.evenStart && a.evenEnd === b.evenEnd;
}
