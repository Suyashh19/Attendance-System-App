import React, { useEffect, useMemo, useState } from 'react';
import { View, FlatList, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons, Feather } from '@expo/vector-icons';
import { BottomSheet } from '../BottomSheet';
import { Button } from '../Button';
import { Text } from '../Text';
import { Avatar } from '../Avatar';
import { EmptyState } from '../EmptyState';
import { copySubjectStudents, getMySubjects, getSubjectEnrollments } from '../../services/attendance';
import { getErrorMessage } from '../../services/api';
import { showAlert } from '../../store/dialogStore';
import { colors } from '../../constants/theme';
import type { EnrolledStudent, Subject } from '../../types';

interface CopyStudentsModalProps {
  visible: boolean;
  targetSubjectId: number;
  targetSubjectName: string;
  existingStudentIds: number[];
  onClose: () => void;
  onSuccess: (copiedCount: number) => void;
}

/** Two-step sheet: pick one of the faculty's own subjects, then choose which students to copy. */
export function CopyStudentsModal({
  visible,
  targetSubjectId,
  targetSubjectName,
  existingStudentIds,
  onClose,
  onSuccess,
}: CopyStudentsModalProps) {
  const [sourceSubject, setSourceSubject] = useState<Subject | null>(null);
  const [subjectQuery, setSubjectQuery] = useState('');
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [submitting, setSubmitting] = useState(false);

  const existingSet = useMemo(() => new Set(existingStudentIds.map(Number)), [existingStudentIds]);

  const { data: allSubjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: getMySubjects,
    enabled: visible,
  });

  const otherSubjects = useMemo(() => {
    const q = subjectQuery.trim().toLowerCase();
    return allSubjects
      .filter((s) => Number(s.id) !== Number(targetSubjectId))
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q));
  }, [allSubjects, targetSubjectId, subjectQuery]);

  const sourceEnrollments = useQuery({
    queryKey: ['enrollments', Number(sourceSubject?.id)],
    queryFn: () => getSubjectEnrollments(Number(sourceSubject!.id)),
    enabled: visible && !!sourceSubject,
  });

  const approvedStudents = useMemo<EnrolledStudent[]>(() => {
    return (sourceEnrollments.data ?? [])
      .filter((s) => s.status === 'APPROVED')
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [sourceEnrollments.data]);

  const importableIds = useMemo(
    () => approvedStudents.filter((s) => !existingSet.has(Number(s.id))).map((s) => Number(s.id)),
    [approvedStudents, existingSet]
  );

  // Reset modal state on open/close
  useEffect(() => {
    if (!visible) {
      setSourceSubject(null);
      setSubjectQuery('');
      setStudentQuery('');
      setSelectedIds(new Set());
      setSubmitting(false);
    }
  }, [visible]);

  // Pre-select every student not yet enrolled whenever a source roster finishes loading
  useEffect(() => {
    if (!sourceSubject || sourceEnrollments.isLoading) return;
    setSelectedIds(new Set(importableIds));
  }, [sourceSubject?.id, sourceEnrollments.isLoading, importableIds]);

  const visibleStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return approvedStudents;
    return approvedStudents.filter((s) =>
      [s.name, s.prn, s.email].some((v) => v && String(v).toLowerCase().includes(q))
    );
  }, [approvedStudents, studentQuery]);

  const toggleStudent = (id: number) => {
    if (existingSet.has(id)) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allImportableSelected = importableIds.length > 0 && importableIds.every((id) => selectedIds.has(id));
  const toggleAll = () => {
    setSelectedIds(allImportableSelected ? new Set() : new Set(importableIds));
  };

  const handleCopy = async () => {
    if (!sourceSubject || selectedIds.size === 0 || submitting) return;
    try {
      setSubmitting(true);
      const result = await copySubjectStudents(targetSubjectId, Number(sourceSubject.id), [...selectedIds]);
      onSuccess(result.copied);
      onClose();
      showAlert(
        'Students Copied',
        result.copied > 0
          ? `${result.copied} ${result.copied === 1 ? 'student was' : 'students were'} added to ${targetSubjectName}.`
          : 'All selected students are already enrolled in this subject.'
      );
    } catch (err) {
      showAlert('Could not copy students', getErrorMessage(err, 'Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={() => !submitting && onClose()}
      title="Copy Students"
      subtitle={
        sourceSubject
          ? `From ${sourceSubject.name} → ${targetSubjectName}`
          : `Choose one of your subjects to copy students into ${targetSubjectName}`
      }
      style={{ height: '84%' }}
    >
      {!sourceSubject ? (
        <View className="flex-1">
          {allSubjects.length > 4 && (
            <View className="flex-row items-center bg-light border border-light-border rounded-2xl px-3.5 h-11 mb-3">
              <Ionicons name="search" size={16} color={colors.subtle} style={{ marginRight: 8 }} />
              <TextInput
                value={subjectQuery}
                onChangeText={setSubjectQuery}
                placeholder="Search your subjects"
                placeholderTextColor={colors.subtle}
                className="flex-1 text-light-text text-sm font-medium h-full"
              />
            </View>
          )}

          <FlatList
            data={otherSubjects}
            keyExtractor={(s) => String(s.id)}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <EmptyState
                icon="library-outline"
                text={allSubjects.length <= 1 ? 'You need at least one other subject to copy students from.' : 'No matching subjects found.'}
              />
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => {
                  setStudentQuery('');
                  setSourceSubject(item);
                }}
                activeOpacity={0.8}
                className="flex-row items-center p-3.5 mb-2.5 rounded-2xl bg-light border border-light-border"
              >
                <View className="w-10 h-10 rounded-xl items-center justify-center mr-3" style={{ backgroundColor: colors.primaryBg }}>
                  <Feather name="book-open" size={18} color={colors.primary} />
                </View>
                <View className="flex-1 mr-2">
                  <Text className="text-light-text font-bold text-[15px]" numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text className="text-light-muted text-xs font-medium mt-0.5" numberOfLines={1}>
                    {item.code} · {item.type === 'practical' ? 'Practical' : 'Theory'}
                    {item.span ? ` · ${item.span}` : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
              </TouchableOpacity>
            )}
          />
        </View>
      ) : (
        <View className="flex-1">
          <View className="flex-row items-center justify-between mb-3">
            <TouchableOpacity
              onPress={() => setSourceSubject(null)}
              disabled={submitting}
              activeOpacity={0.75}
              className="flex-row items-center py-1 pr-3"
            >
              <Ionicons name="chevron-back" size={17} color={colors.navy} />
              <Text className="text-light-text font-bold text-xs ml-0.5">Change subject</Text>
            </TouchableOpacity>

            {importableIds.length > 0 && (
              <TouchableOpacity onPress={toggleAll} disabled={submitting} activeOpacity={0.75} className="py-1 pl-3">
                <Text className="text-light-text font-bold text-xs">
                  {allImportableSelected ? 'Clear all' : `Select all (${importableIds.length})`}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {approvedStudents.length > 0 && (
            <View className="flex-row items-center bg-light border border-light-border rounded-2xl px-3.5 h-11 mb-3">
              <Ionicons name="search" size={16} color={colors.subtle} style={{ marginRight: 8 }} />
              <TextInput
                value={studentQuery}
                onChangeText={setStudentQuery}
                placeholder="Search by name or PRN"
                placeholderTextColor={colors.subtle}
                className="flex-1 text-light-text text-sm font-medium h-full"
              />
              {studentQuery ? (
                <TouchableOpacity onPress={() => setStudentQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close-circle" size={16} color={colors.subtle} />
                </TouchableOpacity>
              ) : null}
            </View>
          )}

          {sourceEnrollments.isLoading ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator size="large" color={colors.primary} />
              <Text className="text-light-muted text-sm font-medium mt-3">Loading students...</Text>
            </View>
          ) : (
            <FlatList
              data={visibleStudents}
              keyExtractor={(s) => String(s.id)}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 12, flexGrow: 1 }}
              ListEmptyComponent={
                <EmptyState
                  icon="people-outline"
                  text={approvedStudents.length === 0 ? 'No approved students in this subject yet.' : 'No students match your search.'}
                />
              }
              renderItem={({ item }) => {
                const id = Number(item.id);
                const alreadyIn = existingSet.has(id);
                const checked = selectedIds.has(id);
                return (
                  <TouchableOpacity
                    onPress={() => toggleStudent(id)}
                    disabled={alreadyIn || submitting}
                    activeOpacity={0.75}
                    className={`flex-row items-center p-3 mb-2 rounded-2xl border ${
                      alreadyIn
                        ? 'bg-light border-light-border opacity-60'
                        : checked
                        ? 'bg-light-primaryBg border-primary/40'
                        : 'bg-light-card border-light-border'
                    }`}
                  >
                    <Avatar name={item.name} size={38} />
                    <View className="flex-1 mx-3">
                      <Text className="text-light-text font-bold text-sm" numberOfLines={1}>
                        {item.name || 'Unnamed student'}
                      </Text>
                      <Text className="text-light-muted text-xs font-medium mt-0.5" numberOfLines={1}>
                        {item.prn ? `PRN: ${item.prn}` : item.email}
                      </Text>
                    </View>
                    {alreadyIn ? (
                      <View className="px-2.5 py-1 rounded-full bg-success-bg">
                        <Text className="text-success text-[11px] font-bold">Already added</Text>
                      </View>
                    ) : (
                      <View
                        className={`w-6 h-6 rounded-lg items-center justify-center border ${
                          checked ? 'bg-primary border-primary' : 'bg-white border-light-border'
                        }`}
                      >
                        {checked && <Ionicons name="checkmark" size={15} color={colors.white} />}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          )}

          <View className="pt-2">
            <Button
              title={
                selectedIds.size > 0
                  ? `Copy ${selectedIds.size} ${selectedIds.size === 1 ? 'Student' : 'Students'}`
                  : importableIds.length === 0 && approvedStudents.length > 0
                  ? 'All Students Already Added'
                  : 'Select Students to Copy'
              }
              icon="copy-outline"
              onPress={handleCopy}
              loading={submitting}
              disabled={selectedIds.size === 0 || submitting}
            />
          </View>
        </View>
      )}
    </BottomSheet>
  );
}
