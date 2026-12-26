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
import { ICON_OPTIONS } from '../../constants/icons';
import { DynamicIcon } from '../common/DynamicIcon';

interface IconPickerModalProps {
  visible: boolean;
  selectedIcon: string;
  accentColor: string;
  onSelect: (iconKey: string) => void;
  onClose: () => void;
}

export function IconPickerModal({
  visible,
  selectedIcon,
  accentColor,
  onSelect,
  onClose,
}: IconPickerModalProps) {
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
            styles.sheet,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderRadius: theme.radius.xl,
            },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.colors.text }]}>
              Choose Icon
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <X size={20} color={theme.colors.textMuted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.grid}>
            {ICON_OPTIONS.map(option => {
              const active = option.key === selectedIcon;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => {
                    onSelect(option.key);
                    onClose();
                  }}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: active
                        ? `${accentColor}22`
                        : theme.colors.surfaceAlt,
                      borderColor: active ? accentColor : 'transparent',
                    },
                  ]}
                >
                  <DynamicIcon
                    name={option.key}
                    size={22}
                    color={active ? accentColor : theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.cellLabel,
                      {
                        color: active ? accentColor : theme.colors.textMuted,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    maxHeight: '76%',
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 6,
  },
  cell: {
    width: '22%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 5,
  },
  cellLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
});
