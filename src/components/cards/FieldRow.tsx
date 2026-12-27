import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Mail,
  MoreVertical,
  Pencil,
  Phone,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Field, FieldEntry, FieldType } from '../../types';
import { getFieldEntries } from '../../utils/fieldEntries';
import { getFieldTypeMeta, maskSecret } from '../../utils/format';
import { DynamicIcon } from '../common/DynamicIcon';

interface FieldRowProps {
  field: Field;
  highlighted?: boolean;
  onCopyValue: (value: string, label: string, isSecret: boolean) => void;
  onEdit: () => void;
  onMenuPress: () => void;
  onOpenExternalValue?: (fieldType: FieldType, value: string) => void;
}

function getExternalIcon(type: FieldType) {
  if (type === 'url') {
    return ExternalLink;
  }
  if (type === 'email') {
    return Mail;
  }
  if (type === 'phone') {
    return Phone;
  }
  return null;
}

interface ValueLineProps {
  value: string;
  label: string;
  fieldType: FieldType;
  isSecret: boolean;
  indented: boolean;
  onCopyValue: (value: string, label: string, isSecret: boolean) => void;
  onOpenExternalValue?: (fieldType: FieldType, value: string) => void;
}

function ValueLine({
  value,
  label,
  fieldType,
  isSecret,
  indented,
  onCopyValue,
  onOpenExternalValue,
}: ValueLineProps) {
  const { theme } = useTheme();
  const [revealed, setRevealed] = useState(false);

  const ExternalActionIcon = getExternalIcon(fieldType);
  const canOpenExternal = Boolean(
    ExternalActionIcon && onOpenExternalValue && value && !isSecret,
  );
  const displayValue = isSecret && !revealed ? maskSecret(value) : value || '—';

  return (
    <View style={[styles.valueRow, indented ? styles.valueIndented : undefined]}>
      <Pressable
        style={styles.valueTextWrap}
        onPress={
          canOpenExternal && onOpenExternalValue
            ? () => onOpenExternalValue(fieldType, value)
            : () => onCopyValue(value, label, isSecret)
        }
        onLongPress={() => onCopyValue(value, label, isSecret)}
      >
        <Text
          selectable={!isSecret || revealed}
          style={[
            styles.value,
            {
              color: canOpenExternal ? theme.colors.primary : theme.colors.text,
              letterSpacing: isSecret && !revealed ? 2 : 0,
            },
          ]}
        >
          {displayValue}
        </Text>
      </Pressable>

      <View style={styles.valueActions}>
        {isSecret ? (
          <Pressable
            onPress={() => setRevealed(v => !v)}
            hitSlop={8}
            style={styles.iconBtn}
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
          >
            {revealed ? (
              <EyeOff size={16} color={theme.colors.textSecondary} />
            ) : (
              <Eye size={16} color={theme.colors.textSecondary} />
            )}
          </Pressable>
        ) : null}

        {canOpenExternal && ExternalActionIcon && onOpenExternalValue ? (
          <Pressable
            onPress={() => onOpenExternalValue(fieldType, value)}
            hitSlop={8}
            style={styles.iconBtn}
          >
            <ExternalActionIcon size={16} color={theme.colors.primary} />
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => onCopyValue(value, label, isSecret)}
          hitSlop={8}
          style={styles.iconBtn}
        >
          <Copy size={16} color={theme.colors.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

interface EntryBlockProps {
  entry: FieldEntry;
  showDivider: boolean;
  onCopyValue: (value: string, label: string, isSecret: boolean) => void;
  onOpenExternalValue?: (fieldType: FieldType, value: string) => void;
}

function EntryBlock({
  entry,
  showDivider,
  onCopyValue,
  onOpenExternalValue,
}: EntryBlockProps) {
  const { theme } = useTheme();
  const meta = getFieldTypeMeta(entry.fieldType);
  const isSecret = entry.isSensitive || entry.fieldType === 'password';

  return (
    <View
      style={[
        showDivider
          ? [
              styles.entryDivider,
              { borderTopColor: theme.colors.border },
            ]
          : undefined,
      ]}
    >
      <View style={styles.entryHeader}>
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
          {entry.label}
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

      <View style={styles.valuesList}>
        {entry.values.map(val => (
          <ValueLine
            key={val.id}
            value={val.value}
            label={entry.label}
            fieldType={entry.fieldType}
            isSecret={isSecret}
            indented
            onCopyValue={onCopyValue}
            onOpenExternalValue={onOpenExternalValue}
          />
        ))}
      </View>
    </View>
  );
}

export function FieldRow({
  field,
  highlighted = false,
  onCopyValue,
  onEdit,
  onMenuPress,
  onOpenExternalValue,
}: FieldRowProps) {
  const { theme } = useTheme();
  const entries = getFieldEntries(field);
  const isGroupCard = entries.length > 1 || Boolean(field.cardTitle);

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
      {isGroupCard ? (
        <>
          <View
            style={[
              styles.cardTopHeader,
              { borderBottomColor: theme.colors.border },
            ]}
          >
            <View style={styles.cardTitleWrap}>
              <View
                style={[
                  styles.groupBadge,
                  { backgroundColor: theme.colors.secondarySoft },
                ]}
              >
                <Layers size={14} color={theme.colors.secondary} />
              </View>
              <Text
                style={[styles.cardTitle, { color: theme.colors.text }]}
                numberOfLines={1}
              >
                {field.cardTitle || `${entries.length} Fields`}
              </Text>
              {field.cardTitle ? (
                <Text
                  style={[styles.countTag, { color: theme.colors.textMuted }]}
                >
                  {entries.length} {entries.length === 1 ? 'field' : 'fields'}
                </Text>
              ) : null}
            </View>
            <View style={styles.headerActions}>
              <Pressable onPress={onEdit} hitSlop={8} style={styles.iconBtn}>
                <Pencil size={16} color={theme.colors.textSecondary} />
              </Pressable>
              <Pressable onPress={onMenuPress} hitSlop={8} style={styles.iconBtn}>
                <MoreVertical size={17} color={theme.colors.textMuted} />
              </Pressable>
            </View>
          </View>

          {entries.map((entry, idx) => (
            <EntryBlock
              key={entry.id}
              entry={entry}
              showDivider={idx > 0}
              onCopyValue={onCopyValue}
              onOpenExternalValue={onOpenExternalValue}
            />
          ))}
        </>
      ) : (
        <>
          <View style={styles.singleTopRow}>
            <View style={styles.singleLabelWrap}>
              <EntryHeaderOnly entry={entries[0]} />
            </View>
            <View style={styles.headerActions}>
              <Pressable onPress={onEdit} hitSlop={8} style={styles.iconBtn}>
                <Pencil size={16} color={theme.colors.textSecondary} />
              </Pressable>
              <Pressable onPress={onMenuPress} hitSlop={8} style={styles.iconBtn}>
                <MoreVertical size={17} color={theme.colors.textMuted} />
              </Pressable>
            </View>
          </View>
          <View style={styles.valuesList}>
            {entries[0].values.map(val => (
              <ValueLine
                key={val.id}
                value={val.value}
                label={entries[0].label}
                fieldType={entries[0].fieldType}
                isSecret={
                  entries[0].isSensitive || entries[0].fieldType === 'password'
                }
                indented
                onCopyValue={onCopyValue}
                onOpenExternalValue={onOpenExternalValue}
              />
            ))}
          </View>
        </>
      )}
    </View>
  );
}

function EntryHeaderOnly({ entry }: { entry: FieldEntry }) {
  const { theme } = useTheme();
  const meta = getFieldTypeMeta(entry.fieldType);
  const isSecret = entry.isSensitive || entry.fieldType === 'password';

  return (
    <View style={styles.entryHeader}>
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
        {entry.label}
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
  cardTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    marginBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cardTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
    gap: 8,
  },
  groupBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
  },
  countTag: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  singleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  singleLabelWrap: {
    flex: 1,
    marginRight: 8,
  },
  entryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  entryDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 10,
    paddingTop: 10,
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  valuesList: {
    gap: 4,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 30,
  },
  valueIndented: {
    paddingLeft: 32,
  },
  valueTextWrap: {
    flex: 1,
    marginRight: 6,
  },
  valueActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  iconBtn: {
    padding: 5,
    borderRadius: 8,
  },
  value: {
    fontSize: 15.5,
    lineHeight: 22,
    fontWeight: '500',
  },
});
