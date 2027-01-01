import React, { useState } from 'react';
import { View, ScrollView, TouchableOpacity, Switch, TextInput, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { showAlert } from '../store/dialogStore';
import { useAuthStore } from '../store/authStore';
import { useSettingsStore } from '../store/settingsStore';
import { useOnboardingStore } from '../store/onboardingStore';
import { UnoAvatar } from '../components/onboarding/UnoAvatar';
import { TourTarget } from '../components/onboarding/TourTarget';
import { INTERACTIVE_TOUR_STEPS } from '../constants/onboardingTour';
import {
  DEFAULT_CALENDAR,
  MONTH_NAMES,
  monthShort,
  validateCalendar,
  type SemesterCalendar,
} from '../utils/academicYear';
import {
  MIN_SESSION_SECONDS,
  MAX_SESSION_SECONDS,
  SESSION_SECONDS_OPTIONS,
  sameCalendar,
  validateCustomSessionSeconds,
  type HomeStart,
} from '../utils/settings';
import { colors } from '../constants/theme';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ChangePasswordRow } from '../components/ChangePasswordRow';
import { ManageAccountRow } from '../components/ManageAccountRow';
import { Chip } from '../components/Chip';
import { SectionLabel } from '../components/EmptyState';
import { ScreenHeader } from '../components/ScreenHeader';
import { SegmentedControl } from '../components/SegmentedControl';
import { Text } from '../components/Text';

type Field = keyof SemesterCalendar;

const FIELD_TITLES: Record<Field, string> = {
  oddStart: 'Odd semester starts in',
  oddEnd: 'Odd semester ends in',
  evenStart: 'Even semester starts in',
  evenEnd: 'Even semester ends in',
};

