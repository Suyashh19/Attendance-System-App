import React, { useState, useMemo, useRef } from 'react';
import { View, TouchableOpacity, FlatList, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { editAttendanceRecord } from '../services/attendance';
import { getErrorMessage } from '../services/api';
import { showAlert } from '../store/dialogStore';
import { colors } from '../constants/theme';
import { Button } from './Button';
import { Text } from './Text';
import { Avatar } from './Avatar';
import { BottomSheet } from './BottomSheet';
import { StatusPill } from './StatusPill';

interface AttendanceSummaryModalProps {
  visible: boolean;
  sessionId: number | null;
  attendances: any[];
  onClose: () => void;
}

export function AttendanceSummaryModal({
  visible,
  sessionId,
  attendances: initialAttendances,
  onClose,
}: AttendanceSummaryModalProps) {
  const queryClient = useQueryClient();
  const [attendances, setAttendances] = useState(initialAttendances);
  const attendancesRef = useRef(attendances);
  attendancesRef.current = attendances;
  // Per-student in-flight lock so tapping one row does not block updating other students
  const [savingIds, setSavingIds] = useState<Set<number>>(new Set());
  // Default selected tab is iOS Users as requested
  const [selectedPlatform, setSelectedPlatform] = useState<'ios' | 'android'>('ios');

  const setSavingFor = (studentId: number, on: boolean) =>
    setSavingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(studentId);
      else next.delete(studentId);
      return next;
    });

  // Sync internal state if props change when opening
  React.useEffect(() => {
    if (visible) {
      setAttendances(initialAttendances);
      setSavingIds(new Set());
      setSelectedPlatform('ios');
    }
  }, [visible, initialAttendances]);

  const { mutate: editStatus } = useMutation({
    mutationFn: ({ studentId, status }: { studentId: number; status: string }) =>
      editAttendanceRecord(sessionId!, studentId, status, 'Manually updated by faculty'),
    onMutate: ({ studentId, status }) => {
      setSavingFor(studentId, true);
      const currentRow = attendancesRef.current.find((a) => a.studentId === studentId);
      const prevSnapshot = currentRow
        ? { status: currentRow.status, editedByFaculty: currentRow.editedByFaculty }
        : null;

      setAttendances((prev) =>
        prev.map((a) =>
          a.studentId === studentId
            ? { ...a, status, editedByFaculty: true }
            : a
        )
      );

      return { prevSnapshot };
    },
    onError: (err: any, variables, context) => {
      if (context?.prevSnapshot) {
        setAttendances((prev) =>
          prev.map((a) =>
            a.studentId === variables.studentId
              ? {
                  ...a,
                  status: context.prevSnapshot!.status,
                  editedByFaculty: context.prevSnapshot!.editedByFaculty,
                }
              : a
          )
        );
      }
      showAlert('Error', getErrorMessage(err, 'Failed to update attendance.'));
    },
    onSettled: (_data, _err, variables) => {
      setSavingFor(variables.studentId, false);
      if (sessionId != null) {
        queryClient.invalidateQueries({ queryKey: ['session-details', Number(sessionId)] });
      }
      queryClient.invalidateQueries({ queryKey: ['recent-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['subject-analytics'] });
    },
  });

  const getNextStatus = (currentStatus: string) => {
    if (currentStatus === 'PRESENT') return 'ABSENT';
    if (currentStatus === 'ABSENT') return 'PRESENT';
    return 'PRESENT'; // default fallback for INVALID
  };

  const handleToggleStudent = (item: any) => {
    if (!sessionId || savingIds.has(item.studentId)) return;

    if (item.status === 'EXCUSED') {
      showAlert(
        'Student is excused',
        `${item.student?.name || 'This student'} has approved leave for this lecture. Mark them present anyway?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Mark present',
            onPress: () => editStatus({ studentId: item.studentId, status: 'PRESENT' }),
          },
        ]
      );
      return;
    }

    editStatus({
      studentId: item.studentId,
      status: getNextStatus(item.status),
    });
  };

  const presentCount = attendances.filter((a) => a.status === 'PRESENT').length;
  const absentCount = attendances.filter((a) => a.status === 'ABSENT').length;

  const iosStudents = useMemo(
    () => attendances.filter((a) => a.student?.devicePlatform === 'ios'),
    [attendances]
  );

  const androidStudents = useMemo(
    () => attendances.filter((a) => a.student?.devicePlatform !== 'ios'),
    [attendances]
  );

  const displayedStudents = selectedPlatform === 'ios' ? iosStudents : androidStudents;

  if (!visible) return null;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Lecture Summary"
      subtitle={`${attendances.length} ${attendances.length === 1 ? 'student' : 'students'} in this class`}
      style={{ height: '88%' }}
    >
      {/* Present / Absent Count Cards (Unchanged Design) */}
      <View className="flex-row mb-3">
        <View className="flex-1 bg-success-bg rounded-2xl p-4 mr-3 flex-row items-center">
          <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mr-3">
            <Ionicons name="checkmark-circle" size={22} color={colors.success} />
          </View>
          <View>
            <Text className="text-success text-2xl font-extrabold">{presentCount}</Text>
            <Text className="text-success text-[11px] font-bold tracking-widest">PRESENT</Text>
          </View>
        </View>
        <View className="flex-1 bg-danger-bg rounded-2xl p-4 flex-row items-center">
          <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mr-3">
            <Ionicons name="close-circle" size={22} color={colors.danger} />
          </View>
          <View>
            <Text className="text-danger text-2xl font-extrabold">{absentCount}</Text>
            <Text className="text-danger text-[11px] font-bold tracking-widest">ABSENT</Text>
          </View>
        </View>
      </View>

      {/* Selectable Platform Tabs (iOS Users default) */}
      <View className="flex-row bg-light-bg p-1 rounded-2xl mb-3 border border-light-border">
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setSelectedPlatform('ios')}
          accessibilityRole="tab"
          accessibilityState={{ selected: selectedPlatform === 'ios' }}
          className={`flex-1 flex-row items-center justify-center py-2.5 rounded-xl ${
            selectedPlatform === 'ios' ? 'bg-primary' : 'bg-transparent'
          }`}
        >
          <Ionicons
            name="logo-apple"
            size={16}
            color={selectedPlatform === 'ios' ? colors.white : colors.muted}
            style={{ marginRight: 6 }}
          />
          <Text
            className={`text-xs font-bold ${
              selectedPlatform === 'ios' ? 'text-white' : 'text-light-muted'
            }`}
          >
            iOS Users ({iosStudents.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setSelectedPlatform('android')}
          accessibilityRole="tab"
          accessibilityState={{ selected: selectedPlatform === 'android' }}
          className={`flex-1 flex-row items-center justify-center py-2.5 rounded-xl ${
            selectedPlatform === 'android' ? 'bg-primary' : 'bg-transparent'
          }`}
        >
          <Ionicons
            name="logo-android"
            size={16}
            color={selectedPlatform === 'android' ? colors.white : colors.muted}
            style={{ marginRight: 6 }}
          />
          <Text
            className={`text-xs font-bold ${
              selectedPlatform === 'android' ? 'text-white' : 'text-light-muted'
            }`}
          >
            Android Users ({androidStudents.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Helper Banner */}
      <View className="bg-light-primaryBg rounded-2xl px-4 py-3 mb-2 flex-row items-center">
        <Ionicons name="hand-left-outline" size={16} color={colors.navy} style={{ marginRight: 10 }} />
        <Text className="text-light-text text-[13px] font-medium flex-1 leading-[18px]">
          {selectedPlatform === 'ios'
            ? 'Tap the status pill next to any iOS student to manually mark them present.'
            : 'Tap the status pill next to any student to adjust their attendance before closing.'}
        </Text>
      </View>

      {/* Filtered Student List */}
      <FlatList
        data={displayedStudents}
        keyExtractor={(item) => String(item.studentId)}
        className="flex-1"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View className="py-10 items-center justify-center">
            <Ionicons
              name={selectedPlatform === 'ios' ? 'logo-apple' : 'logo-android'}
              size={36}
              color={colors.subtle}
              style={{ marginBottom: 8 }}
            />
            <Text className="text-light-muted text-sm font-semibold text-center">
              {selectedPlatform === 'ios'
                ? 'No iOS students enrolled in this subject.\nYou can add one under Subject → Add Student.'
                : 'No Android students enrolled in this subject.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isSavingRow = savingIds.has(item.studentId);
          return (
            <View className="flex-row items-center py-3 border-b border-light-border">
              <Avatar name={item.student.name} size={40} />
              <View className="flex-1 mx-3">
                <Text className="text-light-text text-[15px] font-bold" numberOfLines={1}>
                  {item.student.name}
                </Text>
                <Text className="text-light-muted text-xs font-medium mt-0.5">
                  {item.student.prn ? `PRN: ${item.student.prn}` : item.student.id}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => handleToggleStudent(item)}
                disabled={isSavingRow}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityState={{ disabled: isSavingRow, busy: isSavingRow }}
                accessibilityLabel={`${item.student.name} is ${item.status}. Tap to change.`}
                style={{ opacity: isSavingRow ? 0.7 : 1 }}
                className="flex-row items-center"
              >
                <StatusPill status={item.status} edited={item.editedByFaculty} />
                {isSavingRow ? (
                  <ActivityIndicator size="small" color={colors.primary} style={{ marginLeft: 8 }} />
                ) : (
                  <Ionicons name="swap-horizontal" size={14} color={colors.subtle} style={{ marginLeft: 6 }} />
                )}
              </TouchableOpacity>
            </View>
          );
        }}
      />

      <Button title="Done" onPress={onClose} className="mt-4" />
    </BottomSheet>
  );
}
