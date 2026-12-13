import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/theme';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { SegmentedControl } from './SegmentedControl';
import { Text } from './Text';
import { shareAppWithFaculty } from '../utils/shareApp';
import { STUDENT_REFERRAL_CTA } from '../constants/welcomeContent';

interface HowItWorksSheetProps {
  visible: boolean;
  onClose: () => void;
  onCreateAccount?: (role: 'faculty' | 'student') => void;
}

const FACULTY_STEPS = [
  {
    num: '01',
    title: 'Create subjects & share code',
    desc: 'Organize Theory & Practical subjects by academic year and semester.',
  },
  {
    num: '02',
    title: 'Display a 4-digit live code',
    desc: 'Start a 10–15s session with one tap and monitor real-time check-ins.',
  },
  {
    num: '03',
    title: 'Approve leaves & export Excel',
    desc: 'Unmarked students close as absent automatically; export .xlsx reports anytime.',
  },
];

const STUDENT_STEPS = [
  {
    num: '01',
    title: 'Join subjects with faculty code',
    desc: 'Enter the subject code shared by your teacher to enroll.',
  },
  {
    num: '02',
    title: 'Mark present from your phone',
    desc: 'Enter the 4-digit class code; your account stays bound to one phone.',
  },
  {
    num: '03',
    title: 'Track 75% goal & apply for leave',
    desc: 'Monitor your monthly calendar, eligibility target, and leave approvals.',
  },
];

/** Pre-login overview sheet explaining Faculty & Student workflows and privacy commitments. */
export function HowItWorksSheet({ visible, onClose, onCreateAccount }: HowItWorksSheetProps) {
  const [role, setRole] = useState<'faculty' | 'student'>('faculty');
  const steps = role === 'faculty' ? FACULTY_STEPS : STUDENT_STEPS;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="How Attendance System Works"
      subtitle="Structured classroom attendance without paper registers."
    >
      <SegmentedControl<'faculty' | 'student'>
        options={[
          { key: 'faculty', label: 'For Faculty' },
          { key: 'student', label: 'For Students' },
        ]}
        value={role}
        onChange={setRole}
        className="mb-4"
      />

      <View className="bg-light rounded-2xl border border-light-border p-4 mb-4">
        {steps.map((item, idx) => (
          <View
            key={item.num}
            className={`flex-row items-start ${
              idx < steps.length - 1 ? 'mb-3.5 pb-3.5 border-b border-light-border' : ''
            }`}
          >
            <Text className="text-[12.5px] font-extrabold mr-3 mt-0.5" style={{ color: colors.primary }}>
              {item.num}
            </Text>
            <View className="flex-1">
              <Text className="text-light-text font-bold text-[14px]">{item.title}</Text>
              <Text className="text-light-muted text-xs font-medium mt-0.5 leading-[17px]">
                {item.desc}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View className="flex-row items-center justify-center mb-4">
        <Ionicons name="shield-checkmark-outline" size={15} color={colors.muted} style={{ marginRight: 6 }} />
        <Text className="text-light-muted text-xs font-medium">
          Single-phone lock · No GPS · No camera · Encrypted
        </Text>
      </View>

      {onCreateAccount ? (
        <Button
          title={`Continue as ${role === 'faculty' ? 'Faculty' : 'Student'}`}
          icon="arrow-forward"
          onPress={() => {
            onClose();
            onCreateAccount(role);
          }}
        />
      ) : null}

      {role === 'student' && (
        <TouchableOpacity
          onPress={shareAppWithFaculty}
          activeOpacity={0.75}
          className="mt-3 py-2.5 flex-row items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="Recommend this app to your faculty"
        >
          <Ionicons name="share-outline" size={15} color={colors.primary} style={{ marginRight: 6 }} />
          <Text className="text-primary font-bold text-xs">
            {STUDENT_REFERRAL_CTA}
          </Text>
        </TouchableOpacity>
      )}
    </BottomSheet>
  );
}
