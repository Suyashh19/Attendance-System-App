import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { PreferredRole } from '../store/preLoginStore';
import { colors } from './theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Quieter surface shadows reserved for pre-login cards and bars. */
export const PRELOGIN_SHADOW = {
  card: {
    shadowColor: colors.navy,
    shadowOpacity: 0.035,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  soft: {
    shadowColor: colors.navy,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  bar: {
    shadowColor: colors.navy,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -3 },
    elevation: 6,
  },
} as const;

export interface WelcomeSlideMeta {
  key: 'about' | 'workflow' | 'trust';
  title: string;
  subtitle: string;
}

export const WELCOME_SLIDES: WelcomeSlideMeta[] = [
  {
    key: 'about',
    title: 'Attendance, Made Simple.',
    subtitle: 'Fast, reliable classroom attendance for students and faculty.',
  },
  {
    key: 'workflow',
    title: 'How Every Class Works',
    subtitle: 'See the step-by-step workflow and a live 20-student preview.',
  },
  {
    key: 'trust',
    title: 'Proxy-Free. Private by Design.',
    subtitle: 'Built for college classrooms without GPS tracking or camera access.',
  },
];

export const SLIDE1_PILLARS: readonly { label: string; hint: string }[] = [
  { label: 'Zero Paper', hint: 'Digital class roll' },
  { label: 'From Seats', hint: 'Marked in seconds' },
  { label: 'Export Ready', hint: 'Instant sheets' },
];

export interface SlideOneCapability {
  title: string;
  desc: string;
}

export const SLIDE1_FACULTY_ITEMS: readonly SlideOneCapability[] = [
  { title: 'Theory & Practicals', desc: 'Set up subjects and share one join code' },
  {
    title: 'Semester-Wise Arrangement',
    desc: 'Group courses cleanly by academic year and Odd/Even term',
  },
  { title: 'Leave Approvals', desc: 'Review student requests right inside the app' },
  { title: 'Quick Corrections', desc: 'Update any past lecture record anytime' },
  { title: 'Excel (.xlsx) Export', desc: 'Download formatted sheets for department files' },
];

export const SLIDE1_STUDENT_ITEMS: readonly SlideOneCapability[] = [
  { title: 'Join by Subject Code', desc: 'Enroll quickly with your teacher’s code' },
  { title: '75% Goal & Calendar', desc: 'Monitor your percentage and monthly log' },
  { title: 'In-App Leave Requests', desc: 'Submit leaves directly from your phone' },
];

export const SLIDE1_TRUST_LINE = 'Registered-device verification · No camera access · Ad-free';

export const CLASSROOM_FLOW: {
  icon: IconName;
  title: string;
  desc: string;
}[] = [
  {
    icon: 'add-circle-outline',
    title: 'Instructor launches a 10–15s session',
    desc: 'Share your subject code once; open attendance with one tap.',
  },
  {
    icon: 'keypad-outline',
    title: 'Students verify from their seats',
    desc: 'An in-app alert prompts learners to submit the live digits.',
  },
  {
    icon: 'document-text-outline',
    title: 'Records close and export automatically',
    desc: 'Unmarked entries lock absent; review leaves or download .xlsx sheets.',
  },
];

export const TRUST_FACTS: {
  icon: IconName;
  title: string;
  desc: string;
}[] = [
  {
    icon: 'phone-portrait-outline',
    title: 'One phone per student',
    desc: 'Blocks friend proxies. Moving to a new phone requires an email code (30-day cooldown).',
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'Active attendance-window verification',
    desc: 'Detects leaving the app, active phone calls, and split-screen during check-in.',
  },
  {
    icon: 'eye-off-outline',
    title: 'Zero surveillance',
    desc: 'No GPS location tracking, no camera access, and zero ads.',
  },
  {
    icon: 'trash-outline',
    title: 'Encrypted & deletable',
    desc: 'HTTPS in transit with email OTP. Delete your account anytime in Settings.',
  },
];

export const ROLE_CHOICES: {
  key: PreferredRole;
  label: string;
  hint: string;
  icon: IconName;
}[] = [
  {
    key: 'faculty',
    label: "I'm Faculty",
    hint: 'Manage classes & Excel',
    icon: 'briefcase-outline',
  },
  {
    key: 'student',
    label: "I'm a Student",
    hint: 'Mark attendance & 75%',
    icon: 'school-outline',
  },
];

export const STUDENT_REFERRAL_PROMPT = 'Not using this in class yet?';
export const STUDENT_REFERRAL_CTA = 'Share Attendance System with your faculty';
