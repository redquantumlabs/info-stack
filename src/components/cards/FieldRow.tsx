import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MoreVertical,
  Pencil,
  Phone,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Field } from '../../types';
import { getFieldTypeMeta, maskSecret } from '../../utils/format';
import { DynamicIcon } from '../common/DynamicIcon';

interface FieldRowProps {
  field: Field;
  highlighted?: boolean;
  onCopy: () => void;
  onEdit: () => void;
  onMenuPress: () => void;
  onOpenExternal?: () => void;
}

export function FieldRow({
  field,
  highlighted = false,
  onCopy,
  onEdit,
  onMenuPress,
  onOpenExternal,
}: FieldRowProps) {
  const { theme } = useTheme();
  const [revealed, setRevealed] = useState(false);
  const meta = getFieldTypeMeta(field.fieldType);
  const isSecret = field.isSensitive || field.fieldType === 'password';

  const displayValue = isSecret && !revealed
    ? maskSecret(field.value)
    : field.value || '—';

  const externalIcon =
    field.fieldType === 'url'
      ? ExternalLink
      : field.fieldType === 'email'
        ? Mail
        : field.fieldType === 'phone'
          ? Phone
          : null;

  const ExternalActionIcon = externalIcon;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: highlighted
            ? theme.colors.primary
            : theme.colors.border,
          borderWidth: highlighted ? 1.8 : 1,
          borderRadius: theme.radius.lg,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.labelWrap}>
          <View
            style={[
              styles.typeChip,
              {
                backgroundColor: isSecret
                  ? theme.colors.warningSoft
                  : theme.colors.primarySoft,
              },
            ]}
          >
            <DynamicIcon
              name={meta.icon}
              size={13}
              color={isSecret ? theme.colors.warning : theme.colors.primary}
            />
          </View>
          <Text
            style={[styles.label, { color: theme.colors.textMuted }]}
            numberOfLines={1}
          >
            {field.label}
          </Text>
          {isSecret ? (
            <View
              style={[
                styles.secTag,
                { backgroundColor: theme.colors.warningSoft },
              ]}
            >
              <Lock size={10} color={theme.colors.warning} />
              <Text style={[styles.secText, { color: theme.colors.warning }]}>
                Encrypted
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          {isSecret ? (
            <Pressable
              onPress={() => setRevealed(v => !v)}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            >
              {revealed ? (
                <EyeOff size={17} color={theme.colors.textSecondary} />
              ) : (
                <Eye size={17} color={theme.colors.textSecondary} />
              )}
            </Pressable>
          ) : null}

          {ExternalActionIcon && onOpenExternal && field.value ? (
            <Pressable
              onPress={onOpenExternal}
              hitSlop={8}
              style={styles.iconBtn}
            >
              <ExternalActionIcon size={17} color={theme.colors.primary} />
            </Pressable>
          ) : null}

          <Pressable onPress={onCopy} hitSlop={8} style={styles.iconBtn}>
            <Copy size={17} color={theme.colors.textSecondary} />
          </Pressable>
          <Pressable onPress={onEdit} hitSlop={8} style={styles.iconBtn}>
            <Pencil size={16} color={theme.colors.textSecondary} />
          </Pressable>
          <Pressable onPress={onMenuPress} hitSlop={8} style={styles.iconBtn}>
            <MoreVertical size={17} color={theme.colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <Pressable
        onPress={
          ExternalActionIcon && onOpenExternal && field.value && !isSecret
            ? onOpenExternal
            : onCopy
        }
        onLongPress={onCopy}
      >
        <Text
          selectable={!isSecret || revealed}
          style={[
            styles.value,
            {
              color:
                ExternalActionIcon && field.value && !isSecret
                  ? theme.colors.primary
                  : theme.colors.text,
              letterSpacing: isSecret && !revealed ? 2 : 0,
            },
          ]}
        >
          {displayValue}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  labelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  typeChip: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  secTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
    gap: 3,
  },
  secText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconBtn: {
    padding: 5,
    borderRadius: 8,
  },
  value: {
    fontSize: 15.5,
    lineHeight: 22,
    fontWeight: '500',
    paddingLeft: 32,
  },
});
