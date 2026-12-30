// ─── Auth ────────────────────────────────────────────────────────────────────
export type UserRole = 'student' | 'faculty';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  deviceId?: string;
  prn?: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  deviceId: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
  deviceId?: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  otp: string;
  prn?: string;
  deviceId?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

// ─── Subjects ────────────────────────────────────────────────────────────────
export interface Subject {
  id: number;
  name: string;
  code: string;
  facultyId: number;
  type: 'theory' | 'practical';
  /** Semester or academic year, e.g. "Sem 5" or "2026-27" (optional) */
  span?: string | null;
  _count?: {
    enrollments: number;
  };
  enrollmentStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  /** Sent to students only */
  faculty?: { name: string | null };
}

/** What deleting a subject would remove, shown in the delete confirmation */
export interface SubjectSummary {
  subjectId: number;
  lectures: number;
  records: number;
  students: number;
}

// ─── Sessions ────────────────────────────────────────────────────────────────
export interface AttendanceSession {
  sessionId: string;
  subjectId: string;
  subjectName: string;
  correctCode: string;
  codeLength?: number;        // digits the student has to type
  startTime: string;          // ISO timestamp
  windowSeconds: number;      // 15
  serverTime?: string;        // ISO timestamp
}

// ─── Attendance Submission ────────────────────────────────────────────────────
export interface SubmitAttendancePayload {
  sessionId: string;
  code: string;
  deviceId: string;
  /** Set when the student took a call or left the app while the window was open */
  violation?: Violation;
}

/** Proctoring rule broken during the attendance window; the server marks the student INVALID for it. */
export type Violation = 'PHONE_CALL' | 'LEFT_APP';

// ─── Attendance Result ────────────────────────────────────────────────────────
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'INVALID' | 'EXPIRED' | 'EXCUSED';

export interface AttendanceResult {
  status: AttendanceStatus | 'WRONG_CODE'; // WRONG_CODE = typo, attempts still left
  attemptsLeft?: number;
  message?: string;
  reason?: string;
  attendance?: any;
  sessionId: string;
  serverTime?: string;
}

// ─── History ─────────────────────────────────────────────────────────────────
export interface AttendanceRecord {
  id: string;
  sessionId: string;
  subjectId: string;
  subjectName: string;
  status: AttendanceStatus;
  markedAt: string;
  date: string;
}

// ─── Verification State ───────────────────────────────────────────────────────
export interface VerificationState {
  sessionActive: boolean | null | 'ready';
  deviceMatched: boolean | null | 'ready';
  timeValid: boolean | null | 'ready';
}

// ─── Socket Events ────────────────────────────────────────────────────────────
export interface SessionStartedPayload {
  id?: number;                // REST payloads carry `id` instead of `sessionId`
  sessionId: string;
  subjectId: string;
  subjectName: string;
  codeLength?: number;
  startTime: string;
  windowExpiry: string;
  windowSeconds: number;
  serverTime: string;
}

export interface SessionEndedPayload {
  sessionId: string | number;
  subjectId: string | number;
  deleted?: boolean;
}

export interface AttendanceCountPayload {
  sessionId: number;
  presentCount: number;
}

export interface AttendanceResultPayload {
  status: AttendanceStatus;
  sessionId: string | number;
  message?: string;
  reason?: string | null;
}

// ─── API Response Wrapper ─────────────────────────────────────────────────────
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface HistoryRecord {
  id: number;
  status: 'PRESENT' | 'ABSENT' | 'INVALID' | 'EXCUSED';
  date: string;
  reason?: string;
  submittedAt?: string;
}

export interface SubjectHistory {
  id: number;
  name: string;
  code: string;
  type: 'theory' | 'practical';
  records: HistoryRecord[];
  stats: {
    PRESENT: number;
    ABSENT: number;
    INVALID: number;
    /** Classes excused by approved leave. They are left out of `total`. */
    EXCUSED?: number;
    total: number;
  };
}

// ─── Faculty Reports ──────────────────────────────────────────────────────────
export interface RecentSession {
  id: number;
  subjectId: number;
  subjectName: string;
  subjectCode: string;
  subjectType: 'theory' | 'practical';
  startTime: string;
  endTime: string | null;
  presentCount: number;
  totalEnrolled: number;
}

export interface SessionStudentAttendance {
  id: number;
  name: string;
  prn: string | null;
  status: 'PRESENT' | 'ABSENT' | 'INVALID' | 'EXCUSED';
  reason: string | null;
  editedByFaculty: boolean;
  devicePlatform?: 'ios' | 'android' | string;
}

export interface SessionDetailsResponse {
  session: {
    id: number;
    subjectId?: number;
    date: string;
    isActive?: boolean;
    subjectName: string;
    subjectCode: string;
    subjectType: 'theory' | 'practical';
  };
  students: SessionStudentAttendance[];
}

// ─── Faculty: one subject's class list ────────────────────────────────────────
export interface EnrolledStudent {
  id: number;
  name: string | null;
  email: string;
  prn: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  devicePlatform?: 'ios' | 'android' | string;
}

export interface StudentAttendanceSummary {
  id: number;
  PRESENT: number;
  ABSENT: number;
  INVALID: number;
  EXCUSED?: number;
  totalSessions: number;
  attendancePercentage: string;
}

export interface SubjectAnalytics {
  totalSessions: number;
  summary: StudentAttendanceSummary[];
}

export interface SubjectSession {
  id: number;
  subjectId: number;
  isActive: boolean;
  startTime: string;
  endTime: string | null;
}

// ─── Leave ────────────────────────────────────────────────────────────────────
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface LeaveRequest {
  id: number;
  studentId: number;
  subjectId: number;
  /** First and last day of the leave, "YYYY-MM-DD" */
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  /** Student's own list: which subject */
  subject?: { id: number; name: string; code: string; type: 'theory' | 'practical' };
  /** Faculty's list: who asked */
  student?: { id: number; name: string | null; prn: string | null };
}
