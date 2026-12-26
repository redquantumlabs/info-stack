import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { AppTextInput } from '../inputs/AppTextInput';
import { AppButton } from '../common/AppButton';

interface BackupPasswordModalProps {
  visible: boolean;
  mode: 'encrypt' | 'decrypt';
  loading?: boolean;
  error?: string | null;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}

export function BackupPasswordModal({
  visible,
  mode,
  loading = false,
  error,
  onSubmit,
  onCancel,
}: BackupPasswordModalProps) {
  const { theme } = useTheme();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const resetAndCancel = () => {
    setPassword('');
    setConfirm('');
    setLocalError(null);
    setShow(false);
    onCancel();
  };

  const handleSubmit = () => {
    if (password.length < 4) {
      setLocalError('Password must be at least 4 characters.');
      return;
    }
    if (mode === 'encrypt' && password !== confirm) {
      setLocalError('Passwords do not match.');
      return;
    }
    setLocalError(null);
    const val = password;
    setPassword('');
    setConfirm('');
    setShow(false);
    onSubmit(val);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={resetAndCancel}
    >
      <Pressable
        style={[styles.overlay, { backgroundColor: theme.colors.overlay }]}
        onPress={loading ? undefined : resetAndCancel}
      >
        <Pressable
          style={[
            styles.dialog,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderRadius: theme.radius.xl,
            },
          ]}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>
            {mode === 'encrypt'
              ? 'Encrypt Backup'
              : 'Enter Backup Password'}
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            {mode === 'encrypt'
              ? 'Passwords will be encrypted with AES-256-GCM. Remember this password — it cannot be recovered.'
              : 'This backup is encrypted. Enter the password used when exporting.'}
          </Text>

          <AppTextInput
            label="Backup Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!show}
            placeholder="Enter password"
            autoCapitalize="none"
            rightElement={
              <Pressable onPress={() => setShow(s => !s)} hitSlop={8}>
                {show ? (
                  <EyeOff size={18} color={theme.colors.textMuted} />
                ) : (
                  <Eye size={18} color={theme.colors.textMuted} />
                )}
              </Pressable>
            }
          />

          {mode === 'encrypt' ? (
            <AppTextInput
              label="Confirm Password"
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry={!show}
              placeholder="Re-enter password"
              autoCapitalize="none"
            />
          ) : null}

          {localError || error ? (
            <Text style={[styles.error, { color: theme.colors.danger }]}>
              {localError || error}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <AppButton
              label="Cancel"
              variant="ghost"
              disabled={loading}
              onPress={resetAndCancel}
              style={styles.btn}
            />
            <AppButton
              label={mode === 'encrypt' ? 'Export Encrypted' : 'Unlock'}
              loading={loading}
              onPress={handleSubmit}
              style={styles.btn}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 22,
  },
  dialog: {
    padding: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  error: {
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flex: 1,
  },
});
