import React, { useCallback, useEffect, useRef } from 'react';
import { View, TextInput, Pressable, ActivityIndicator, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, shadow } from '../constants/theme';

interface AttendanceCodeInputProps {
  value: string;
  length: number;
  onChange: (code: string) => void;
  onComplete: (code: string) => void;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  focusKey?: number;
}

const INITIAL_FOCUS_DELAY_MS = 180;
const REFOCUS_TICK_MS = 40;

export function AttendanceCodeInput({
  value,
  length,
  onChange,
  onComplete,
  disabled = false,
  loading = false,
  error,
  focusKey,
}: AttendanceCodeInputProps) {
  const inputRef = useRef<TextInput>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearFocusTimer = useCallback(() => {
    if (focusTimerRef.current) {
      clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
  }, []);

  // Force Android IME to open even if React Native thinks the input already holds focus
  const openKeyboard = useCallback(() => {
    if (disabled) return;
    clearFocusTimer();
    const input = inputRef.current;
    if (!input) return;

    if (input.isFocused?.() && !Keyboard.isVisible?.()) {
      input.blur();
      focusTimerRef.current = setTimeout(() => {
        inputRef.current?.focus();
      }, REFOCUS_TICK_MS);
      return;
    }

    input.focus();
  }, [disabled, clearFocusTimer]);

  // Delay initial focus slightly so Android screen transitions settle before showSoftInput runs
  useEffect(() => {
    if (disabled) return;
    clearFocusTimer();
    focusTimerRef.current = setTimeout(() => {
      openKeyboard();
    }, INITIAL_FOCUS_DELAY_MS);
    return clearFocusTimer;
  }, [disabled, focusKey, openKeyboard, clearFocusTimer]);

  // Re-open keypad automatically if a wrong-code error returns while the keyboard was hidden
  useEffect(() => {
    if (error && !disabled && !loading && !Keyboard.isVisible?.()) {
      openKeyboard();
    }
  }, [error, disabled, loading, openKeyboard]);

  const handleChange = (text: string) => {
    // Keep the field focused while a submission is in flight, but ignore typing
    if (loading) return;
    const digits = text.replace(/\D/g, '').slice(0, length);
    onChange(digits);
    if (digits.length === length) onComplete(digits);
  };

  return (
    <View className="w-full mt-5">
      {/* One box per digit; Pressable captures every tap and delegates to a 1x1 hidden input */}
      <Pressable
        onPress={openKeyboard}
        className={`flex-row justify-center ${disabled ? 'opacity-50' : 'opacity-100'}`}
      >
        {Array.from({ length }, (_, i) => {
          const isCurrent = !disabled && i === Math.min(value.length, length - 1);
          const filled = !!value[i];
          const borderColor = error ? colors.danger : isCurrent || filled ? colors.primary : colors.border;

          return (
            <View
              key={i}
              className={`${length > 4 ? 'w-11 h-14 mx-1 rounded-xl' : 'w-[60px] h-[72px] mx-1.5 rounded-2xl'} items-center justify-center`}
              style={[
                {
                  borderColor,
                  borderWidth: isCurrent || error ? 2 : 1.5,
                  backgroundColor: error ? colors.dangerBg : filled ? colors.primaryBg : isCurrent ? colors.card : colors.bg,
                },
                isCurrent && !error ? shadow.glow : undefined,
              ]}
            >
              <Text className={`font-extrabold text-light-text ${length > 4 ? 'text-2xl' : 'text-[32px]'}`}>
                {value[i] ?? ''}
              </Text>
            </View>
          );
        })}

        <View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, top: 0, width: 1, height: 1, opacity: 0.01 }}
        >
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={handleChange}
            editable={!disabled}
            showSoftInputOnFocus
            keyboardType="number-pad"
            maxLength={length}
            caretHidden
            accessibilityLabel={`${length}-digit attendance code`}
            style={{ width: 1, height: 1 }}
          />
        </View>
      </Pressable>

      <View className="h-6 mt-4 flex-row items-center justify-center">
        {loading ? (
          <>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text className="text-light-text text-sm font-semibold ml-2">Checking code...</Text>
          </>
        ) : error ? (
          <>
            <Ionicons name="alert-circle" size={16} color={colors.danger} style={{ marginRight: 6 }} />
            <Text className="text-danger text-sm font-semibold text-center">{error}</Text>
          </>
        ) : null}
      </View>
    </View>
  );
}
