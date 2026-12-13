import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, {
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Rect,
  Circle,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { Text } from '../Text';
import { colors, fonts } from '../../constants/theme';
import {
  PRELOGIN_SHADOW,
  SLIDE1_FACULTY_ITEMS,
  SLIDE1_PILLARS,
  SLIDE1_STUDENT_ITEMS,
  SLIDE1_TRUST_LINE,
} from '../../constants/welcomeContent';
import type { PreferredRole } from '../../store/preLoginStore';

const TYPE = {
  cardTitle: { fontSize: 15, lineHeight: 20, fontFamily: fonts.semibold, color: colors.text },
  body: { fontSize: 13, lineHeight: 19, fontFamily: fonts.regular, color: colors.muted },
} as const;

/** Crisp isometric 3D vector stage showing Faculty session -> Students -> Saved Sheet. */
function Classroom3DStage({ reduceMotion }: { reduceMotion: boolean }) {
  const floatAnim = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (reduceMotion) {
      floatAnim.setValue(0.5);
      return;
    }

    floatAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 3400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 3400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [floatAnim, reduceMotion]);

  const translateY = floatAnim.interpolate({ inputRange: [0, 1], outputRange: [-2.5, 2.5] });
  const rotateX = floatAnim.interpolate({ inputRange: [0, 1], outputRange: ['-2deg', '2deg'] });
  const rotateY = floatAnim.interpolate({ inputRange: [0, 1], outputRange: ['2.5deg', '-2.5deg'] });

  return (
    <Animated.View
      style={[
        {
          alignItems: 'center',
          justifyContent: 'center',
        },
        !reduceMotion && {
          transform: [{ perspective: 900 }, { translateY }, { rotateX }, { rotateY }],
        },
      ]}
    >
      <Svg width="100%" height={138} viewBox="0 0 320 138" fill="none">
        <Defs>
          <LinearGradient id="stageBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#F8F7FC" />
            <Stop offset="1" stopColor="#EFEBF9" />
          </LinearGradient>
          <LinearGradient id="facultyFace" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#261F47" />
            <Stop offset="1" stopColor="#17132B" />
          </LinearGradient>
        </Defs>

        {/* Subtle studio surface */}
        <Rect x={4} y={4} width={312} height={130} rx={14} fill="url(#stageBg)" />

        {/* Ambient 3D floor shadows */}
        <Ellipse cx={76} cy={112} rx={48} ry={10} fill="#DCD6EC" opacity={0.6} />
        <Ellipse cx={222} cy={116} rx={68} ry={11} fill="#DCD6EC" opacity={0.65} />

        {/* Left 3D Tablet (Faculty Session) — extruded base + angled face */}
        <Path
          d="M 28 36 L 112 22 L 118 26 L 118 96 L 34 110 L 28 106 Z"
          fill="#0D0A1B"
        />
        <Path
          d="M 28 36 L 112 22 L 112 92 L 28 106 Z"
          fill="url(#facultyFace)"
          stroke="#3D3469"
          strokeWidth={1}
        />
        {/* Live status dot + abstract Faculty UI bars */}
        <Circle cx={42} cy={47} r={3.5} fill="#0B815A" />
        <Rect x={50} y={44.5} width={28} height={5} rx={2.5} fill="#FFFFFF" opacity={0.85} />
        <Rect x={38} y={58} width={58} height={18} rx={5} fill="#2B2550" stroke="#5232D5" strokeWidth={1} />
        <Rect x={46} y={64.5} width={42} height={5} rx={2.5} fill="#C6BFE6" opacity={0.9} />
        <Rect x={38} y={83} width={44} height={4} rx={2} fill="#8E86B3" opacity={0.55} />

        {/* Connecting 3D signal arc */}
        <Path
          d="M 112 56 C 142 36, 160 44, 174 56"
          stroke="#5232D5"
          strokeWidth={1.8}
          strokeDasharray="4 3"
          strokeLinecap="round"
        />
        <Circle cx={112} cy={56} r={3} fill="#5232D5" />
        <Circle cx={174} cy={56} r={3} fill="#5232D5" />

        {/* Back layer of 3D stacked ledger sheet */}
        <Path
          d="M 164 26 L 266 16 L 266 94 L 164 104 Z"
          fill="#E9E4F5"
          stroke="#D7D0EB"
          strokeWidth={1}
        />

        {/* Front 3D Sheet Card — extruded thickness + crisp white face */}
        <Path
          d="M 156 34 L 258 24 L 263 27 L 263 102 L 161 112 L 156 109 Z"
          fill="#D4CEE8"
        />
        <Path
          d="M 156 34 L 258 24 L 258 99 L 156 109 Z"
          fill="#FFFFFF"
          stroke="#DDD7EE"
          strokeWidth={1}
        />

        {/* Verified attendance rows on 3D sheet */}
        <Circle cx={171} cy={48} r={5} fill="#E6F6EF" />
        <Path d="M 168.5 48 L 170.3 49.8 L 173.8 46.2" stroke="#0B815A" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        <Rect x={182} y={45} width={54} height={4.5} rx={2.2} fill="#17132B" opacity={0.78} />

        <Circle cx={171} cy={65} r={5} fill="#E6F6EF" />
        <Path d="M 168.5 65 L 170.3 66.8 L 173.8 63.2" stroke="#0B815A" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        <Rect x={182} y={62} width={44} height={4.5} rx={2.2} fill="#625D75" opacity={0.55} />

        <Circle cx={171} cy={82} r={5} fill="#E6F6EF" />
        <Path d="M 168.5 82 L 170.3 83.8 L 173.8 80.2" stroke="#0B815A" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        <Rect x={182} y={79} width={48} height={4.5} rx={2.2} fill="#625D75" opacity={0.55} />

        {/* Subtle .xlsx tag on sheet */}
        <Rect x={221} y={77} width={28} height={13} rx={4} fill="#17132B" />
        <SvgText
          x={235}
          y={86}
          fontSize={7.5}
          fontWeight="bold"
          fill="#FFFFFF"
          textAnchor="middle"
        >
          .XLSX
        </SvgText>

        {/* Foreground 3D Student Phone */}
        <Path
          d="M 250 56 L 292 50 L 296 52 L 296 112 L 254 118 L 250 116 Z"
          fill="#17132B"
        />
        <Path
          d="M 250 56 L 292 50 L 292 110 L 250 116 Z"
          fill="#2B2550"
          stroke="#493F7D"
          strokeWidth={1}
        />
        <Path
          d="M 255 62 L 287 57.5 L 287 103 L 255 107.5 Z"
          fill="#FFFFFF"
        />
        <Circle cx={271} cy={79} r={7.5} fill="#E6F6EF" />
        <Path
          d="M 267.5 79 L 270 81.5 L 275 76"
          stroke="#0B815A"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Rect x={261} y={92} width={20} height={3.5} rx={1.75} fill="#17132B" opacity={0.75} />
      </Svg>
    </Animated.View>
  );
}

