import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../Text';
import { colors, fonts } from '../../constants/theme';
import { CLASSROOM_FLOW, PRELOGIN_SHADOW } from '../../constants/welcomeContent';

interface WorkflowSteps3DCardProps {
  active: boolean;
  reduceMotion: boolean;
}

/** Dynamic Start-to-Finish workflow card with animated dark flag-track progression. */
export function WorkflowSteps3DCard({ active, reduceMotion }: WorkflowSteps3DCardProps) {
  const [activeStep, setActiveStep] = useState(0);
  const [barWidth, setBarWidth] = useState(260);

  const entranceAnims = useRef([
    new Animated.Value(reduceMotion ? 1 : 0),
    new Animated.Value(reduceMotion ? 1 : 0),
    new Animated.Value(reduceMotion ? 1 : 0),
  ]).current;

  const progressAnim = useRef(new Animated.Value(0)).current;
  const nodePulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) {
      entranceAnims.forEach((v) => v.setValue(1));
      return;
    }

    if (!active) return;

    entranceAnims.forEach((v) => v.setValue(0));
    const stagger = Animated.stagger(
      80,
      entranceAnims.map((v) =>
        Animated.timing(v, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        })
      )
    );
    stagger.start();
    return () => stagger.stop();
  }, [active, entranceAnims, reduceMotion]);

  useEffect(() => {
    if (!active || reduceMotion) return;
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % CLASSROOM_FLOW.length);
    }, 2400);
    return () => clearInterval(timer);
  }, [active, reduceMotion]);

  useEffect(() => {
    const targetProgress = activeStep / (CLASSROOM_FLOW.length - 1);
    if (reduceMotion) {
      progressAnim.setValue(targetProgress);
      nodePulse.setValue(1);
      return;
    }

    Animated.timing(progressAnim, {
      toValue: targetProgress,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    nodePulse.setValue(0.88);
    Animated.spring(nodePulse, {
      toValue: 1.12,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start(() => {
      Animated.timing(nodePulse, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }).start();
    });
  }, [activeStep, nodePulse, progressAnim, reduceMotion]);

  // Native-driver segment draws for connector 0->1 and 1->2
  const seg0Progress = progressAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.01, 1, 1],
    extrapolate: 'clamp',
  });
  const seg1Progress = progressAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.01, 0.01, 1],
    extrapolate: 'clamp',
  });

  const barScaleX = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.33, 1],
    extrapolate: 'clamp',
  });
  const barTranslateX = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [(-barWidth * 0.67) / 2, 0],
    extrapolate: 'clamp',
  });
  const seg0TranslateY = seg0Progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-14, 0],
    extrapolate: 'clamp',
  });
  const seg1TranslateY = seg1Progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-14, 0],
    extrapolate: 'clamp',
  });

  return (
    <View
      className="bg-light-card rounded-[20px] border border-light-border p-4 mb-4"
      style={PRELOGIN_SHADOW.card}
    >
      {/* Card Header */}
      <Text
        className="text-light-muted uppercase mb-2"
        style={{ fontSize: 11, lineHeight: 16, fontFamily: fonts.bold, letterSpacing: 1 }}
      >
        START TO FINISH
      </Text>

      {/* Slim Horizontal Animated Progress Track (left-anchored via translateX + scaleX) */}
      <View
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        style={{
          height: 2,
          borderRadius: 999,
          backgroundColor: colors.border,
          overflow: 'hidden',
          marginBottom: 14,
        }}
      >
        <Animated.View
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: colors.navy,
            transform: [{ translateX: barTranslateX }, { scaleX: barScaleX }],
          }}
        />
      </View>

      {/* Dynamic Start-to-Finish Flag Steps */}
      {CLASSROOM_FLOW.map((item, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === CLASSROOM_FLOW.length - 1;
        const isFocused = activeStep === idx;
        const reached = idx <= activeStep;
        const segScale = idx === 0 ? seg0Progress : seg1Progress;
        const segTranslateY = idx === 0 ? seg0TranslateY : seg1TranslateY;

        return (
          <Animated.View
            key={item.title}
            style={
              reduceMotion
                ? undefined
                : {
                    opacity: entranceAnims[idx],
                    transform: [
                      {
                        translateY: entranceAnims[idx].interpolate({
                          inputRange: [0, 1],
                          outputRange: [8, 0],
                        }),
                      },
                    ],
                  }
            }
          >
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setActiveStep(idx)}
              className="flex-row"
              accessibilityRole="button"
              accessibilityState={{ selected: isFocused }}
            >
              {/* Dark Flag Track Column */}
              <View className="w-6 items-center mr-3">
                {!isFirst && (
                  <View
                    className={`w-[1.5px] ${isLast ? 'h-2.5' : 'h-3'}`}
                    style={{
                      backgroundColor: reached ? colors.navy : colors.border,
                    }}
                  />
                )}

                <Animated.View
                  style={
                    isFocused && !reduceMotion
                      ? { transform: [{ scale: nodePulse }] }
                      : undefined
                  }
                >
                  {isFirst ? (
                    <Ionicons
                      name="flag-outline"
                      size={16}
                      color={colors.navy}
                      style={{ marginTop: 10, marginBottom: 2 }}
                    />
                  ) : isLast ? (
                    <Ionicons
                      name="flag"
                      size={16}
                      color={reached ? colors.navy : colors.muted}
                      style={{ marginTop: 2 }}
                    />
                  ) : (
                    <View
                      className="w-2.5 h-2.5 rounded-full my-0.5"
                      style={{
                        backgroundColor: reached ? colors.navy : colors.border,
                      }}
                    />
                  )}
                </Animated.View>

                {!isLast && (
                  <View
                    style={{
                      width: 1.5,
                      flex: 1,
                      minHeight: 14,
                      backgroundColor: colors.border,
                      overflow: 'hidden',
                    }}
                  >
                    <Animated.View
                      style={{
                        flex: 1,
                        backgroundColor: colors.navy,
                        transform: [{ translateY: segTranslateY }, { scaleY: segScale }],
                      }}
                    />
                  </View>
                )}
              </View>

              {/* Dynamic Step Surface */}
              <View
                className={`flex-1 rounded-2xl px-3 py-2.5 ${isLast ? '' : 'mb-2'}`}
                style={{
                  backgroundColor: isFocused ? colors.bg : 'transparent',
                  borderWidth: 1,
                  borderColor: isFocused ? colors.border : 'transparent',
                  opacity: isFocused ? 1 : 0.65,
                }}
              >
                <Text
                  style={{
                    fontSize: 14.5,
                    lineHeight: 20,
                    fontFamily: fonts.bold,
                    color: colors.text,
                  }}
                >
                  {item.title}
                </Text>
                <Text
                  style={{
                    fontSize: 12.5,
                    lineHeight: 18,
                    fontFamily: fonts.regular,
                    color: colors.muted,
                    marginTop: 2,
                  }}
                >
                  {item.desc}
                </Text>
              </View>
            </TouchableOpacity>
          </Animated.View>
        );
      })}
    </View>
  );
}
