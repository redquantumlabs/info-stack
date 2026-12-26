import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { SortOption } from '../../types';
import { SORT_OPTIONS } from '../../utils/format';

interface SortModalProps {
  visible: boolean;
  value: SortOption;
  title?: string;
  onSelect: (option: SortOption) => void;
  onClose: () => void;
}

export function SortModal({
  visible,
  value,
  title = 'Sort Order',
  onSelect,
  onClose,
}: SortModalProps) {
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
          {SORT_OPTIONS.map(option => {
            const active = option.value === value;
            return (
              <Pressable
                key={option.value}
                onPress={() => {
                  onSelect(option.value);
                  onClose();
                }}
                style={[
                  styles.row,
                  {
                    backgroundColor: active
                      ? theme.colors.primarySoft
                      : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.label,
                    {
                      color: active ? theme.colors.primary : theme.colors.text,
                      fontWeight: active ? '700' : '500',
                    },
                  ]}
                >
                  {option.label}
                </Text>
                {active ? <Check size={18} color={theme.colors.primary} /> : null}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 6,
  },
  title: {
    fontSize: 17.5,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginVertical: 2,
  },
  label: {
    fontSize: 14.5,
  },
});
