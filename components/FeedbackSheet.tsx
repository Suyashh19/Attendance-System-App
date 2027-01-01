import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from './BottomSheet';
import { Text } from './Text';
import { colors } from '../constants/theme';
import { requestNativeOrStoreReview } from '../services/storeReview';

interface FeedbackSheetProps {
  visible: boolean;
  mode?: 'manual' | 'milestone';
  onClose: (optOut?: boolean) => void;
}

const STARS = [1, 2, 3, 4, 5] as const;

/** Direct 5-star Play Store rating prompt without written feedback clutter. */
export function FeedbackSheet({
  visible,
  mode = 'manual',
  onClose,
}: FeedbackSheetProps) {
  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [submittingReview, setSubmittingReview] = useState(false);
  const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (visible) {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
      setSelectedRating(0);
      setSubmittingReview(false);
    }
  }, [visible]);

  const handleSelectStar = async (rating: number) => {
    if (submittingReview) return;
    setSelectedRating(rating);
    setSubmittingReview(true);

    try {
      await new Promise<void>((resolve) => {
        delayTimerRef.current = setTimeout(resolve, 220);
      });
      if (!mountedRef.current) return;
      await requestNativeOrStoreReview();
    } finally {
      if (mountedRef.current) {
        setSubmittingReview(false);
        onClose(false);
      }
    }
  };

  const isMilestone = mode === 'milestone';

  return (
    <BottomSheet
      visible={visible}
      onClose={() => onClose(false)}
      title={isMilestone ? 'Enjoying Attendance System?' : 'Rate Attendance System'}
      subtitle="Tap a star to rate your experience on Google Play."
    >
      <View className="flex-row items-center justify-between px-2 py-2">
        {STARS.map((star) => {
          const isFilled = star <= selectedRating;
          return (
            <TouchableOpacity
              key={star}
              onPress={() => handleSelectStar(star)}
              disabled={submittingReview}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Rate ${star} ${star === 1 ? 'star' : 'stars'}`}
              accessibilityState={{ selected: isFilled, disabled: submittingReview }}
              className={`rounded-2xl items-center justify-center border ${
                isFilled
                  ? 'bg-amber-50 border-amber-300'
                  : 'bg-light border-light-border'
              }`}
              style={{ width: 52, height: 52 }}
            >
              <Ionicons
                name={isFilled ? 'star' : 'star-outline'}
                size={30}
                color={isFilled ? '#F59E0B' : colors.subtle}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      <View className="h-6 items-center justify-center mt-2">
        {submittingReview ? (
          <View className="flex-row items-center">
            <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 6 }} />
            <Text className="text-light-text text-xs font-semibold">Opening Google Play...</Text>
          </View>
        ) : (
          <Text className="text-light-muted text-xs font-medium">
            Tap 1 to 5 stars to submit your rating
          </Text>
        )}
      </View>

      {isMilestone && (
        <View className="flex-row items-center justify-center mt-4 pt-1">
          <TouchableOpacity
            onPress={() => onClose(false)}
            disabled={submittingReview}
            className="px-4 py-2"
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityRole="button"
          >
            <Text className="text-light-muted text-xs font-semibold">Not now</Text>
          </TouchableOpacity>
          <View className="w-[1px] h-3.5 bg-light-border mx-2" />
          <TouchableOpacity
            onPress={() => onClose(true)}
            disabled={submittingReview}
            className="px-4 py-2"
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityRole="button"
          >
            <Text className="text-light-muted text-xs font-semibold">Don't ask again</Text>
          </TouchableOpacity>
        </View>
      )}
    </BottomSheet>
  );
}
