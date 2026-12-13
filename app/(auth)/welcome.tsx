import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  View,
  TouchableOpacity,
  Image,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Hero } from '../../components/Hero';
import { Button } from '../../components/Button';
import { AboutBentoShowcase } from '../../components/welcome/AboutBentoShowcase';
import { WorkflowSteps3DCard } from '../../components/welcome/WorkflowSteps3DCard';
import { ClassroomSimulationCard } from '../../components/welcome/ClassroomSimulationCard';
import { Text } from '../../components/Text';
import { colors, fonts, shadow } from '../../constants/theme';
import {
  WELCOME_SLIDES,
  TRUST_FACTS,
  PRELOGIN_SHADOW,
  type WelcomeSlideMeta,
} from '../../constants/welcomeContent';
import { usePreLoginStore } from '../../store/preLoginStore';
import { shareAppWithFaculty } from '../../utils/shareApp';

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [activeIndex, setActiveIndex] = useState(0);
  const [bottomBarHeight, setBottomBarHeight] = useState(104);
  const [reduceMotion, setReduceMotion] = useState(false);

  const markIntroSeen = usePreLoginStore((s) => s.markIntroSeen);

  const activeSlide = WELCOME_SLIDES[activeIndex];
  const isLastSlide = activeIndex === WELCOME_SLIDES.length - 1;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  const goToLogin = async () => {
    await markIntroSeen();
    router.replace('/(auth)/login');
  };

  const goToRegister = async () => {
    await markIntroSeen();
    router.replace('/(auth)/register');
  };

  const handlePreviousPress = () => {
    if (activeIndex > 0) {
      setActiveIndex(activeIndex - 1);
    }
  };

  const handlePrimaryPress = () => {
    if (!isLastSlide) {
      setActiveIndex(activeIndex + 1);
    } else {
      void goToRegister();
    }
  };

  const renderSlideHero = (slide: WelcomeSlideMeta) => (
    <Hero className="px-4 pb-5 pt-2">
      <View className="flex-row items-center justify-between mb-3">
        <View
          accessibilityLabel="Attendance System"
          style={[
            shadow.glow,
            { width: 40, height: 40, borderRadius: 12, overflow: 'hidden' },
          ]}
        >
          <Image
            source={require('../../assets/icon.png')}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />
        </View>

        <TouchableOpacity
          onPress={goToLogin}
          activeOpacity={0.8}
          className="rounded-full items-center justify-center"
          style={{
            height: 34,
            paddingHorizontal: 16,
            backgroundColor: 'rgba(255, 255, 255, 0.94)',
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Sign in to your account"
        >
          <Text
            style={{
              fontSize: 13,
              lineHeight: 16,
              fontFamily: fonts.semibold,
              color: colors.primary,
            }}
          >
            Sign In
          </Text>
        </TouchableOpacity>
      </View>

      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={{
          fontSize: 22,
          lineHeight: 28,
          fontFamily: fonts.bold,
          color: colors.white,
        }}
      >
        {slide.title}
      </Text>
      <Text
        style={{
          fontSize: 13,
          lineHeight: 19,
          minHeight: 38,
          fontFamily: fonts.regular,
          color: 'rgba(255, 255, 255, 0.85)',
          marginTop: 4,
        }}
      >
        {slide.subtitle}
      </Text>
    </Hero>
  );

  const renderAboutSlide = () => (
    <AboutBentoShowcase reduceMotion={reduceMotion} onShare={shareAppWithFaculty} />
  );

  const renderWorkflowSlide = () => (
    <View>
      <WorkflowSteps3DCard
        active={activeIndex === 1}
        reduceMotion={reduceMotion}
      />

      <Text className="text-light-text text-[13px] font-bold mb-2 ml-1">
        Live check-in preview (10–15 seconds)
      </Text>
      <ClassroomSimulationCard active={activeIndex === 1} />
      <Text className="text-light-muted text-[12px] font-semibold text-center mt-3 mb-2">
        Proxy attempts are flagged automatically.
      </Text>
    </View>
  );

  const renderTrustSlide = () => (
    <View
      className="bg-light-card rounded-[22px] border border-light-border p-4"
      style={PRELOGIN_SHADOW.card}
    >
      <Text className="text-light-muted text-[11px] font-bold tracking-wider uppercase mb-3.5">
        BUILT-IN SAFEGUARDS
      </Text>

      {TRUST_FACTS.map((fact, idx) => (
        <View
          key={fact.title}
          className={`flex-row items-start ${
            idx < TRUST_FACTS.length - 1 ? 'mb-3 pb-3 border-b border-light-border' : ''
          }`}
        >
          <Ionicons
            name={fact.icon}
            size={18}
            color={colors.primary}
            style={{ marginTop: 2, marginRight: 12 }}
          />
          <View className="flex-1">
            <Text className="text-light-text text-[13.5px] font-bold leading-[18px]">
              {fact.title}
            </Text>
            <Text className="text-light-muted text-[12px] font-medium leading-[17.5px] mt-0.5">
              {fact.desc}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );

  const slideBottomPadding = bottomBarHeight + insets.bottom + 24;

  return (
    <View className="flex-1 bg-light">
      {/* Keep white status bar icons legible even when each slide's Hero scrolls away */}
      <View style={{ height: insets.top, backgroundColor: colors.navy }} />

      <ScrollView
        key={activeSlide.key}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: slideBottomPadding }}
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
      >
        {renderSlideHero(activeSlide)}

        <View
          style={{
            paddingHorizontal: activeSlide.key === 'about' ? 16 : 20,
            paddingTop: activeSlide.key === 'about' ? 16 : 14,
          }}
        >
          {activeSlide.key === 'about' && renderAboutSlide()}
          {activeSlide.key === 'workflow' && renderWorkflowSlide()}
          {activeSlide.key === 'trust' && renderTrustSlide()}
        </View>
      </ScrollView>

      {/* Pinned bottom controls */}
      <View
        className="bg-light-card border-t border-light-border"
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && h !== bottomBarHeight) setBottomBarHeight(h);
        }}
        style={[
          PRELOGIN_SHADOW.bar,
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        <View className="px-4 pt-3">
          <View className="flex-row items-center justify-center mb-3">
            {WELCOME_SLIDES.map((s, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <View
                  key={s.key}
                  style={{
                    height: 7,
                    width: isCurrent ? 26 : 8,
                    borderRadius: 999,
                    marginHorizontal: 4,
                    backgroundColor: isCurrent ? colors.primary : colors.border,
                  }}
                />
              );
            })}
          </View>

          <View className="flex-row items-center">
            <View className="flex-1 mr-3" style={{ opacity: activeIndex === 0 ? 0.65 : 1 }}>
              <Button
                title="Previous"
                variant="outline"
                icon="arrow-back"
                onPress={handlePreviousPress}
                disabled={activeIndex === 0}
                className="w-full"
              />
            </View>
            <Button
              title={isLastSlide ? 'Create Account' : 'Next'}
              icon="arrow-forward"
              onPress={handlePrimaryPress}
              className="flex-[1.5]"
            />
          </View>
        </View>
      </View>
    </View>
  );
}
