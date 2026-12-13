import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Animated,
  Easing,
  AccessibilityInfo,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../constants/theme';
import { PRELOGIN_SHADOW } from '../../constants/welcomeContent';
import { Card } from '../Card';
import { Text } from '../Text';

interface ClassroomSimulationCardProps {
  /** Auto-plays while the simulation slide is visible. */
  active: boolean;
}

type SeatOutcome = 'present' | 'left_app' | 'on_call';
type SeatLiveStatus = 'pending' | 'present' | 'left_app' | 'on_call';

interface StudentConfig {
  id: number;
  name: string;
  outcome: SeatOutcome;
}

// 20 named students (4 rows x 5 columns): 18 verify present in random order, 2 get flagged
const STUDENTS: StudentConfig[] = [
  { id: 0, name: 'Aarav', outcome: 'present' },
  { id: 1, name: 'Priya', outcome: 'present' },
  { id: 2, name: 'Kabir', outcome: 'present' },
  { id: 3, name: 'Neha', outcome: 'present' },
  { id: 4, name: 'Rohan', outcome: 'present' },

  { id: 5, name: 'Diya', outcome: 'present' },
  { id: 6, name: 'Aman', outcome: 'left_app' },
  { id: 7, name: 'Vikram', outcome: 'present' },
  { id: 8, name: 'Ananya', outcome: 'present' },
  { id: 9, name: 'Omkar', outcome: 'present' },

  { id: 10, name: 'Meera', outcome: 'present' },
  { id: 11, name: 'Arjun', outcome: 'present' },
  { id: 12, name: 'Isha', outcome: 'present' },
  { id: 13, name: 'Sneha', outcome: 'on_call' },
  { id: 14, name: 'Karan', outcome: 'present' },

  { id: 15, name: 'Pooja', outcome: 'present' },
  { id: 16, name: 'Dev', outcome: 'present' },
  { id: 17, name: 'Tanvi', outcome: 'present' },
  { id: 18, name: 'Nikhil', outcome: 'present' },
  { id: 19, name: 'Riya', outcome: 'present' },
];

const SESSION_SECONDS = 12; // Within the official 10–15s configurable range
const START_DELAY_MS = 1100;
const COUNTDOWN_DURATION_MS = 10500;
const LOOP_PAUSE_MS = 3200;
const CODE_DIGITS = ['4', '8', '2', '9'];

/** Returns a random permutation of array indices so student check-ins scatter naturally. */
function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface StudentTileProps {
  name: string;
  status: SeatLiveStatus;
  reduceMotion: boolean;
}

