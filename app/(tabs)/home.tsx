import React, { useEffect, useRef, useState } from 'react';
import { View, FlatList, RefreshControl, ActivityIndicator, TouchableOpacity, AppState, TextInput, Share } from 'react-native';
import { showAlert } from '../../store/dialogStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { 
 getMySubjects, 
 getAttendanceHistory,
 startSession, 
 endSession,
 getActiveSession,
 getMyActiveSession,
 getSubjectEnrollments,
} from '../../services/attendance';
import { getPendingLeaves, getMyLeaves } from '../../services/leaves';
import { CreateSubjectModal } from '../../components/CreateSubjectModal';
import { CopyStudentsModal } from '../../components/subject/CopyStudentsModal';
import { EnrollModal } from '../../components/EnrollModal';
import { SubjectCard } from '../../components/SubjectCard';
import { AcademicYearCard } from '../../components/AcademicYearCard';
import { TabSkeleton } from '../../components/Skeleton';
import { SegmentedControl } from '../../components/SegmentedControl';
import { FacultySessionModal } from '../../components/FacultySessionModal';
import { AttendanceSummaryModal } from '../../components/AttendanceSummaryModal';
import { FeedbackSheet } from '../../components/FeedbackSheet';
import { useReviewPromptStore } from '../../services/storeReview';
import { useSocket } from '../../hooks/useSocket';
import { useSocketStatus } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useOnboardingStore } from '../../store/onboardingStore';
import { TourTarget } from '../../components/onboarding/TourTarget';
import { INTERACTIVE_TOUR_STEPS } from '../../constants/onboardingTour';
import type { SessionStartedPayload, Subject } from '../../types';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../../components/Button';
import { getErrorMessage } from '../../services/api';
import { colors } from '../../constants/theme';
import { Text } from '../../components/Text';
import { Hero } from '../../components/Hero';
import { Chip } from '../../components/Chip';
import { EmptyState, SectionLabel } from '../../components/EmptyState';
import { offerToShareSubject } from '../../utils/shareSubject';
import { NO_FILTERS, applyClassFilters, buildClassList, type ClassEntry } from '../../utils/classesView';
import {
  currentAcademicYear,
  currentTerm,
  groupByAcademicYear, parseSpan, subjectsInTerm, termsPresent, OTHER_YEAR, type Term, } from '../../utils/academicYear';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.suyashpatil.attendance';

type HeroTip = { text: string; route?: string };

const STUDENT_TIPS: HeroTip[] = [
  { text: 'Keep Subjects open — the code screen pops up automatically when your faculty starts.' },
  { text: "Session didn't open? Pull down to refresh or tap the green LIVE banner." },
  { text: "Stay inside the app and avoid phone calls during the timer or you're INVALID." },
  { text: "Account is tied to this phone — don't log in from another device." },
];

// Floating overlay navbar dimensions for calculating dynamic bottom clearance
const NAVBAR_HEIGHT = 64; // Capsule height (46px item + 16px container padding + 2px border)
const NAVBAR_BOTTOM_OFFSET = 10; // Floating gap from bottom edge
const FINAL_CARD_CLEARANCE = 24; // Extra space so the final subject card clears the floating navbar