interface AboutBentoShowcaseProps {
  reduceMotion: boolean;
  onShare: () => void;
}

/** Spacious, high-trust first onboarding slide with 3D classroom visual and Faculty/Student details. */
export function AboutBentoShowcase({ reduceMotion, onShare }: AboutBentoShowcaseProps) {
  const [role, setRole] = useState<PreferredRole>('faculty');

  const sectionAnims = useRef([
    new Animated.Value(reduceMotion ? 1 : 0),
    new Animated.Value(reduceMotion ? 1 : 0),
    new Animated.Value(reduceMotion ? 1 : 0),
  ]).current;

  useEffect(() => {
    if (reduceMotion) {
      sectionAnims.forEach((v) => v.setValue(1));
      return;
    }

    const anim = Animated.stagger(
      70,
      sectionAnims.map((v) =>
        Animated.timing(v, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        })
      )
    );
    anim.start();
    return () => anim.stop();
  }, [reduceMotion, sectionAnims]);

  const fadeStyle = (anim: Animated.Value) =>
    reduceMotion
      ? undefined
      : {
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [10, 0],
              }),
            },
          ],
        };

  const items = role === 'faculty' ? SLIDE1_FACULTY_ITEMS : SLIDE1_STUDENT_ITEMS;

  return (
    <View>
      {/* 1. 3D Classroom Visual + Core Value Key */}
      <Animated.View style={[{ marginBottom: 16 }, fadeStyle(sectionAnims[0])]}>
        <View
          className="bg-light-card p-4"
          style={[
            PRELOGIN_SHADOW.soft,
            { borderRadius: 16, borderWidth: 1, borderColor: colors.border },
          ]}
        >
          <Classroom3DStage reduceMotion={reduceMotion} />

          <View
            className="flex-row pt-4 mt-4"
            style={{ borderTopWidth: 1, borderTopColor: colors.border }}
          >
            {SLIDE1_PILLARS.map((pillar, idx) => (
              <View
                key={pillar.label}
                className="flex-1 px-1"
                style={
                  idx > 0
                    ? { borderLeftWidth: 1, borderLeftColor: colors.border, paddingLeft: 10 }
                    : undefined
                }
              >
                <Text style={TYPE.cardTitle}>{pillar.label}</Text>
                <Text style={[TYPE.body, { marginTop: 2 }]}>{pillar.hint}</Text>
              </View>
            ))}
          </View>
        </View>
      </Animated.View>

      {/* 2. Unified Faculty | Students Capability Card */}
      <Animated.View style={[{ marginBottom: 16 }, fadeStyle(sectionAnims[1])]}>
        <View
          className="bg-light-card p-4"
          style={[
            PRELOGIN_SHADOW.soft,
            { borderRadius: 16, borderWidth: 1, borderColor: colors.border },
          ]}
        >
          <View
            className="flex-row p-1 mb-4"
            style={{
              borderRadius: 12,
              backgroundColor: '#F1EFF8',
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            {(
              [
                { key: 'faculty', label: 'Faculty' },
                { key: 'student', label: 'Students' },
              ] as const
            ).map((opt) => {
              const selected = role === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => setRole(opt.key)}
                  activeOpacity={0.85}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  className="flex-1 items-center justify-center py-2 px-2"
                  style={[
                    selected ? PRELOGIN_SHADOW.soft : undefined,
                    {
                      minHeight: 40,
                      borderRadius: 10,
                      backgroundColor: selected ? colors.card : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPE.cardTitle,
                      { color: selected ? colors.text : colors.muted },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {items.map((item, idx) => {
            const isLast = idx === items.length - 1;
            return (
              <View
                key={item.title}
                style={
                  !isLast
                    ? {
                        paddingBottom: 12,
                        marginBottom: 12,
                        borderBottomWidth: 1,
                        borderBottomColor: colors.border,
                      }
                    : undefined
                }
              >
                <Text style={TYPE.cardTitle}>{item.title}</Text>
                <Text style={[TYPE.body, { marginTop: 2 }]}>{item.desc}</Text>
              </View>
            );
          })}
        </View>
      </Animated.View>

      {/* 3. Calm Trust Line + Faculty Share Link */}
      <Animated.View style={fadeStyle(sectionAnims[2])}>
        <Text style={[TYPE.body, { textAlign: 'center', marginBottom: 16 }]}>
          {SLIDE1_TRUST_LINE}
        </Text>

        <TouchableOpacity
          onPress={onShare}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Not using this in class yet? Share with your faculty"
          className="bg-light-card px-4 py-3 flex-row items-center"
          style={[
            PRELOGIN_SHADOW.soft,
            { borderRadius: 16, borderWidth: 1, borderColor: colors.border, minHeight: 52 },
          ]}
        >
          <View className="flex-1 mr-3">
            <Text style={TYPE.body}>
              Not using this in class yet?{' '}
              <Text style={[TYPE.body, { fontFamily: fonts.semibold, color: colors.primary }]}>
                Share with your faculty
              </Text>
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}
