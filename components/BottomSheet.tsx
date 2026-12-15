import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Modal,
  Keyboard,
  KeyboardAvoidingView,
  TouchableOpacity,
  ScrollView,
  Platform,
  StyleProp,
  ViewStyle,
  Dimensions,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, shadow } from '../constants/theme';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerExtra?: React.ReactNode;
  scrollable?: boolean;
  children: React.ReactNode;
  /** Extra layout for the sheet itself, e.g. a fixed height for sheets holding a list */
  style?: StyleProp<ViewStyle>;
}

/** A panel that slides up from the bottom edge, with a grabber, a title, a close button, and optional pinned header. */
export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  headerExtra,
  scrollable = false,
  children,
  style,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const outerRef = useRef<View>(null);
  const keyboardTopYRef = useRef<number | null>(null);
  const [androidKeyboardPadding, setAndroidKeyboardPadding] = useState(0);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [containerHeight, setContainerHeight] = useState(0);

  const syncAndroidKeyboardPadding = useCallback(() => {
    if (Platform.OS !== 'android') return;
    const keyboardTopY = keyboardTopYRef.current;
    if (keyboardTopY === null) {
      setAndroidKeyboardPadding((prev) => (prev === 0 ? prev : 0));
      return;
    }
    outerRef.current?.measureInWindow((_x, y, _w, h) => {
      if (!h) return;
      const overlap = Math.max(0, Math.round(y + h - keyboardTopY));
      setAndroidKeyboardPadding((prev) => (prev === overlap ? prev : overlap));
    });
  }, []);

  useEffect(() => {
    if (!visible || Platform.OS !== 'android') {
      keyboardTopYRef.current = null;
      setKeyboardOpen(false);
      setAndroidKeyboardPadding(0);
      return;
    }

    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      const endY = event.endCoordinates?.screenY;
      const kbHeight = event.endCoordinates?.height || 0;
      const resolvedTopY =
        typeof endY === 'number' && endY > 0
          ? endY
          : Math.max(0, Dimensions.get('screen').height - kbHeight);
      keyboardTopYRef.current = resolvedTopY;
      setKeyboardOpen(true);
      syncAndroidKeyboardPadding();
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTopYRef.current = null;
      setKeyboardOpen(false);
      setAndroidKeyboardPadding(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible, syncAndroidKeyboardPadding]);

  const visibleHeight = containerHeight || windowHeight;
  const sheetMaxHeight =
    Platform.OS === 'android' && keyboardOpen
      ? Math.max(220, visibleHeight - androidKeyboardPadding - insets.top - 12)
      : '94%';

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
        style={{ backgroundColor: colors.overlay }}
      >
        <View
          ref={outerRef}
          onLayout={(e) => {
            setContainerHeight(e.nativeEvent.layout.height);
            syncAndroidKeyboardPadding();
          }}
          className="flex-1 justify-end"
          style={{ paddingBottom: androidKeyboardPadding }}
        >
          <View
            className="bg-light-card rounded-t-[32px] px-6 pt-3"
            style={[
              shadow.raised,
              {
                maxHeight: sheetMaxHeight,
                paddingBottom:
                  Platform.OS === 'android' && keyboardOpen ? 16 : insets.bottom + 16,
              },
              style,
            ]}
          >
            {/* Top Grabber */}
            <View className="w-10 h-1.5 rounded-full bg-light-border self-center mb-3" />

            {/* Header Row */}
            <View className="flex-row items-start mb-2.5">
              <View className="flex-1 mr-3">
                <Text className="text-2xl font-extrabold text-light-text">{title}</Text>
                {subtitle ? <Text className="text-light-muted text-sm leading-5 mt-0.5">{subtitle}</Text> : null}
              </View>
              <TouchableOpacity
                onPress={onClose}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Close"
                className="w-9 h-9 rounded-full bg-light items-center justify-center"
              >
                <Ionicons name="close" size={20} color={colors.muted} />
              </TouchableOpacity>
            </View>

            {/* Optional Pinned Header (e.g. Uno Assistant guidance card that NEVER scrolls or hides) */}
            {headerExtra ? <View className="mb-3">{headerExtra}</View> : null}

            {/* Body Content */}
            {scrollable ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                bounces={false}
                contentContainerStyle={{ paddingBottom: 16 }}
              >
                {children}
              </ScrollView>
            ) : (
              children
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
