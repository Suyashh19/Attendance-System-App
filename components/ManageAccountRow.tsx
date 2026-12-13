import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { showAlert } from '../store/dialogStore';
import { useAuthStore } from '../store/authStore';
import { deleteAccount } from '../services/auth';
import { getErrorMessage } from '../services/api';
import { colors } from '../constants/theme';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { Input } from './Input';
import { SettingsRow } from './SettingsRow';
import { Text } from './Text';

type Step = 'overview' | 'confirm';

/**
 * "Manage Account" row inside Settings. Keeps account deletion tucked inside a
 * dedicated two-step sheet so it is not prominent on the main Profile screen.
 */
export function ManageAccountRow({ divider = false }: { divider?: boolean }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState<Step>('overview');
  const [password, setPassword] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const open = () => {
    setStep('overview');
    setPassword('');
    setVisible(true);
  };

  const close = () => {
    if (isDeleting) return;
    setVisible(false);
    setPassword('');
    setStep('overview');
  };

  const handleDeleteAccount = async () => {
    if (!password) {
      showAlert('Error', 'Enter your password to delete your account.');
      return;
    }

    try {
      setIsDeleting(true);
      await deleteAccount(password);
      setVisible(false);
      await logout();
      router.replace('/(auth)/login');
      showAlert('Account Deleted', 'Your data has been removed from our servers.');
    } catch (err: any) {
      showAlert('Could not delete account', getErrorMessage(err, 'Please try again.'));
    } finally {
      setIsDeleting(false);
      setPassword('');
    }
  };

  return (
    <>
      <SettingsRow
        icon="person"
        title="Manage Account"
        subtitle="Account ownership and data removal"
        onPress={open}
        divider={divider}
      />

      <BottomSheet
        visible={visible}
        onClose={close}
        title={step === 'overview' ? 'Manage Account' : 'Delete Account'}
        subtitle={
          step === 'overview'
            ? 'Review your account details or permanently delete your data.'
            : 'This permanently deletes your profile and attendance records. It cannot be undone.'
        }
      >
        {step === 'overview' ? (
          <>
            <View className="bg-light rounded-2xl border border-light-border px-4 py-3 mb-5">
              <Text className="text-light-muted text-[11px] font-bold tracking-widest mb-1">SIGNED IN AS</Text>
              <Text className="text-light-text font-bold text-[15px]" numberOfLines={1}>
                {user?.name || 'User'}
              </Text>
              <Text className="text-light-muted text-xs font-medium mt-0.5" numberOfLines={1}>
                {user?.email}
              </Text>
            </View>

            <View className="rounded-2xl border overflow-hidden mb-2" style={{ borderColor: `${colors.danger}26` }}>
              <SettingsRow
                icon="trash-outline"
                title="Delete Account"
                subtitle="Permanently remove your profile and records"
                tone="danger"
                onPress={() => {
                  setPassword('');
                  setStep('confirm');
                }}
              />
            </View>
          </>
        ) : (
          <>
            <Input
              label="Enter your password to confirm"
              secureTextEntry
              icon="lock-closed-outline"
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
            />
            <View className="flex-row mt-2">
              <Button
                title="Back"
                variant="outline"
                onPress={() => {
                  setPassword('');
                  setStep('overview');
                }}
                disabled={isDeleting}
                className="flex-1 mr-3"
              />
              <Button
                title="Delete"
                variant="danger"
                onPress={handleDeleteAccount}
                loading={isDeleting}
                disabled={!password}
                className="flex-1"
              />
            </View>
          </>
        )}
      </BottomSheet>
    </>
  );
}
