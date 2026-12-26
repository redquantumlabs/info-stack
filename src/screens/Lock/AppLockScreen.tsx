import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Delete, Fingerprint } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { verifyPin } from '../../services/encryption/encryptionService';
import {
  checkBiometricAvailability,
  promptBiometricAuth,
} from '../../services/biometric/biometricService';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'];

export function AppLockScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useInfoStackStore(state => state.settings);
  const setLocked = useInfoStackStore(state => state.setLocked);

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [biometricReady, setBiometricReady] = useState(false);

  const tryBiometric = useCallback(async () => {
    const res = await promptBiometricAuth();
    if (res.success) {
      setLocked(false);
    }
  }, [setLocked]);

  useEffect(() => {
    if (settings.biometricEnabled) {
      checkBiometricAvailability()
        .then(avail => {
          setBiometricReady(avail.available);
          if (avail.available) {
            tryBiometric().catch(() => {});
          }
        })
        .catch(() => {});
    }
  }, [settings.biometricEnabled, tryBiometric]);

  const handleDigit = async (digit: string) => {
    if (pin.length >= 6) {
      return;
    }
    const next = pin + digit;
    setPin(next);
    setError(null);

    if (next.length >= 4 && settings.pinHash) {
      const ok = await verifyPin(next, settings.pinHash);
      if (ok) {
        setPin('');
        setLocked(false);
      } else if (next.length === 6) {
        setError('Incorrect PIN. Try again.');
        setPin('');
      }
    }
  };

  const handleSubmit = async () => {
    if (!settings.pinHash || pin.length < 4) {
      return;
    }
    const ok = await verifyPin(pin, settings.pinHash);
    if (ok) {
      setPin('');
      setLocked(false);
    } else {
      setError('Incorrect PIN. Try again.');
      setPin('');
    }
  };

  return (
    <View
      style={[
        styles.overlay,
        {
          backgroundColor: theme.colors.background,
          paddingTop: insets.top + 30,
          paddingBottom: Math.max(insets.bottom + 24, 32),
        },
      ]}
    >
      <View style={styles.top}>
        <Image
          source={require('../../assets/logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={[styles.title, { color: theme.colors.text }]}>
          InfoStack Locked
        </Text>
        <Text style={[styles.sub, { color: theme.colors.textMuted }]}>
          Enter your PIN to access your information
        </Text>

        <View style={styles.dots}>
          {[0, 1, 2, 3, 4, 5].map(idx => (
            <View
              key={idx}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    idx < pin.length ? theme.colors.primary : 'transparent',
                  borderColor:
                    idx < pin.length
                      ? theme.colors.primary
                      : theme.colors.borderStrong,
                },
              ]}
            />
          ))}
        </View>

        {error ? (
          <Text style={[styles.error, { color: theme.colors.danger }]}>
            {error}
          </Text>
        ) : (
          <View style={styles.errorPlaceholder} />
        )}
      </View>

      <View style={styles.pad}>
        {KEYS.map(key => {
          if (key === 'bio') {
            return (
              <Pressable
                key={key}
                disabled={!biometricReady}
                onPress={tryBiometric}
                style={[styles.key, { opacity: biometricReady ? 1 : 0.2 }]}
              >
                <Fingerprint size={28} color={theme.colors.primary} />
              </Pressable>
            );
          }
          if (key === 'del') {
            return (
              <Pressable
                key={key}
                onPress={() => {
                  setPin(p => p.slice(0, -1));
                  setError(null);
                }}
                onLongPress={() => {
                  setPin('');
                  setError(null);
                }}
                style={styles.key}
              >
                <Delete size={24} color={theme.colors.textSecondary} />
              </Pressable>
            );
          }
          return (
            <Pressable
              key={key}
              onPress={() => handleDigit(key)}
              android_ripple={{ color: theme.colors.primarySoft, radius: 36 }}
              style={[
                styles.key,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <Text style={[styles.keyText, { color: theme.colors.text }]}>
                {key}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {pin.length >= 4 ? (
        <Pressable onPress={handleSubmit} style={styles.unlockLink}>
          <Text style={[styles.unlockText, { color: theme.colors.primary }]}>
            Unlock
          </Text>
        </Pressable>
      ) : (
        <View style={styles.unlockLink} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1000,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  top: {
    alignItems: 'center',
  },
  logo: {
    width: 68,
    height: 68,
    marginBottom: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6,
  },
  sub: {
    fontSize: 13.5,
    marginBottom: 26,
  },
  dots: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 14,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  error: {
    fontSize: 13,
    fontWeight: '600',
    height: 20,
  },
  errorPlaceholder: {
    height: 20,
  },
  pad: {
    width: '100%',
    maxWidth: 290,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
  key: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontSize: 26,
    fontWeight: '700',
  },
  unlockLink: {
    height: 36,
    justifyContent: 'center',
  },
  unlockText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
