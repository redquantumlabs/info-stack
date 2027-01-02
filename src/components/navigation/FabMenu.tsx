import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FilePlus2, FolderPlus, Plus, X } from 'lucide-react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';

interface FabMenuProps {
  onCreateCategory: () => void;
  onCreateItem: () => void;
  canCreateItem: boolean;
  primaryLabel?: string;
  secondaryLabel?: string;
  accentColor?: string;
}

export function FabMenu({
  onCreateCategory,
  onCreateItem,
  canCreateItem,
  primaryLabel = 'New Category',
  secondaryLabel = 'New Child Item',
  accentColor,
}: FabMenuProps) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const fabColor = accentColor ?? theme.colors.primary;

  return (
    <>
      {open ? (
        <Pressable
          style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setOpen(false)}
        />
      ) : null}

      <View style={styles.container} pointerEvents="box-none">
        {open ? (
          <Animated.View
            entering={FadeIn.duration(140)}
            exiting={FadeOut.duration(120)}
            style={styles.menu}
          >
            {canCreateItem ? (
              <Pressable
                onPress={() => {
                  setOpen(false);
                  onCreateItem();
                }}
                style={[
                  styles.option,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Text style={[styles.optionText, { color: theme.colors.text }]}>
                  {secondaryLabel}
                </Text>
                <View
                  style={[
                    styles.miniFab,
                    { backgroundColor: theme.colors.secondary },
                  ]}
                >
                  <FilePlus2 size={18} color="#FFFFFF" />
                </View>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => {
                setOpen(false);
                onCreateCategory();
              }}
              style={[
                styles.option,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text style={[styles.optionText, { color: theme.colors.text }]}>
                {primaryLabel}
              </Text>
              <View
                style={[
                  styles.miniFab,
                  { backgroundColor: theme.colors.primary },
                ]}
              >
                <FolderPlus size={18} color="#FFFFFF" />
              </View>
            </Pressable>
          </Animated.View>
        ) : null}

        <Pressable
          onPress={() => setOpen(v => !v)}
          android_ripple={{ color: 'rgba(255,255,255,0.25)', borderless: false }}
          style={({ pressed }) => [
            styles.fab,
            {
              backgroundColor: open ? theme.colors.text : fabColor,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
          ]}
        >
          {open ? (
            <X size={26} color={theme.colors.surface} />
          ) : (
            <Plus size={28} color="#FFFFFF" />
          )}
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
  },
  container: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    alignItems: 'flex-end',
    zIndex: 20,
  },
  menu: {
    gap: 10,
    marginBottom: 14,
    alignItems: 'flex-end',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
  },
  optionText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  miniFab: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#5267E8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
});