export default function HomeScreen() {
 const router = useRouter();
 const isFocused = useIsFocused();
 const pendingReviewPrompt = useReviewPromptStore((s) => s.pendingPrompt);
 const recordPositiveMoment = useReviewPromptStore((s) => s.recordPositiveMoment);
 const markPromptHandled = useReviewPromptStore((s) => s.markPromptHandled);
 const insets = useSafeAreaInsets();
 const queryClient = useQueryClient();
 const user = useAuthStore((s) => s.user);
 // The semester months are read by plain functions, so this only makes the screen redraw when they change
 useSettingsStore((s) => s.calendar);
 const confirmStart = useSettingsStore((s) => s.confirmStart);
 const homeStart = useSettingsStore((s) => s.homeStart);
 const sessionSeconds = useSettingsStore((s) => s.sessionSeconds);
 
 const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
 const [activeSessionData, setActiveSessionData] = useState<SessionStartedPayload | null>(null);
 const [timeOffset, setTimeOffset] = useState<number>(0); // server - local
 const [facultyActiveSession, setFacultyActiveSession] = useState<any>(null);
 // Sessions already opened on the attendance screen, so recovery never reopens one
 const handledSessionsRef = useRef<Set<string>>(new Set());
 const [foregroundTick, setForegroundTick] = useState(0);

 // Modals
 const [showCreateModal, setShowCreateModal] = useState(false);
 const [showEnrollModal, setShowEnrollModal] = useState(false);
 const [copyTargetSubject, setCopyTargetSubject] = useState<Subject | null>(null);

 // Faculty: undefined = not touched yet, so the list opens inside the running academic year and term
 const [facultyYear, setFacultyYear] = useState<string | null | undefined>(undefined);
 const [facultyTerm, setFacultyTerm] = useState<Term | null | undefined>(undefined);
 const [facultyType, setFacultyType] = useState<'theory' | 'practical' | null>(null);
 const [search, setSearch] = useState('');
 
 // Student: the academic year (and the term inside it) being browsed. No year = the list of years.
 const [openYear, setOpenYear] = useState<string | null>(null);
 const [pickedTerm, setPickedTerm] = useState<Term | null | undefined>(undefined);
 const [isActionLoading, setIsActionLoading] = useState(false);
 const [liveCount, setLiveCount] = useState<{ sessionId: number, presentCount: number } | null>(null);
 
 const [summaryData, setSummaryData] = useState<{ sessionId: number, attendances: any[] } | null>(null);
 const [actionLabel, setActionLabel] = useState('Please wait...');
 const [isEndingSession, setIsEndingSession] = useState(false);
 const [tipIndex, setTipIndex] = useState(0);
 const endingSessionRef = useRef(false);
 const handleEndSessionRef = useRef<() => void>(() => {});
 const syncingSessionsRef = useRef(false);
 const isSocketConnected = useSocketStatus((s) => s.isConnected);

 // Subject that currently has a live session (drives the LIVE badge on its card)
 const liveSubjectId = facultyActiveSession
 ? Number(facultyActiveSession.subjectId)
 : activeSessionData
 ? Number(activeSessionData.subjectId)
 : null;

 // ─── Fetch Subjects ──────────────────────────────────────────────────────────
 const { data: subjects = [], isLoading, isError, refetch } = useQuery({
 queryKey: ['subjects'],
 queryFn: getMySubjects,
 });

 const isFaculty = user?.role === 'faculty';
 const isStudent = user?.role === 'student';

 // Optional Uno walkthrough state (launched on demand from Settings)
 const isTourActive = useOnboardingStore((s) => s.isActive);
 const openDemoSession = useOnboardingStore((s) => s.openDemoSession);
 const currentStepIndex = useOnboardingStore((s) => s.currentStepIndex);
 const advanceActionStep = useOnboardingStore((s) => s.advanceActionStep);
 const currentTourStep = INTERACTIVE_TOUR_STEPS[currentStepIndex];

 // Students: classes attended per subject, shown on each card
 const { data: history, refetch: refetchHistory } = useQuery({
 queryKey: ['history'],
 queryFn: getAttendanceHistory,
 enabled: isStudent,
 });
 const attendanceBySubject = React.useMemo(
 () => new Map((history ?? []).map((h) => [Number(h.id), { present: h.stats.PRESENT, total: h.stats.total }])),
 [history]
 );

 // Faculty: how many leave requests are waiting, across all subjects
 const { data: pendingLeaves, refetch: refetchLeaves } = useQuery({
 queryKey: ['pending-leaves'],
 queryFn: getPendingLeaves,
 enabled: isFaculty,
 });
 const pendingLeaveCount = pendingLeaves?.length ?? 0;

 // Student: leave requests submitted by this student
 const { data: myLeaves = [], refetch: refetchMyLeaves } = useQuery({
 queryKey: ['my-leaves'],
 queryFn: getMyLeaves,
 enabled: isStudent,
 });
 const waitingLeaveCount = myLeaves.filter((l) => l.status === 'PENDING').length;
 const studentLeaveSubtitle = waitingLeaveCount > 0
 ? `${waitingLeaveCount} ${waitingLeaveCount === 1 ? 'request is' : 'requests are'} waiting for approval`
 : myLeaves.length > 0
 ? 'See your requests or apply again'
 : 'Need time off? Ask your faculty here';

 // Faculty: the class list of the subject being taken, so the session screen can show the whole room
 const { data: sessionRoster } = useQuery({
 queryKey: ['enrollments', Number(facultyActiveSession?.subjectId)],
 queryFn: () => getSubjectEnrollments(Number(facultyActiveSession.subjectId)),
 enabled: isFaculty && !!facultyActiveSession,
 });

 const [refreshing, setRefreshing] = useState(false);
 const handleRefresh = async () => {
 setRefreshing(true);
 try {
 await Promise.all([
 refetch(),
 isStudent ? refetchHistory() : null,
 isStudent ? refetchMyLeaves() : null,
 isStudent ? syncActiveSessions() : null,
 isFaculty ? refetchLeaves() : null,
 ]);
 } finally {
 setRefreshing(false);
 }
 };

 

 // Student: subjects grouped by academic year. A single year opens straight away, with no card to tap.
 const yearGroups = React.useMemo(() => groupByAcademicYear(subjects), [subjects]);
 const studentYear = user?.role === 'student'
 ? yearGroups.find((g) => g.key === openYear) ?? (yearGroups.length === 1 ? yearGroups[0] : null)
 : null;
 const termsHere = studentYear ? termsPresent(studentYear) : [];
 // The term shown: the one picked, else the running term if it has subjects, else the first that does
 const activeTerm: Term | null = !studentYear
 ? null
 : pickedTerm !== undefined && termsHere.includes(pickedTerm)
 ? pickedTerm
 : termsHere.includes(currentTerm())
 ? currentTerm()
 : termsHere[0] ?? null;
 const showYearCards = user?.role === 'student' && subjects.length > 0 && !studentYear;

 // Faculty: the same year > semester containers the student sees. Typing in the search box looks across every year.
 const facultyGroups = React.useMemo(() => groupByAcademicYear(subjects), [subjects]);
 const searching = isFaculty && search.trim().length > 0;
 const defaultFacultyYear =
 facultyGroups.length === 1
 ? facultyGroups[0].key
 : homeStart === 'years'
 ? null
 : facultyGroups.find((g) => g.key === currentAcademicYear())?.key ?? null;
 const openFacultyYear = facultyYear === undefined ? defaultFacultyYear : facultyYear;
 const facultyGroup = openFacultyYear ? facultyGroups.find((g) => g.key === openFacultyYear) ?? null : null;
 const facultyTermsHere = facultyGroup ? termsPresent(facultyGroup) : [];
 const facultyActiveTerm: Term | null = !facultyGroup
 ? null
 : facultyTerm !== undefined && facultyTermsHere.includes(facultyTerm)
 ? facultyTerm
 : facultyTermsHere.includes(currentTerm())
 ? currentTerm()
 : facultyTermsHere[0] ?? null;
 const showFacultyYearCards = isFaculty && subjects.length > 0 && !facultyGroup && !searching;
 const termSubjects = facultyGroup ? subjectsInTerm(facultyGroup.subjects, facultyActiveTerm) : [];
 const theoryCount = termSubjects.filter((s) => s.type === 'theory').length;
 const practicalCount = termSubjects.filter((s) => s.type === 'practical').length;
 const facultyList: Subject[] = searching
 ? applyClassFilters(subjects, NO_FILTERS, search)
 : facultyGroup
 ? termSubjects.filter((s) => !facultyType || s.type === facultyType)
 : [];

 const filteredSubjects = isFaculty ? facultyList : showYearCards ? []
 : studentYear
 ? subjectsInTerm(studentYear.subjects, activeTerm)
 : subjects;

 // ─── Socket.IO Real-time Events ─────────────────────────────────────────────
 const subjectIds = React.useMemo(() => subjects.map((s) => String(s.id)), [subjects]);

 const openActiveSession = React.useCallback((payload: SessionStartedPayload) => {
 handledSessionsRef.current.add(String(payload.sessionId));
 router.push({
 pathname: '/(tabs)/attendance',
 params: { sessionData: JSON.stringify(payload) },
 });
 }, [router]);

 const syncActiveSessions = React.useCallback(async () => {
 if (user?.role !== 'student' || subjects.length === 0 || activeSessionId || syncingSessionsRef.current) return;
 const approvedSubjects = subjects.filter((s) => !s.enrollmentStatus || s.enrollmentStatus === 'APPROVED');
 if (approvedSubjects.length === 0) return;

 syncingSessionsRef.current = true;
 try {
 // Check active sessions for all approved subjects in parallel
 const results = await Promise.all(
 approvedSubjects.map((s) => getActiveSession(s.id).catch(() => null))
 );

 for (let i = 0; i < results.length; i++) {
 const result = results[i];
 if (!result?.active || !result.session) continue;

 const data = result.session;
 const sId = String(data.sessionId || data.id);

 // A session stays "active" until the faculty ends it; only recover it while its window is open
 const offset = data.serverTime ? new Date(data.serverTime).getTime() - Date.now() : 0;
 const expiryTime = new Date(data.windowExpiry).getTime();
 if (isNaN(expiryTime) || Date.now() + offset >= expiryTime) continue;

 const payload = { ...data, sessionId: sId, subjectName: approvedSubjects[i].name };
 setTimeOffset(offset);
 setActiveSessionId(sId);
 setActiveSessionData(payload);

 if (!handledSessionsRef.current.has(sId)) {
 openActiveSession(payload);
 }
 break;
 }
 } catch (err) {
 console.warn('[Home] Session recovery failed:', err);
 } finally {
 syncingSessionsRef.current = false;
 }
 }, [user?.role, subjects, activeSessionId, openActiveSession]);

  useSocket({
  subjectIds,
  onConnect: () => {
  if (user?.role === 'student') {
  void syncActiveSessions();
  }
  },
  onSessionStarted: (data: SessionStartedPayload) => {
  if (data.serverTime) {
  const offset = new Date(data.serverTime).getTime() - Date.now();
  setTimeOffset(offset);
  }
  setActiveSessionId(data.sessionId);
  setActiveSessionData(data);
  if (user?.role === 'student') {
  openActiveSession(data);
  }
  },
  onSessionEnded: (data) => {
  if (String(activeSessionId) === String(data.sessionId)) {
  setActiveSessionId(null);
  setActiveSessionData(null);
  }
  if (data.deleted) {
  if (facultyActiveSession?.id === Number(data.sessionId)) {
  setFacultyActiveSession(null);
  setActiveSessionId(null);
  setLiveCount(null);
  }
  queryClient.invalidateQueries({ queryKey: ['recent-sessions'] });
  return;
  }
  // The server closed the faculty's session by itself: fetch the roster and show the summary
  if (facultyActiveSession?.id === Number(data.sessionId)) {
  handleEndSessionRef.current();
  }
  },
  onAttendanceCount: (data) => setLiveCount({ sessionId: Number(data.sessionId), presentCount: data.presentCount }),
  });

 // ─── Auto-expire session ───────────────────────────────────────────────────
 useEffect(() => {
 if (!activeSessionData) return;
 
 // Use a single interval to check expiry, and only update state if it actually expires
 const expiryTime = new Date(activeSessionData.windowExpiry).getTime();
 if (isNaN(expiryTime)) return;

 const interval = setInterval(() => {
 const nowSynced = Date.now() + timeOffset;
 if (nowSynced > expiryTime) {
 setActiveSessionId(null);
 setActiveSessionData(null);
 clearInterval(interval);
 }
 }, 1000);

 return () => clearInterval(interval);
 }, [activeSessionData?.sessionId, timeOffset]); // Only depend on sessionId to prevent re-runs on every data change

 // Re-check for a live session whenever the app returns to the foreground (e.g. opened from a push)
 useEffect(() => {
 const subscription = AppState.addEventListener('change', (state) => {
 if (state === 'active') setForegroundTick((t) => t + 1);
 });
 return () => subscription.remove();
 }, []);

 // ─── SESSION RECOVERY: Check on mount/focus/foreground, and poll only while socket is offline ──
 useEffect(() => {
 if (!isStudent || !isFocused || subjects.length === 0 || activeSessionId) return;
 void syncActiveSessions();
 }, [isStudent, isFocused, subjects.length, activeSessionId, foregroundTick, syncActiveSessions]);

 useEffect(() => {
 if (!isStudent || !isFocused || subjects.length === 0 || activeSessionId || isSocketConnected) return;

 let intervalId: ReturnType<typeof setInterval> | null = null;
 // Wait briefly before polling so normal brief reconnects resolve without extra HTTP calls
 const graceTimer = setTimeout(() => {
 void syncActiveSessions();
 intervalId = setInterval(() => {
 void syncActiveSessions();
 }, 6000);
 }, 3000);

 return () => {
 clearTimeout(graceTimer);
 if (intervalId) clearInterval(intervalId);
 };
 }, [isStudent, isFocused, subjects.length, activeSessionId, isSocketConnected, syncActiveSessions]);

 // ─── Handlers ───────────────────────────────────────────────────────────────
 // One confirmation, then the session starts right away (it always starts "now")
 const handleStartSessionPress = (subject: Subject) => {
 // If Uno walkthrough is active on Task 4 (Live Attendance), safely launch the live demo simulation
 if (isTourActive && currentTourStep?.id === 'home_start_attendance') {
 openDemoSession();
 return;
 }

 if (!confirmStart) {
 startSessionFor(subject);
 return;
 }
 showAlert(
 'Start Attendance',
 `Start an attendance session for "${subject.name}"?\n\nStudents get ${sessionSeconds} seconds to type the code you show them, so start only when the class is ready.`,
 [
 { text: 'Cancel', style: 'cancel' },
 { text: 'Start', onPress: () => startSessionFor(subject) },
 ]
 );
 };

 const handleSubjectCardPress = (subject: Subject) => {
 if (isStudent && activeSessionData && Number(activeSessionData.subjectId) === subject.id) {
 openActiveSession(activeSessionData);
 return;
 }
 if (isTourActive && currentTourStep?.id === 'tap_open_roster') {
 advanceActionStep('tap_open_roster');
 }
 router.push(`/subject/${subject.id}` as any);
 };

 const startSessionFor = async (subject: Subject) => {
 if (isActionLoading || facultyActiveSession) return;

 // The timetable slot stored with the session: now, for one hour
 const pad = (n: number) => String(n).padStart(2, '0');
 const now = new Date();
 const later = new Date(now.getTime() + 60 * 60 * 1000);
 const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
 const startTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
 const endTime = `${pad(later.getHours())}:${pad(later.getMinutes())}`;

 try {
 setIsActionLoading(true);

 setActionLabel('Starting session...');
 const session = await startSession({
 subjectId: subject.id,
 date,
 startTime,
 endTime,
 windowSeconds: sessionSeconds,
 });
 
 // Countdown length comes from the server's window, not a hard-coded number
 const windowMs = new Date(session.windowExpiry).getTime() - new Date(session.serverTime).getTime();
 const windowSeconds = windowMs > 0 ? Math.ceil(windowMs / 1000) : (session.windowSeconds || 15);

 setLiveCount(null);
 setFacultyActiveSession({
   ...session,
   subjectName: subject.name,
   windowSeconds,
   configuredWindowSeconds: session.windowSeconds || sessionSeconds,
 });
 setActiveSessionId(session.id);
 } catch (err: any) {
 showAlert('Could not start session', getErrorMessage(err, 'Failed to start session. Please try again.'));
 } finally {
 setIsActionLoading(false);
 }
 };

 // Also runs when the server closes the session by itself; the end call then just returns the roster
 const handleEndSession = async (target?: { id: number }) => {
 const session = target ?? facultyActiveSession;
 if (!session || endingSessionRef.current) return;
 endingSessionRef.current = true;
 setIsEndingSession(true);
 try {
 const res = await endSession(session.id);
 setFacultyActiveSession(null);
 setActiveSessionId(null);
 setActiveSessionData(null);
 setLiveCount(null);
 queryClient.invalidateQueries({ queryKey: ['recent-sessions'] });
 if (res.attendances?.length) {
 setSummaryData({ sessionId: session.id, attendances: res.attendances });
 }
 } catch (err: any) {
 // Keep the session on screen so the faculty can retry instead of silently losing it
 showAlert(
 'Could not end session',
 `${getErrorMessage(err, 'Something went wrong.')}\n\nThe session also closes by itself shortly after the timer runs out.`,
 [
 {
 text: 'Close',
 style: 'cancel',
 onPress: () => {
 setFacultyActiveSession(null);
 setActiveSessionId(null);
 setLiveCount(null);
 },
 },
 { text: 'Try Again', onPress: () => handleEndSessionRef.current() },
 ]
 );
 } finally {
 endingSessionRef.current = false;
 setIsEndingSession(false);
 }
 };
 handleEndSessionRef.current = () => handleEndSession();

 // ─── FACULTY SESSION RECOVERY: reopen a session that is still running ───────
 // (app was closed, reloaded, or sent to the background while the code was on screen)
 useEffect(() => {
 if (user?.role !== 'faculty' || facultyActiveSession) return;

 let cancelled = false;

 (async () => {
 try {
 const result = await getMyActiveSession();
 if (cancelled || !result?.active || !result.session) return;

 const session = result.session;
 const remainingMs = new Date(session.windowExpiry).getTime() - new Date(session.serverTime).getTime();

 if (remainingMs > 0) {
 setLiveCount({ sessionId: Number(session.id), presentCount: session.presentCount ?? 0 });
 setFacultyActiveSession({
   ...session,
   windowSeconds: Math.ceil(remainingMs / 1000),
   configuredWindowSeconds: session.windowSeconds || Math.ceil(remainingMs / 1000),
 });
 setActiveSessionId(session.id);
 } else {
 // The window is over but the session was never closed: close it and show the summary
 handleEndSession({ id: Number(session.id) });
 }
 } catch {
 // Recovery is best-effort; the server closes the session by itself anyway
 }
 })();

 return () => { cancelled = true; };
 }, [user?.role, foregroundTick]);

 const handleCloseCreateModal = React.useCallback(() => setShowCreateModal(false), []);
 const handleCloseEnrollModal = React.useCallback(() => setShowEnrollModal(false), []);

 const handleCreateSuccess = React.useCallback((type: 'theory' | 'practical', created: Subject) => {
 setShowCreateModal(false);
 // Show the new subject: filter to its year and term, and drop a search that would hide it
 const parsed = parseSpan(created.span);
 setFacultyYear(parsed?.year ?? OTHER_YEAR);
 setFacultyTerm(parsed?.term ?? null);
 setFacultyType(null);
 setSearch('');
 queryClient.invalidateQueries({ queryKey: ['subjects'] });
 if (useOnboardingStore.getState().isActive) {
 useOnboardingStore.getState().goToStepId('navigate_to_settings');
 } else {
 offerToShareSubject(
 created,
 'Subject created',
 subjects.length > 0 ? () => setCopyTargetSubject(created) : undefined
 );
 }
 }, [queryClient, subjects.length]);

 const handleEnrollSuccess = React.useCallback(() => {
 setShowEnrollModal(false);
 queryClient.invalidateQueries({ queryKey: ['subjects'] });
 showAlert('Request Sent', 'Your faculty needs to approve the request before you can mark attendance for this subject.');
 }, [queryClient]);

 const liveSubject = liveSubjectId !== null ? subjects.find((s) => s.id === liveSubjectId) : undefined;

 const facultyTips = React.useMemo<HeroTip[]>(
 () => [
 { text: `Session timer is set to ${sessionSeconds}s · Change it (10–60s) anytime in Settings.`, route: '/settings' },
 { text: 'Tip: Ask students to stay on Subjects before you tap Start.' },
 { text: 'Open any subject → Lectures to edit attendance or delete a lecture.' },
 { text: 'Export date-wise or semester Excel attendance sheets from Reports.', route: '/(tabs)/history' },
 { text: 'Approve join requests or add a student manually inside any subject.' },
 { text: 'Anti-cheat active: switching apps or phone calls flags students INVALID.' },
 ],
 [sessionSeconds]
 );

 const tips = isFaculty ? facultyTips : STUDENT_TIPS;

 useEffect(() => {
 if (!!liveSubject || subjects.length === 0 || !isFocused) return;
 const id = setInterval(() => {
 setTipIndex((i) => (i + 1) % tips.length);
 }, 6000);
 return () => clearInterval(id);
 }, [liveSubject, subjects.length, isFocused, tips.length]);

 // ─── Renderers ──────────────────────────────────────────────────────────────
 if (isLoading) return <TabSkeleton />;

 if (isError) {
 return (
 <View className="flex-1 bg-light justify-center px-4">
 <EmptyState
 icon="cloud-offline-outline"
 tone="danger"
 title="Could not load your subjects"
 text="Check your internet connection and try again."
 action={<Button title="Try Again" icon="refresh" onPress={() => refetch()} />}
 />
 </View>
 );
 }

 // Faculty see group headers (and the live subject first); students get their subjects as they are
 const listEntries: ClassEntry<Subject>[] = isFaculty
 ? buildClassList(filteredSubjects, liveSubjectId)
 : filteredSubjects.map((subject) => ({ kind: 'subject', subject }));

 const firstSubjectId = listEntries.find((e): e is { kind: 'subject'; subject: Subject } => e.kind === 'subject')?.subject.id;

 const openAddModal = () => (isFaculty ? setShowCreateModal(true) : setShowEnrollModal(true));
 const handleReferFaculty = async () => {
   const message = `Hello ,\nDiscover a smarter and more convenient way to manage attendance and academic activities with **Attendance System: Smart App**.\n\nTake attendance in just 10–15 seconds with a secure, real-time attendance system, simplifying everyday academic workflows.\n\nTake a look:\n\n${PLAY_STORE_URL}`;
   try {
     await Share.share({ message });
   } catch {
     // User dismissed share dialog
   }
 };
 const firstName = user?.name?.split(' ')[0] || 'there';

 const activeTip: HeroTip = subjects.length === 0
 ? {
 text: isFaculty
 ? 'Tap New subject above to create your first class.'
 : 'Tap Enroll above and enter the subject code from your faculty.',
 }
 : tips[tipIndex % tips.length];

  // Dynamic bottom padding based on navbar height, bottom offset, and Android safe-area inset
  const dynamicBottomPadding = NAVBAR_HEIGHT + Math.max(insets.bottom, NAVBAR_BOTTOM_OFFSET) + FINAL_CARD_CLEARANCE;

 return (
 <View className="flex-1 bg-light">
 <FlatList
 data={listEntries}
 keyExtractor={(entry) => (entry.kind === 'header' ? `header-${entry.key}` : String(entry.subject.id))}
 contentContainerStyle={{ paddingBottom: dynamicBottomPadding, flexGrow: 1 }}
 showsVerticalScrollIndicator={false}
 refreshControl={
 <RefreshControl
 refreshing={refreshing}
 onRefresh={handleRefresh}
 tintColor={colors.primary}
 colors={[colors.primary]}
 progressViewOffset={insets.top}
 />
 }
 ListHeaderComponent={
 <View className="mb-3">
 <Hero className="px-5 pb-6" style={{ paddingTop: insets.top + 16 }}>
 <View className="flex-row items-center">
 <TourTarget targetKey="tour_dashboard_header" borderRadius={24} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 8 }}>
 <View className="flex-1">
 <Text className="text-white text-[22px] font-extrabold" numberOfLines={1}>Hello, {firstName}</Text>
 </View>
 </TourTarget>
 <TourTarget targetKey="tour_new_subject" borderRadius={24}>
 <TouchableOpacity
 onPress={openAddModal}
 activeOpacity={0.85}
 accessibilityRole="button"
 accessibilityLabel={isFaculty ? 'Create a subject' : 'Enroll in a subject'}
 className="bg-white h-11 pl-3 pr-4 rounded-full flex-row items-center"
 >
 <Ionicons name={isFaculty ? 'add' : 'enter-outline'} size={18} color={colors.navy} style={{ marginRight: 6 }} />
 <Text className="font-bold text-sm" style={{ color: colors.navy }}>{isFaculty ? 'New subject' : 'Enroll'}</Text>
 </TouchableOpacity>
 </TourTarget>
 </View>

 {isFaculty ? (
 <View className={pendingLeaveCount > 0 ? 'mt-5' : 'mt-4'}>
 <TourTarget targetKey="tour_leave_requests" borderRadius={18}>
 <TouchableOpacity
 onPress={() => {
   if (isTourActive && currentTourStep?.id === 'navigate_to_leaves') {
     advanceActionStep('navigate_to_leaves');
   }
   router.push('/leave-requests' as any);
 }}
 activeOpacity={0.85}
 accessibilityRole="button"
 accessibilityLabel={`Leave requests, ${pendingLeaveCount} waiting`}
 className={`rounded-2xl px-4 flex-row items-center ${pendingLeaveCount > 0 ? 'bg-white py-3' : 'bg-white/10 border border-white/10 py-2'}`}
 >
 <View className={`w-10 h-10 rounded-full items-center justify-center mr-3 ${pendingLeaveCount > 0 ? 'bg-primary/10' : 'bg-white/10'}`}>
 <Ionicons name="calendar-outline" size={20} color={pendingLeaveCount > 0 ? colors.primary : colors.white} />
 </View>
 <View className="flex-1">
 <Text className={`text-[15px] font-bold ${pendingLeaveCount > 0 ? 'text-light-text' : 'text-white'}`}>Leave requests</Text>
 <Text className={`text-xs font-medium mt-0.5 ${pendingLeaveCount > 0 ? 'text-light-muted' : 'text-white/60'}`}>
 {pendingLeaveCount > 0
 ? `${pendingLeaveCount} waiting for your answer`
 : 'Nothing waiting'}
 </Text>
 </View>
 {pendingLeaveCount > 0 && (
 <View className="min-w-[28px] h-7 px-2 rounded-full items-center justify-center mr-2" style={{ backgroundColor: colors.primary }}>
 <Text className="text-white text-xs font-extrabold">{pendingLeaveCount}</Text>
 </View>
 )}
 <Ionicons name="chevron-forward" size={18} color={pendingLeaveCount > 0 ? colors.primary : 'rgba(255, 255, 255, 0.6)'} />
 </TouchableOpacity>
 </TourTarget>
 </View>
 ) : (
 <View className="mt-4">
 <TouchableOpacity
 onPress={() => router.push('/leave' as any)}
 activeOpacity={0.85}
 accessibilityRole="button"
 accessibilityLabel={`Leave. ${studentLeaveSubtitle}`}
 className="rounded-2xl px-4 py-2.5 flex-row items-center bg-white/10 border border-white/10"
 >
 <View className="w-10 h-10 rounded-full bg-white/10 items-center justify-center mr-3">
 <Ionicons name="calendar-clear-outline" size={20} color={colors.white} />
 </View>
 <View className="flex-1 mr-2">
 <Text className="text-white text-[15px] font-bold">Leave</Text>
 <Text className="text-white/60 text-xs font-medium mt-0.5" numberOfLines={1}>
 {studentLeaveSubtitle}
 </Text>
 </View>
 {waitingLeaveCount > 0 && (
 <View className="min-w-[24px] h-6 px-2 rounded-full bg-gold items-center justify-center mr-2">
 <Text className="text-white text-xs font-extrabold">{waitingLeaveCount}</Text>
 </View>
 )}
 <Ionicons name="chevron-forward" size={18} color="rgba(255, 255, 255, 0.6)" />
 </TouchableOpacity>
 </View>
 )}

 {/* What is happening right now */}
 <TourTarget targetKey="tour_academic_settings" borderRadius={18} style={{ marginTop: 12 }}>
 {isStudent && liveSubject && activeSessionData ? (
 <TouchableOpacity
 onPress={() => openActiveSession(activeSessionData)}
 activeOpacity={0.85}
 accessibilityRole="button"
 accessibilityLabel={`Enter code for ${liveSubject.name}`}
 className="rounded-2xl px-4 py-3 flex-row items-center bg-white"
 >
 <View className="w-8 h-8 rounded-full bg-success-bg items-center justify-center mr-3">
 <View className="w-2.5 h-2.5 rounded-full bg-success" />
 </View>
 <Text className="text-[13px] leading-[18px] flex-1 text-light-text font-bold">
 {`Attendance is open for ${liveSubject.name} · Tap to enter code`}
 </Text>
 <Ionicons name="chevron-forward" size={18} color={colors.success} style={{ marginLeft: 8 }} />
 </TouchableOpacity>
 ) : liveSubject ? (
 <View className="rounded-2xl px-4 py-3 flex-row items-center bg-white">
 <View className="w-8 h-8 rounded-full bg-success-bg items-center justify-center mr-3">
 <View className="w-2.5 h-2.5 rounded-full bg-success" />
 </View>
 <Text className="text-[13px] leading-[18px] flex-1 text-light-text font-bold">
 {`Attendance is open for ${liveSubject.name}`}
 </Text>
 </View>
 ) : activeTip.route ? (
 <TouchableOpacity
 onPress={() => router.push(activeTip.route as any)}
 activeOpacity={0.85}
 accessibilityRole="button"
 accessibilityLabel={activeTip.text}
 className="rounded-2xl px-4 py-3 flex-row items-center bg-white/10 border border-white/10"
 >
 <Ionicons name="bulb-outline" size={18} color="rgba(255, 255, 255, 0.75)" style={{ marginRight: 10 }} />
 <Text className="text-[13px] leading-[18px] flex-1 text-white/85 font-medium">
 {activeTip.text}
 </Text>
 <Ionicons name="chevron-forward" size={16} color="rgba(255, 255, 255, 0.55)" style={{ marginLeft: 8 }} />
 </TouchableOpacity>
 ) : (
 <View className="rounded-2xl px-4 py-3 flex-row items-center bg-white/10 border border-white/10">
 <Ionicons name="bulb-outline" size={18} color="rgba(255, 255, 255, 0.75)" style={{ marginRight: 10 }} />
 <Text className="text-[13px] leading-[18px] flex-1 text-white/85 font-medium">
 {activeTip.text}
 </Text>
 </View>
 )}
 </TourTarget>
 </Hero>

 {isFaculty && subjects.length > 0 && (
 <View className="px-4 mt-4">
 <View className="flex-row items-center bg-light-card border border-light-border rounded-2xl px-4 h-[52px]">
 <Ionicons name="search" size={18} color={colors.subtle} style={{ marginRight: 10 }} />
 <TextInput
 value={search}
 onChangeText={setSearch}
 placeholder="Search all subjects by name or code"
 placeholderTextColor={colors.subtle}
 selectionColor={colors.primary}
 autoCapitalize="none"
 autoCorrect={false}
 returnKeyType="search"
 className="flex-1 text-light-text font-medium text-[15px] h-full"
 />
 {search ? (
 <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityLabel="Clear search">
 <Ionicons name="close-circle" size={18} color={colors.subtle} />
 </TouchableOpacity>
 ) : null}
 </View>

 {searching && (
 <Text className="text-light-muted text-xs font-semibold mt-3">
 {filteredSubjects.length} {filteredSubjects.length === 1 ? 'subject' : 'subjects'} found in all years
 </Text>
 )}

 {showFacultyYearCards && (
 <View>
 <SectionLabel className="px-1 mt-5 mb-3">ACADEMIC YEARS</SectionLabel>
 {facultyGroups.map((group) => (
 <AcademicYearCard
 key={group.key}
 label={group.label}
 subjectCount={group.subjects.length}
 odd={group.counts.Odd}
 even={group.counts.Even}
 isCurrent={group.key === currentAcademicYear()}
 live={liveSubjectId !== null && group.subjects.some((s) => s.id === liveSubjectId)}
 onPress={() => { setFacultyYear(group.key); setFacultyTerm(undefined); setFacultyType(null); }}
 />
 ))}
 </View>
 )}

 {facultyGroup && !searching && (
 <View className="mt-4">
 {facultyGroups.length > 1 && (
 <TouchableOpacity
 onPress={() => setFacultyYear(null)}
 activeOpacity={0.7}
 accessibilityRole="button"
 accessibilityLabel="Back to all academic years"
 className="flex-row items-center self-start mb-2 -ml-1 pr-3 h-9"
 >
 <Ionicons name="chevron-back" size={18} color={colors.navy} />
 <Text className="text-light-text font-bold text-sm">All years</Text>
 </TouchableOpacity>
 )}
 <Text className="text-light-text text-xl font-extrabold mb-3">
 {facultyGroup.key === OTHER_YEAR ? 'Other subjects' : facultyGroup.label}
 </Text>
 {facultyTermsHere.length > 1 && (
 <TourTarget targetKey="tour_subject_types" borderRadius={20}>
 <SegmentedControl
 options={facultyTermsHere.map((t) => ({ key: t ?? 'none', label: t ? `${t} semester` : 'No semester' }))}
 value={facultyActiveTerm ?? 'none'}
 onChange={(key) => { setFacultyTerm(key === 'none' ? null : (key as Term)); setFacultyType(null); }}
 />
 {theoryCount > 0 && practicalCount > 0 && (
 <View className="flex-row mt-3">
 <Chip
 label={`Theory · ${theoryCount}`}
 selected={facultyType === 'theory'}
 onPress={() => setFacultyType(facultyType === 'theory' ? null : 'theory')}
 className="mr-2"
 />
 <Chip
 label={`Practical · ${practicalCount}`}
 selected={facultyType === 'practical'}
 onPress={() => setFacultyType(facultyType === 'practical' ? null : 'practical')}
 />
 </View>
 )}
 </TourTarget>
 )}
 {facultyTermsHere.length <= 1 && theoryCount > 0 && practicalCount > 0 && (
 <TourTarget targetKey="tour_subject_types" borderRadius={20}>
 <View className="flex-row mt-3">
 <Chip
 label={`Theory · ${theoryCount}`}
 selected={facultyType === 'theory'}
 onPress={() => setFacultyType(facultyType === 'theory' ? null : 'theory')}
 className="mr-2"
 />
 <Chip
 label={`Practical · ${practicalCount}`}
 selected={facultyType === 'practical'}
 onPress={() => setFacultyType(facultyType === 'practical' ? null : 'practical')}
 />
 </View>
 </TourTarget>
 )}
 </View>
 )}
 </View>
 )}

 {showYearCards && (
 <View className="px-4">
 <SectionLabel className="px-1 mt-5 mb-3">ACADEMIC YEARS</SectionLabel>
 {yearGroups.map((group) => {
 const approved = group.subjects.filter((s) => !s.enrollmentStatus || s.enrollmentStatus === 'APPROVED');
 const totals = approved.reduce(
 (sum, s) => {
 const a = attendanceBySubject.get(s.id);
 return { present: sum.present + (a?.present ?? 0), total: sum.total + (a?.total ?? 0) };
 },
 { present: 0, total: 0 }
 );
 return (
 <AcademicYearCard
 key={group.key}
 label={group.label}
 subjectCount={group.subjects.length}
 odd={group.counts.Odd}
 even={group.counts.Even}
 attendance={history ? totals : undefined}
 isCurrent={group.key === currentAcademicYear()}
 onPress={() => { setOpenYear(group.key); setPickedTerm(undefined); }}
 />
 );
 })}
 </View>
 )}

 {studentYear && (yearGroups.length > 1 || studentYear.key !== OTHER_YEAR) && (
 <View className="px-4 mt-4">
 {yearGroups.length > 1 && (
 <TouchableOpacity
 onPress={() => setOpenYear(null)}
 activeOpacity={0.7}
 accessibilityRole="button"
 accessibilityLabel="Back to all academic years"
 className="flex-row items-center self-start mb-2 -ml-1 pr-3 h-9"
 >
 <Ionicons name="chevron-back" size={18} color={colors.navy} />
 <Text className="text-light-text font-bold text-sm">All years</Text>
 </TouchableOpacity>
 )}
 <Text className="text-light-text text-xl font-extrabold mb-3">
 {studentYear.key === OTHER_YEAR ? 'Other subjects' : studentYear.label}
 </Text>
 {termsHere.length > 1 && (
 <SegmentedControl
 options={termsHere.map((t) => ({
 key: t ?? 'none',
 label: t ? `${t} semester` : 'No semester',
 }))}
 value={activeTerm ?? 'none'}
 onChange={(key) => setPickedTerm(key === 'none' ? null : (key as Term))}
 />
 )}
 </View>
 )}

 {!isFaculty && filteredSubjects.length > 0 && (
 <SectionLabel className="px-5 mt-5">YOUR SUBJECTS</SectionLabel>
 )}
 </View>
 }
 ListEmptyComponent={
 (showYearCards || showFacultyYearCards) ? null :
 isFaculty && subjects.length > 0 ? (
 <View className="px-4">
 <EmptyState
 icon="search-outline"
 title="No subjects match"
 text={searching ? `Nothing found for "${search.trim()}".` : 'No subjects of this type in this semester.'}
 action={
 <Button
 title={searching ? 'Clear search' : 'Show all types'}
 variant="outline"
 icon="close"
 onPress={() => { setSearch(''); setFacultyType(null); }}
 />
 }
 />
 </View>
 ) :
 studentYear ? (
 <View className="px-4">
 <EmptyState icon="book-outline" text={`No ${activeTerm ? activeTerm + ' semester ' : ''}subjects in this year yet.`} />
 </View>
 ) :
 <View className="flex-1 justify-center px-4">
 <TourTarget targetKey="tour_roster_management" borderRadius={24}>
 <EmptyState
 icon={isFaculty ? 'school-outline' : 'book-outline'}
 title={isFaculty ? 'No subjects yet' : 'No subjects yet'}
 text={isFaculty
 ? 'Create a subject, then share its code with your students so they can enroll.'
 : 'Enter the subject code from your faculty to start tracking your attendance.'}
 action={
 isFaculty ? (
 <Button
 title="Create Subject"
 onPress={openAddModal}
 icon="add"
 />
 ) : (
 <View className="w-full">
 <Button
 title="Enroll in a Subject"
 onPress={openAddModal}
 icon="enter-outline"
 />
 <Button
 title="Recommend this app to your faculty"
 variant="outline"
 icon="share-social-outline"
 onPress={handleReferFaculty}
 className="mt-3"
 />
 </View>
 )
 }
 />
 </TourTarget>
 </View>
 }
 renderItem={({ item: entry }) => entry.kind === 'header' ? (
 <SectionLabel className="px-5 mt-4 mb-3">
 {entry.label.toUpperCase()} · {entry.count}
 </SectionLabel>
 ) : (
 <View className="px-4">
 {isFaculty && entry.subject.id === firstSubjectId ? (
 <SubjectCard
 subject={entry.subject}
 sessionActive={liveSubjectId === entry.subject.id}
 attendance={isStudent && history ? attendanceBySubject.get(entry.subject.id) ?? { present: 0, total: 0 } : undefined}
 onPress={() => handleSubjectCardPress(entry.subject)}
 onStartSession={() => handleStartSessionPress(entry.subject)}
 startTourKey="tour_start_button"
 rosterTourKey="tour_roster_management"
 />
 ) : (
 <SubjectCard
 subject={entry.subject}
 sessionActive={liveSubjectId === entry.subject.id}
 attendance={isStudent && history ? attendanceBySubject.get(entry.subject.id) ?? { present: 0, total: 0 } : undefined}
 onPress={() => handleSubjectCardPress(entry.subject)}
 onStartSession={() => handleStartSessionPress(entry.subject)}
 />
 )}
 </View>
 )}
 />

 {/* Modals */}
 

 <CreateSubjectModal
 visible={showCreateModal}
 onClose={handleCloseCreateModal}
 onSuccess={handleCreateSuccess}
 />

 <CopyStudentsModal
 visible={!!copyTargetSubject}
 targetSubjectId={copyTargetSubject?.id ?? 0}
 targetSubjectName={copyTargetSubject?.name ?? ''}
 existingStudentIds={[]}
 onClose={() => setCopyTargetSubject(null)}
 onSuccess={() => {
 if (copyTargetSubject) {
 queryClient.invalidateQueries({ queryKey: ['enrollments', copyTargetSubject.id] });
 queryClient.invalidateQueries({ queryKey: ['subjects'] });
 }
 }}
 />

 <EnrollModal
 visible={showEnrollModal}
 onClose={handleCloseEnrollModal}
 onSuccess={handleEnrollSuccess}
 />

 <FacultySessionModal
 visible={!!facultyActiveSession}
 subjectName={facultyActiveSession?.subjectName || ''}
 correctCode={facultyActiveSession?.correctCode || ''}
 presentCount={liveCount && liveCount.sessionId === Number(facultyActiveSession?.id) ? liveCount.presentCount : 0}
 totalEnrolled={sessionRoster?.filter((s) => s.status === 'APPROVED').length ?? 0}
 sessionKey={facultyActiveSession?.id}
 duration={facultyActiveSession?.windowSeconds || 15}
 configuredDuration={facultyActiveSession?.configuredWindowSeconds ?? facultyActiveSession?.windowSeconds ?? sessionSeconds}
 ending={isEndingSession}
 onEndSession={() => handleEndSession()}
 />

 <AttendanceSummaryModal
 visible={!!summaryData}
 sessionId={summaryData?.sessionId || null}
 attendances={summaryData?.attendances || []}
 onClose={() => {
   setSummaryData(null);
   void recordPositiveMoment();
 }}
 />

 <FeedbackSheet
   visible={
     isFocused &&
     pendingReviewPrompt &&
     !facultyActiveSession &&
     !activeSessionId &&
     !summaryData &&
     !showCreateModal &&
     !showEnrollModal
   }
   mode="milestone"
   onClose={(optOut) => {
     void markPromptHandled(optOut);
   }}
 />

 {/* Global Activity Indicator for actions with Status */}
 {isActionLoading && !showCreateModal && !showEnrollModal && (
 <View className="absolute inset-0 items-center justify-center p-6" style={{ backgroundColor: colors.overlay }}>
 <View className="bg-light-card rounded-3xl px-10 py-7 items-center">
 <ActivityIndicator size="large" color={colors.primary} />
 <Text className="text-light-text font-bold mt-4 text-center">{actionLabel}</Text>
 </View>
 </View>
 )}

 </View>
 );
}
