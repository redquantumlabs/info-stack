import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { AppButton } from '../common/AppButton';

interface InfoModalProps {
  visible: boolean;
  title: string;
  body: string;
  onClose: () => void;
}

export function InfoModal({ visible, title, body, onClose }: InfoModalProps) {
  const { theme } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={[styles.overlay, { backgroundColor: theme.colors.overlay }]}
        onPress={onClose}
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
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.colors.text }]}>
              {title}
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <X size={20} color={theme.colors.textMuted} />
            </Pressable>
          </View>
          <ScrollView style={styles.scroll}>
            <Text style={[styles.body, { color: theme.colors.textSecondary }]}>
              {body}
            </Text>
          </ScrollView>
          <AppButton label="Close" onPress={onClose} fullWidth />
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
    maxHeight: '78%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  scroll: {
    marginBottom: 16,
  },
  body: {
    fontSize: 14,
    lineHeight: 22,
  },
});
