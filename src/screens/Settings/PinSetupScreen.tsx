import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Lock } from 'lucide-react-native';
import { RootStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { hashPin, verifyPin } from '../../services/encryption/encryptionService';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppHeader } from '../../components/common/AppHeader';
import { AppTextInput } from '../../components/inputs/AppTextInput';
import { AppButton } from '../../components/common/AppButton';

type Nav = NativeStackNavigationProp<RootStackParamList, 'PinSetup'>;
type Route = RouteProp<RootStackParamList, 'PinSetup'>;

export function PinSetupScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { mode } = route.params;

  const settings = useInfoStackStore(state => state.settings);
  const updateSetting = useInfoStackStore(state => state.updateSetting);
  const showToast = useInfoStackStore(state => state.showToast);

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const needsCurrent = mode === 'change' || mode === 'disable';
  const needsNew = mode === 'enable' || mode === 'change';

  const title =
    mode === 'enable'
      ? 'Enable PIN Lock'
      : mode === 'change'
        ? 'Change PIN'
        : 'Disable PIN Lock';

  const handleSubmit = async () => {
    if (saving) {
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (needsCurrent) {
        if (!settings.pinHash) {
          setError('No existing PIN found.');
          return;
        }
        const ok = await verifyPin(currentPin.trim(), settings.pinHash);
        if (!ok) {
          setError('Current PIN is incorrect.');
          return;
        }
      }

      if (mode === 'disable') {
        await updateSetting('appLockEnabled', false);
        await updateSetting('biometricEnabled', false);
        await updateSetting('pinHash', null);
        showToast('App Lock disabled', 'info');
        navigation.goBack();
        return;
      }

      if (needsNew) {
        const cleaned = newPin.trim();
        if (!/^\d{4,6}$/.test(cleaned)) {
          setError('PIN must be 4 to 6 digits.');
          return;
        }
        if (cleaned !== confirmPin.trim()) {
          setError('PIN confirmation does not match.');
          return;
        }
        const hashed = await hashPin(cleaned);
        await updateSetting('pinHash', hashed);
        await updateSetting('appLockEnabled', true);
        showToast(
          mode === 'enable' ? 'App Lock enabled' : 'PIN updated',
          'success',
        );
        navigation.goBack();
      }
    } catch {
      setError('Could not update PIN. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer withBottomInset>
      <AppHeader title={title} onBack={() => navigation.goBack()} />
      <View style={styles.content}>
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: theme.colors.primarySoft },
          ]}
        >
          <Lock size={30} color={theme.colors.primary} />
        </View>
        <Text style={[styles.hint, { color: theme.colors.textSecondary }]}>
          {mode === 'disable'
            ? 'Enter your current PIN to turn off App Lock.'
            : 'Your PIN is hashed locally using PBKDF2-SHA256 with a random salt and never stored in plaintext.'}
        </Text>

        {needsCurrent ? (
          <AppTextInput
            label="Current PIN"
            value={currentPin}
            onChangeText={setCurrentPin}
            placeholder="Enter current PIN"
            keyboardType="numeric"
            secureTextEntry
            maxLength={6}
          />
        ) : null}

        {needsNew ? (
          <>
            <AppTextInput
              label="New PIN (4–6 digits)"
              value={newPin}
              onChangeText={setNewPin}
              placeholder="Enter 4 to 6 digits"
              keyboardType="numeric"
              secureTextEntry
              maxLength={6}
            />
            <AppTextInput
              label="Confirm PIN"
              value={confirmPin}
              onChangeText={setConfirmPin}
              placeholder="Re-enter PIN"
              keyboardType="numeric"
              secureTextEntry
              maxLength={6}
            />
          </>
        ) : null}

        {error ? (
          <Text style={[styles.error, { color: theme.colors.danger }]}>
            {error}
          </Text>
        ) : null}

        <AppButton
          label={
            mode === 'disable'
              ? 'Disable App Lock'
              : mode === 'change'
                ? 'Update PIN'
                : 'Enable App Lock'
          }
          variant={mode === 'disable' ? 'danger' : 'primary'}
          loading={saving}
          onPress={handleSubmit}
          fullWidth
          style={styles.btn}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 22,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 14,
  },
  hint: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 24,
  },
  error: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  btn: {
    marginTop: 6,
  },
});
