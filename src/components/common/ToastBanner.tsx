import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';

export function ToastBanner() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useInfoStackStore(state => state.toast);
  const clearToast = useInfoStackStore(state => state.clearToast);

  if (!toast) {
    return null;
  }

  const accent =
    toast.tone === 'success'
      ? theme.colors.success
      : toast.tone === 'error'
        ? theme.colors.danger
        : theme.colors.primary;

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'error'
        ? AlertCircle
        : Info;

  return (
    <Animated.View
      entering={FadeInDown.duration(180)}
      exiting={FadeOutDown.duration(160)}
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: Math.max(insets.bottom + 76, 86) }]}
    >
      <Pressable
        onPress={clearToast}
        style={[
          styles.toast,
          {
            backgroundColor: theme.isDark ? '#252A36' : '#1E2433',
            borderColor: accent,
          },
        ]}
      >
        <View style={styles.icon}>
          <Icon size={18} color={accent} />
        </View>
        <Text style={styles.text} numberOfLines={2}>
          {toast.text}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 999,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    borderLeftWidth: 4,
    maxWidth: '100%',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
  icon: {
    marginRight: 10,
  },
  text: {
    color: '#F8FAFC',
    fontSize: 13.5,
    fontWeight: '600',
    flexShrink: 1,
  },
});