const StudentTile = React.memo(({ name, status, reduceMotion }: StudentTileProps) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const checkOpacity = useRef(new Animated.Value(0)).current;
  const shakeX = useRef(new Animated.Value(0)).current;
  const badgeOpacity = useRef(new Animated.Value(0)).current;
  const badgeShiftY = useRef(new Animated.Value(6)).current;
  const prevStatusRef = useRef<SeatLiveStatus>('pending');

  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;

    if (status === 'pending') {
      scaleAnim.setValue(1);
      checkOpacity.setValue(0);
      shakeX.setValue(0);
      badgeOpacity.setValue(0);
      badgeShiftY.setValue(6);
      return;
    }

    if (status === 'present' && prev === 'pending') {
      if (reduceMotion) {
        checkOpacity.setValue(1);
        return;
      }
      scaleAnim.setValue(0.95);
      checkOpacity.setValue(0);
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scaleAnim, {
            toValue: 1.06,
            duration: 130,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 110,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(checkOpacity, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }

    if ((status === 'left_app' || status === 'on_call') && prev === 'pending') {
      if (reduceMotion) {
        badgeOpacity.setValue(1);
        badgeShiftY.setValue(0);
        return;
      }
      badgeOpacity.setValue(0);
      badgeShiftY.setValue(6);
      Animated.parallel([
        Animated.sequence([
          Animated.timing(shakeX, { toValue: -5, duration: 55, useNativeDriver: true }),
          Animated.timing(shakeX, { toValue: 5, duration: 55, useNativeDriver: true }),
          Animated.timing(shakeX, { toValue: -3, duration: 50, useNativeDriver: true }),
          Animated.timing(shakeX, { toValue: 3, duration: 50, useNativeDriver: true }),
          Animated.timing(shakeX, { toValue: 0, duration: 45, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(badgeOpacity, {
            toValue: 1,
            duration: 220,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(badgeShiftY, {
            toValue: 0,
            duration: 220,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    }
  }, [status, reduceMotion, scaleAnim, checkOpacity, shakeX, badgeOpacity, badgeShiftY]);

  const isPresent = status === 'present';
  const isFlagged = status === 'left_app' || status === 'on_call';

  const bg = isPresent ? colors.successBg : isFlagged ? colors.dangerBg : colors.white;
  const border = isPresent ? colors.success : isFlagged ? colors.danger : colors.border;

  return (
    <Animated.View
      style={{
        flex: 1,
        height: 58,
        borderRadius: 14,
        backgroundColor: bg,
        borderWidth: isPresent || isFlagged ? 1.4 : 1,
        borderColor: border,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 3,
        overflow: 'hidden',
        transform: [{ scale: scaleAnim }, { translateX: shakeX }],
      }}
    >
      {status === 'pending' && (
        <>
          <Ionicons name="person-outline" size={16} color={colors.muted} />
          <Text
            className="text-[11px] font-bold mt-1"
            style={{ color: colors.text }}
            numberOfLines={1}
          >
            {name}
          </Text>
        </>
      )}

      {isPresent && (
        <>
          <Animated.View style={{ opacity: checkOpacity, transform: [{ scale: checkOpacity }] }}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
          </Animated.View>
          <Text
            className="text-[11px] font-bold mt-0.5"
            style={{ color: colors.success }}
            numberOfLines={1}
          >
            {name}
          </Text>
        </>
      )}

      {isFlagged && (
        <Animated.View
          style={{
            alignItems: 'center',
            opacity: badgeOpacity,
            transform: [{ translateY: badgeShiftY }],
          }}
        >
          <Ionicons
            name={status === 'left_app' ? 'exit-outline' : 'call-outline'}
            size={16}
            color={colors.danger}
          />
          <Text
            className="text-[11px] font-extrabold mt-0.5"
            style={{ color: colors.danger }}
            numberOfLines={1}
          >
            {status === 'left_app' ? 'Left app' : 'On call'}
          </Text>
        </Animated.View>
      )}
    </Animated.View>
  );
});

/** Small illustrated human faculty character holding a phone at the podium. */
function HumanFacultyIllustration({ active }: { active: boolean }) {
  return (
    <View className="items-center justify-center">
      <View className="w-12 h-12 rounded-2xl bg-light-primaryBg items-center justify-center mb-1">
        <Svg width={38} height={38} viewBox="0 0 40 40">
          {/* Head */}
          <Circle cx={18} cy={11} r={5.5} fill="#17132B" />
          {/* Torso */}
          <Path d="M 8 30 C 8 21, 28 21, 28 30 Z" fill="#5232D5" />
          {/* Podium bar */}
          <Rect x={5} y={30} width={26} height={6} rx={2.5} fill="#17132B" opacity={0.18} />
          {/* Hand holding phone */}
          <Rect x={26} y={17} width={7} height={11} rx={2} fill="#17132B" />
          <Rect x={27.3} y={18.8} width={4.4} height={7.4} rx={1} fill={active ? '#7556EA' : '#FFFFFF'} />
          {active && (
            <Circle cx={29.5} cy={22.5} r={6} stroke="#5232D5" strokeWidth={1.3} fill="none" opacity={0.75} />
          )}
        </Svg>
      </View>
      <Text className="text-light-text text-[11px] font-extrabold">Faculty</Text>
      <Text className="text-light-muted text-[11px] font-semibold">
        {active ? 'Live' : 'Ready'}
      </Text>
    </View>
  );
}

/**
 * Smooth 60fps classroom simulation showing 1 human Faculty + 20 named Students:
 * Faculty taps Start -> 4-digit code appears on board -> 10–15s countdown (12s sample)
 * -> 18 students check in randomly across the room -> 2 rule violations caught
 * -> "Attendance saved" summary -> automatic loop.
 */
export function ClassroomSimulationCard({ active }: ClassroomSimulationCardProps) {
  const [runId, setRunId] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const [phase, setPhase] = useState<'ready' | 'live' | 'saved'>('ready');
  const [secondsLeft, setSecondsLeft] = useState(SESSION_SECONDS);
  const [statuses, setStatuses] = useState<SeatLiveStatus[]>(() => STUDENTS.map(() => 'pending'));
  const [caption, setCaption] = useState('Faculty taps Start to open a 10–15s class check-in.');
  const [trackWidth, setTrackWidth] = useState(200);

  const progressAnim = useRef(new Animated.Value(1)).current;
  const savedOpacity = useRef(new Animated.Value(0)).current;
  const savedScale = useRef(new Animated.Value(0.92)).current;
  const codeOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => null);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!active) {
      progressAnim.stopAnimation();
      return;
    }

    const timers: ReturnType<typeof setTimeout>[] = [];

    // Reset state cleanly on every loop
    setPhase('ready');
    setSecondsLeft(SESSION_SECONDS);
    setStatuses(STUDENTS.map(() => 'pending'));
    setCaption('Faculty taps Start to open a 10–15s class check-in.');
    progressAnim.setValue(1);
    savedOpacity.setValue(0);
    savedScale.setValue(0.92);
    codeOpacity.setValue(0);

    // Build randomized check-in timing order for the 18 honest students
    const honestStudents = shuffleArray(STUDENTS.filter((s) => s.outcome === 'present'));
    const flaggedStudents = STUDENTS.filter((s) => s.outcome !== 'present');

    // 1. Faculty starts session
    timers.push(
      setTimeout(() => {
        setPhase('live');
        setCaption('Code 4829 appears on screen. Students check in randomly.');

        if (reduceMotion) {
          codeOpacity.setValue(1);
        } else {
          Animated.timing(codeOpacity, {
            toValue: 1,
            duration: 240,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start();
        }

        Animated.timing(progressAnim, {
          toValue: 0,
          duration: reduceMotion ? 10 : COUNTDOWN_DURATION_MS,
          easing: Easing.linear,
          useNativeDriver: true,
        }).start();
      }, START_DELAY_MS)
    );

    // 2. Smooth 12s countdown display (within official 10–15s window)
    for (let s = 1; s <= SESSION_SECONDS; s++) {
      const at = START_DELAY_MS + Math.round((s / SESSION_SECONDS) * COUNTDOWN_DURATION_MS);
      timers.push(
        setTimeout(() => {
          setSecondsLeft(SESSION_SECONDS - s);
        }, at)
      );
    }

    // 3. Random-order natural student check-ins across all 4 rows
    honestStudents.forEach((student, orderIndex) => {
      const jitter = Math.floor(Math.random() * 260) - 130;
      const delayMs = Math.max(
        500,
        Math.min(
          COUNTDOWN_DURATION_MS - 450,
          700 + Math.round((orderIndex / (honestStudents.length - 1)) * 8700) + jitter
        )
      );

      timers.push(
        setTimeout(() => {
          setStatuses((prev) => {
            const next = [...prev];
            next[student.id] = 'present';
            return next;
          });
        }, START_DELAY_MS + delayMs)
      );
    });

    // 4. Two rule violations at scattered mid-session points
    flaggedStudents.forEach((student, idx) => {
      const delayMs = idx === 0 ? 4300 : 7500;
      timers.push(
        setTimeout(() => {
          setStatuses((prev) => {
            const next = [...prev];
            next[student.id] = student.outcome;
            return next;
          });

          if (student.outcome === 'left_app') {
            setCaption(`${student.name} left the app, so he was flagged automatically.`);
          } else {
            setCaption(`${student.name} started a phone call, so she was flagged automatically.`);
          }
        }, START_DELAY_MS + delayMs)
      );
    });

    // 5. End state: Attendance saved summary
    const endAt = START_DELAY_MS + COUNTDOWN_DURATION_MS + 150;
    timers.push(
      setTimeout(() => {
        setPhase('saved');
        setSecondsLeft(0);
        setCaption('Attendance saved — 18 present · 2 flagged · 0 absent.');

        if (reduceMotion) {
          savedOpacity.setValue(1);
          savedScale.setValue(1);
        } else {
          Animated.parallel([
            Animated.timing(savedOpacity, {
              toValue: 1,
              duration: 240,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(savedScale, {
              toValue: 1,
              duration: 240,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]).start();
        }
      }, endAt)
    );

    // 6. Auto-loop cleanly
    timers.push(
      setTimeout(() => {
        setRunId((n) => n + 1);
      }, endAt + LOOP_PAUSE_MS)
    );

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [active, runId, reduceMotion, progressAnim, savedOpacity, savedScale, codeOpacity]);

  const presentCount = statuses.filter((s) => s === 'present').length;
  const flaggedCount = statuses.filter((s) => s === 'left_app' || s === 'on_call').length;
  const pendingCount = statuses.filter((s) => s === 'pending').length;

  const progressTranslateX = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-trackWidth, 0],
  });

  const rows = [0, 1, 2, 3];

  return (
    <Card className="p-4 rounded-[22px]" style={PRELOGIN_SHADOW.card}>
      {/* Clean Simulation Header */}
      <View className="flex-row items-center mb-3">
        <View
          className="w-2.5 h-2.5 rounded-full mr-2"
          style={{
            backgroundColor:
              phase === 'saved'
                ? colors.success
                : flaggedCount > 0
                  ? colors.danger
                  : colors.primary,
          }}
        />
        <Text className="text-light-text text-[12px] font-extrabold" numberOfLines={1}>
          20-Student Live Demo
        </Text>
      </View>

      {/* Top Classroom Front: Human Faculty + Dark Glowing Live Code Board */}
      <View className="flex-row items-stretch mb-3">
        {/* Human Faculty Card */}
        <View className="bg-light rounded-2xl border border-light-border px-2.5 py-2.5 mr-2.5 justify-center items-center w-[76px]">
          <HumanFacultyIllustration active={phase === 'live'} />
        </View>

        {/* Classroom Code Display Board */}
        <View
          className="flex-1 rounded-2xl p-3 justify-between"
          style={{
            backgroundColor: colors.navy,
            borderWidth: 1,
            borderColor: 'rgba(117, 86, 234, 0.45)',
            shadowColor: colors.primary,
            shadowOpacity: 0.25,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 5 },
            elevation: 5,
          }}
        >
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-white/90 text-[11.5px] font-bold flex-1 mr-2" numberOfLines={1}>
              CS301 · OS
            </Text>
            <View
              className="px-2 py-0.5 rounded-full flex-row items-center"
              style={{ backgroundColor: phase === 'ready' ? colors.primary : 'rgba(255,255,255,0.16)' }}
            >
              <Ionicons
                name={phase === 'ready' ? 'play' : 'timer-outline'}
                size={11}
                color={colors.white}
                style={{ marginRight: 3 }}
              />
              <Text className="text-white text-[11px] font-extrabold">
                {phase === 'ready' ? 'Start' : `${secondsLeft}s`}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-white/75 text-[11px] font-bold tracking-widest mb-1">
                LIVE CODE
              </Text>
              {phase === 'ready' ? (
                <View className="h-[32px] justify-center">
                  <Text className="text-white/85 text-[12.5px] font-bold">
                    Tap Start...
                  </Text>
                </View>
              ) : (
                <Animated.View className="flex-row items-center" style={{ opacity: codeOpacity }}>
                  {CODE_DIGITS.map((digit, i) => (
                    <View
                      key={i}
                      className="w-7 h-8 rounded-lg items-center justify-center mr-1"
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.14)',
                        borderWidth: 1,
                        borderColor: 'rgba(117, 86, 234, 0.55)',
                      }}
                    >
                      <Text className="text-white text-[17px] font-extrabold">{digit}</Text>
                    </View>
                  ))}
                </Animated.View>
              )}
            </View>

            <View className="items-end">
              <Text className="text-white text-[16px] font-extrabold">
                {presentCount}/20
              </Text>
              <Text className="text-white/80 text-[11px] font-bold">
                {flaggedCount} flagged
              </Text>
            </View>
          </View>

          {/* Smooth 60fps linear countdown progress track */}
          <View
            onLayout={(e) => setTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
            className="h-1.5 rounded-full overflow-hidden mt-2.5"
            style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}
          >
            <Animated.View
              className="h-full w-full rounded-full"
              style={{
                backgroundColor: phase === 'saved' ? colors.success : '#8E75FF',
                transform: [{ translateX: progressTranslateX }],
              }}
            />
          </View>
        </View>
      </View>

      {/* Fixed-height 20-Student Classroom Grid / End Saved Summary */}
      <View style={{ height: 256, justifyContent: 'space-between' }}>
        {phase !== 'saved' ? (
          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            {rows.map((rowIdx) => (
              <View key={rowIdx} className="flex-row" style={{ gap: 6 }}>
                {STUDENTS.slice(rowIdx * 5, rowIdx * 5 + 5).map((student) => (
                  <StudentTile
                    key={student.id}
                    name={student.name}
                    status={statuses[student.id]}
                    reduceMotion={reduceMotion}
                  />
                ))}
              </View>
            ))}
          </View>
        ) : (
          <Animated.View
            style={{
              flex: 1,
              opacity: savedOpacity,
              transform: [{ scale: savedScale }],
            }}
            className="bg-light rounded-2xl border border-light-border p-5 items-center justify-center"
          >
            <View className="w-14 h-14 rounded-full bg-success-bg items-center justify-center mb-3">
              <Ionicons name="checkmark-circle" size={34} color={colors.success} />
            </View>
            <Text className="text-light-text text-[18px] font-extrabold mb-1">
              Attendance saved
            </Text>
            <Text className="text-light-muted text-[13px] font-bold text-center mb-4">
              18 present · 2 flagged · 0 absent
            </Text>
            <View className="bg-light-primaryBg px-4 py-2 rounded-full flex-row items-center">
              <Ionicons name="download-outline" size={15} color={colors.primary} style={{ marginRight: 6 }} />
              <Text className="text-primary text-[12px] font-extrabold">
                Ready for Excel (.xlsx) export
              </Text>
            </View>
          </Animated.View>
        )}
      </View>

      {/* Dynamic Event Caption */}
      <View
        className="rounded-xl px-3.5 py-2.5 mt-3 flex-row items-center"
        style={{
          backgroundColor:
            phase === 'saved'
              ? colors.successBg
              : caption.includes('flagged')
                ? colors.dangerBg
                : colors.primaryBg,
        }}
      >
        <Ionicons
          name={
            phase === 'saved'
              ? 'checkmark-circle'
              : caption.includes('flagged')
                ? 'alert-circle'
                : 'information-circle'
          }
          size={16}
          color={
            phase === 'saved'
              ? colors.success
              : caption.includes('flagged')
                ? colors.danger
                : colors.primary
          }
          style={{ marginRight: 8 }}
        />
        <Text
          className="text-[12px] font-bold flex-1 leading-[17px]"
          style={{
            color:
              phase === 'saved'
                ? colors.success
                : caption.includes('flagged')
                  ? colors.danger
                  : colors.primary,
          }}
        >
          {caption}
        </Text>
      </View>

      {/* Live Legend: Present / Flagged / Pending */}
      <View className="flex-row items-center justify-around mt-3 pt-2.5 border-t border-light-border">
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full bg-success mr-1.5" />
          <Text className="text-light-text text-[11.5px] font-bold">
            Present ({presentCount})
          </Text>
        </View>
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full bg-danger mr-1.5" />
          <Text className="text-light-text text-[11.5px] font-bold">
            Flagged ({flaggedCount})
          </Text>
        </View>
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full bg-light-subtle mr-1.5" />
          <Text className="text-light-muted text-[11.5px] font-bold">
            Pending ({pendingCount})
          </Text>
        </View>
      </View>
    </Card>
  );
}