/** Account security for everyone; for faculty also the semester months and a few preferences kept on this phone. */
export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isFaculty = user?.role === 'faculty';
  const resetTour = useOnboardingStore((s) => s.resetTour);
  const openFeatureGuides = useOnboardingStore((s) => s.openFeatureGuides);
  const isTourActive = useOnboardingStore((s) => s.isActive);
  const currentStepIndex = useOnboardingStore((s) => s.currentStepIndex);

  const scrollRef = React.useRef<ScrollView>(null);
  const currentStep = INTERACTIVE_TOUR_STEPS[currentStepIndex];

  React.useEffect(() => {
    if (!isTourActive) return;
    if (currentStep?.id === 'settings_attendance_preferences') {
      scrollRef.current?.scrollTo({ y: 340, animated: true });
    } else if (currentStep?.id === 'settings_semester_months') {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [isTourActive, currentStep?.id]);

  const saved = useSettingsStore((s) => s.calendar);
  const confirmStart = useSettingsStore((s) => s.confirmStart);
  const homeStart = useSettingsStore((s) => s.homeStart);
  const sessionSeconds = useSettingsStore((s) => s.sessionSeconds);
  const update = useSettingsStore((s) => s.update);

  // Months are edited here and only take effect when saved
  const [draft, setDraft] = useState<SemesterCalendar>(saved);
  const [picking, setPicking] = useState<Field | null>(null);
  const isCustomSeconds = !(SESSION_SECONDS_OPTIONS as readonly number[]).includes(sessionSeconds);
  const [customSecondsInput, setCustomSecondsInput] = useState(
    isCustomSeconds ? String(sessionSeconds) : ''
  );
  const [customSecondsError, setCustomSecondsError] = useState<string | null>(null);

  React.useEffect(() => {
    if (!(SESSION_SECONDS_OPTIONS as readonly number[]).includes(sessionSeconds)) {
      setCustomSecondsInput(String(sessionSeconds));
    }
  }, [sessionSeconds]);

  const handleSaveCustomSeconds = () => {
    const { value, error } = validateCustomSessionSeconds(customSecondsInput);
    if (error || value === null) {
      setCustomSecondsError(error);
      return;
    }
    setCustomSecondsError(null);
    update({ sessionSeconds: value });
    Keyboard.dismiss();
  };

  const problem = validateCalendar(draft);
  const changed = !sameCalendar(draft, saved);
  const isStandard = sameCalendar(draft, DEFAULT_CALENDAR);

  const saveMonths = () => {
    if (problem || !changed) return;
    update({ calendar: draft });
    showAlert('Saved', 'The semester months were updated. Your subjects now follow this calendar.');
  };

  const handleRestartTour = async () => {
    await resetTour(user?.id);
    router.replace('/(tabs)/home');
  };

  const MonthRow = ({ field, label, last }: { field: Field; label: string; last?: boolean }) => (
    <TouchableOpacity
      onPress={() => setPicking(field)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${MONTH_NAMES[draft[field] - 1]}. Tap to change`}
      className={`px-4 h-14 flex-row items-center ${last ? '' : 'border-b border-light-border'}`}
    >
      <Text className="text-light-text font-semibold text-[15px] flex-1">{label}</Text>
      <Text className="text-light-text font-bold text-[15px] mr-2">{MONTH_NAMES[draft[field] - 1]}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
    </TouchableOpacity>
  );

  return (
    <View className="flex-1 bg-light">
      <ScreenHeader title="Settings" subtitle={isFaculty ? 'Password, semester months and preferences' : 'Account security'} />

      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <SectionLabel className="mb-3 ml-1">ACCOUNT</SectionLabel>
        <Card className="overflow-hidden mb-8">
          <ChangePasswordRow divider />
          <ManageAccountRow />
        </Card>

        {isFaculty && (
          <>
            <TourTarget targetKey="tour_settings_months" borderRadius={24}>
              <SectionLabel className="mb-1 ml-1">SEMESTER MONTHS</SectionLabel>
              <Text className="text-light-muted text-[13px] leading-5 ml-1 mb-3">
                Choose when your college's semesters run. The app uses this to decide which semester is current. Months
                between the two semesters count as part of the next one.
              </Text>

              <Card className="overflow-hidden mb-3">
                <View className="px-4 pt-3 pb-1 flex-row items-center">
                  <Ionicons name="sunny-outline" size={16} color={colors.primary} style={{ marginRight: 8 }} />
                  <Text className="text-light-text font-extrabold text-[15px]">Odd semester</Text>
                </View>
                <MonthRow field="oddStart" label="Starts" />
                <MonthRow field="oddEnd" label="Ends" last />
              </Card>

              <Card className="overflow-hidden mb-3">
                <View className="px-4 pt-3 pb-1 flex-row items-center">
                  <Ionicons name="leaf-outline" size={16} color={colors.primary} style={{ marginRight: 8 }} />
                  <Text className="text-light-text font-extrabold text-[15px]">Even semester</Text>
                </View>
                <MonthRow field="evenStart" label="Starts" />
                <MonthRow field="evenEnd" label="Ends" last />
              </Card>

              {problem ? (
                <View className="flex-row items-start bg-danger-bg rounded-2xl px-4 py-3 mb-3">
                  <Ionicons name="alert-circle" size={16} color={colors.danger} style={{ marginRight: 8, marginTop: 1 }} />
                  <Text className="text-danger text-[13px] font-semibold flex-1">{problem}</Text>
                </View>
              ) : (
                <Text className="text-light-muted text-xs font-medium ml-1 mb-3">
                  The academic year runs {monthShort(draft.oddStart)} to {monthShort(draft.evenEnd)}.
                  {isStandard ? ' These are the standard months.' : ''}
                </Text>
              )}

              <Button title="Save months" icon="checkmark" onPress={saveMonths} disabled={!!problem || !changed} />
              <Button
                title="Use standard months"
                variant="outline"
                icon="refresh"
                onPress={() => setDraft(DEFAULT_CALENDAR)}
                disabled={isStandard}
                className="mt-3"
              />
            </TourTarget>

            <TourTarget targetKey="tour_settings_preferences" borderRadius={24} style={{ marginTop: 28 }}>
              <SectionLabel className="mb-3 ml-1">PREFERENCES</SectionLabel>
              <Card className="overflow-hidden mb-3">
                <View className="px-4 py-4 border-b border-light-border">
                  <Text className="text-light-text font-semibold text-[15px]">Attendance time</Text>
                  <Text className="text-light-muted text-xs font-medium mt-0.5 mb-3">
                    How many seconds students get to type the code after you start a session.
                  </Text>
                  <View className="flex-row flex-wrap">
                    {SESSION_SECONDS_OPTIONS.map((seconds) => (
                      <Chip
                        key={seconds}
                        label={`${seconds}s`}
                        selected={sessionSeconds === seconds}
                        onPress={() => {
                          setCustomSecondsInput('');
                          setCustomSecondsError(null);
                          update({ sessionSeconds: seconds });
                        }}
                        className="mr-2 mb-2"
                      />
                    ))}
                  </View>

                  <Text className="text-light-muted text-xs font-medium mt-1 mb-2">
                    Or enter custom seconds ({MIN_SESSION_SECONDS}s–{MAX_SESSION_SECONDS}s):
                  </Text>
                  <View className="flex-row items-center">
                    <View
                      className="flex-1 h-11 rounded-xl px-3.5 justify-center mr-2"
                      style={{
                        borderWidth: 1.5,
                        borderColor: customSecondsError ? colors.danger : colors.border,
                        backgroundColor: colors.bg,
                      }}
                    >
                      <TextInput
                        value={customSecondsInput}
                        onChangeText={(text) => {
                          setCustomSecondsInput(text.replace(/\D/g, '').slice(0, 2));
                          if (customSecondsError) setCustomSecondsError(null);
                        }}
                        placeholder={`e.g. 25 (${MIN_SESSION_SECONDS}–${MAX_SESSION_SECONDS}s)`}
                        placeholderTextColor={colors.subtle}
                        selectionColor={colors.primary}
                        keyboardType="number-pad"
                        returnKeyType="done"
                        maxLength={2}
                        onSubmitEditing={handleSaveCustomSeconds}
                        className="text-light-text font-semibold text-[14px] h-full"
                        accessibilityLabel="Custom attendance time in seconds"
                      />
                    </View>
                    <TouchableOpacity
                      onPress={handleSaveCustomSeconds}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel="Apply custom attendance time"
                      className="h-11 px-4 rounded-xl bg-primary items-center justify-center"
                      style={{ backgroundColor: colors.primary }}
                    >
                      <Text className="text-white text-sm font-bold">Set</Text>
                    </TouchableOpacity>
                  </View>

                  {customSecondsError ? (
                    <View className="flex-row items-center mt-2">
                      <Ionicons name="alert-circle" size={14} color={colors.danger} style={{ marginRight: 5 }} />
                      <Text className="text-danger text-xs font-medium flex-1">{customSecondsError}</Text>
                    </View>
                  ) : isCustomSeconds ? (
                    <Text className="text-light-text text-xs font-semibold mt-2">
                      Active custom window: {sessionSeconds}s
                    </Text>
                  ) : null}
                </View>

                <View className="px-4 py-4 flex-row items-center border-b border-light-border">
                  <View className="flex-1 mr-3">
                    <Text className="text-light-text font-semibold text-[15px]">Ask before starting attendance</Text>
                    <Text className="text-light-muted text-xs font-medium mt-0.5">
                      Show a confirmation first. Turn off to start with one tap.
                    </Text>
                  </View>
                  <Switch
                    value={confirmStart}
                    onValueChange={(value) => update({ confirmStart: value })}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor={colors.white}
                    accessibilityLabel="Ask before starting attendance"
                  />
                </View>

                <View className="px-4 py-4">
                  <Text className="text-light-text font-semibold text-[15px]">Open Subjects on</Text>
                  <Text className="text-light-muted text-xs font-medium mt-0.5 mb-3">
                    Where the Subjects tab starts when you open it.
                  </Text>
                  <SegmentedControl<HomeStart>
                    options={[
                      { key: 'semester', label: 'Current semester' },
                      { key: 'years', label: 'Year list' },
                    ]}
                    value={homeStart}
                    onChange={(value) => update({ homeStart: value })}
                  />
                </View>
              </Card>
            </TourTarget>

            <SectionLabel className="mt-8 mb-3 ml-1">HELP & FEATURE GUIDES</SectionLabel>
            <Card className="overflow-hidden mb-3">
              <TouchableOpacity
                onPress={openFeatureGuides}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Open Uno feature guides and live demo"
                className="px-4 py-4 flex-row items-center border-b border-light-border"
              >
                <View className="w-10 h-10 rounded-2xl bg-light-primaryBg items-center justify-center">
                  <Ionicons name="list" size={18} color={colors.primary} />
                </View>
                <View className="flex-1 ml-3 mr-2">
                  <Text className="text-light-text font-bold text-[15px]">Feature Guides & Live Demo</Text>
                  <Text className="text-light-muted text-xs font-medium mt-0.5">
                    Try the attendance demo or view guides for Subjects, Leaves, and Reports.
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleRestartTour}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Start optional walkthrough with Uno"
                className="px-4 py-4 flex-row items-center"
              >
                <UnoAvatar size="md" />
                <View className="flex-1 ml-3 mr-2">
                  <Text className="text-light-text font-bold text-[15px]">Interactive Walkthrough with Uno</Text>
                  <Text className="text-light-muted text-xs font-medium mt-0.5">
                    Take an optional step-by-step tour anytime.
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
              </TouchableOpacity>
            </Card>

            <Text className="text-light-subtle text-xs font-medium text-center mt-4 px-4 leading-[18px]">
              The semester months and preferences are saved on this phone only. Student phones use the standard months
              until your college's calendar is shared with them.
            </Text>
          </>
        )}
      </ScrollView>

      <BottomSheet
        visible={picking !== null}
        onClose={() => setPicking(null)}
        title={picking ? FIELD_TITLES[picking] : ''}
        subtitle="Choose a month."
      >
        <View className="flex-row flex-wrap">
          {MONTH_NAMES.map((name, i) => {
            const month = i + 1;
            return (
              <Chip
                key={name}
                label={monthShort(month)}
                selected={picking !== null && draft[picking] === month}
                onPress={() => {
                  if (picking) setDraft({ ...draft, [picking]: month });
                  setPicking(null);
                }}
                className="mr-2 mb-2"
              />
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}
