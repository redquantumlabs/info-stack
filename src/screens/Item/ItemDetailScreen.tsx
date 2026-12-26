import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  MoreVertical,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react-native';
import { Field, Item, RootStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { getItemById } from '../../database/repositories/itemRepository';
import { getFieldsByItemId } from '../../database/repositories/fieldRepository';
import { copyValueToClipboard } from '../../services/clipboard/clipboardService';
import {
  openDialerSafely,
  openEmailSafely,
  openUrlSafely,
} from '../../utils/actions';
import { formatDate } from '../../utils/format';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppHeader } from '../../components/common/AppHeader';
import { DynamicIcon } from '../../components/common/DynamicIcon';
import { FieldRow } from '../../components/cards/FieldRow';
import { EmptyState } from '../../components/common/EmptyState';
import {
  ActionSheetModal,
  SheetAction,
} from '../../components/dialogs/ActionSheetModal';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';

type Nav = NativeStackNavigationProp<RootStackParamList, 'ItemDetail'>;
type Route = RouteProp<RootStackParamList, 'ItemDetail'>;

export function ItemDetailScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { itemId, highlightFieldId } = route.params;

  const settings = useInfoStackStore(state => state.settings);
  const dataRevision = useInfoStackStore(state => state.dataRevision);
  const showToast = useInfoStackStore(state => state.showToast);
  const toggleItemFavorite = useInfoStackStore(state => state.toggleItemFavorite);
  const duplicateItem = useInfoStackStore(state => state.duplicateItem);
  const deleteItem = useInfoStackStore(state => state.deleteItem);
  const duplicateField = useInfoStackStore(state => state.duplicateField);
  const deleteField = useInfoStackStore(state => state.deleteField);
  const reorderFields = useInfoStackStore(state => state.reorderFields);

  const [item, setItem] = useState<Item | null>(null);
  const [fields, setFields] = useState<Field[]>([]);
  const [itemMenuOpen, setItemMenuOpen] = useState(false);
  const [deleteItemOpen, setDeleteItemOpen] = useState(false);
  const [menuField, setMenuField] = useState<Field | null>(null);
  const [deleteTargetField, setDeleteTargetField] = useState<Field | null>(null);

  const loadData = useCallback(async () => {
    const [loadedItem, loadedFields] = await Promise.all([
      getItemById(itemId),
      getFieldsByItemId(itemId),
    ]);
    setItem(loadedItem);
    setFields(loadedFields);
  }, [itemId]);

  useFocusEffect(
    useCallback(() => {
      loadData().catch(() => {});
    }, [loadData]),
  );

  useEffect(() => {
    loadData().catch(() => {});
  }, [dataRevision, loadData]);

  const handleCopyField = async (field: Field) => {
    if (!field.value) {
      showToast('Nothing to copy', 'info');
      return;
    }
    const isSecret = field.isSensitive || field.fieldType === 'password';
    const ok = await copyValueToClipboard(
      field.value,
      isSecret,
      settings.clipboardClearSeconds,
    );
    if (ok) {
      showToast(
        isSecret && settings.clipboardClearSeconds > 0
          ? `Copied (auto-clears in ${settings.clipboardClearSeconds}s)`
          : `${field.label} copied`,
        'success',
      );
    } else {
      showToast('Could not copy value', 'error');
    }
  };

  const handleExternalAction = async (field: Field) => {
    let ok = false;
    if (field.fieldType === 'url') {
      ok = await openUrlSafely(field.value);
    } else if (field.fieldType === 'email') {
      ok = await openEmailSafely(field.value);
    } else if (field.fieldType === 'phone') {
      ok = await openDialerSafely(field.value);
    }
    if (!ok) {
      showToast('No supported app found for this action', 'error');
    }
  };

  const moveField = async (field: Field, dir: -1 | 1) => {
    const idx = fields.findIndex(f => f.id === field.id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= fields.length) {
      return;
    }
    const ids = fields.map(f => f.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(nextIdx, 0, moved);
    await reorderFields(itemId, ids);
  };

  const fieldActions = useMemo<SheetAction[]>(() => {
    if (!menuField) {
      return [];
    }
    const idx = fields.findIndex(f => f.id === menuField.id);
    const list: SheetAction[] = [
      {
        label: 'Copy Value',
        icon: <Copy size={18} color={theme.colors.text} />,
        onPress: () => handleCopyField(menuField),
      },
      {
        label: 'Edit Field',
        icon: <Pencil size={18} color={theme.colors.text} />,
        onPress: () =>
          navigation.navigate('FieldForm', { itemId, fieldId: menuField.id }),
      },
      {
        label: 'Duplicate Field',
        icon: <Copy size={18} color={theme.colors.text} />,
        onPress: () => duplicateField(menuField.id),
      },
    ];
    if (idx > 0) {
      list.push({
        label: 'Move Up',
        icon: <ArrowUp size={18} color={theme.colors.text} />,
        onPress: () => moveField(menuField, -1),
      });
    }
    if (idx >= 0 && idx < fields.length - 1) {
      list.push({
        label: 'Move Down',
        icon: <ArrowDown size={18} color={theme.colors.text} />,
        onPress: () => moveField(menuField, 1),
      });
    }
    list.push({
      label: 'Delete Field',
      destructive: true,
      icon: <Trash2 size={18} color={theme.colors.danger} />,
      onPress: () => setDeleteTargetField(menuField),
    });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuField, fields, theme, itemId]);

  if (!item) {
    return (
      <ScreenContainer withBottomInset>
        <AppHeader title="Item" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="file-text"
          title="Item not found"
          subtitle="This item may have been deleted."
          actionLabel="Go Back"
          onAction={() => navigation.goBack()}
        />
      </ScreenContainer>
    );
  }

  const accent = item.categoryColor ?? theme.colors.primary;

  return (
    <ScreenContainer withBottomInset>
      <AppHeader
        title={item.name}
        subtitle={item.categoryName}
        onBack={() => navigation.goBack()}
        right={
          <>
            <Pressable
              onPress={() => toggleItemFavorite(item)}
              hitSlop={8}
              style={styles.headerIcon}
            >
              <Star
                size={20}
                color={item.isFavorite ? '#F59E0B' : theme.colors.textMuted}
                fill={item.isFavorite ? '#F59E0B' : 'transparent'}
              />
            </Pressable>
            <Pressable
              onPress={() =>
                navigation.navigate('ItemForm', {
                  categoryId: item.categoryId,
                  itemId: item.id,
                })
              }
              hitSlop={8}
              style={styles.headerIcon}
            >
              <Pencil size={18} color={theme.colors.text} />
            </Pressable>
            <Pressable
              onPress={() => setItemMenuOpen(true)}
              hitSlop={8}
              style={styles.headerIcon}
            >
              <MoreVertical size={20} color={theme.colors.text} />
            </Pressable>
          </>
        }
      />

      <FlatList
        data={fields}
        keyExtractor={field => field.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View
            style={[
              styles.summary,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View
              style={[styles.iconBox, { backgroundColor: `${accent}1F` }]}
            >
              <DynamicIcon name={item.icon} size={26} color={accent} />
            </View>
            <View style={styles.summaryBody}>
              <Text style={[styles.summaryTitle, { color: theme.colors.text }]}>
                {item.name}
              </Text>
              {item.description ? (
                <Text
                  style={[
                    styles.summaryDesc,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {item.description}
                </Text>
              ) : null}
              <Text
                style={[styles.summaryMeta, { color: theme.colors.textMuted }]}
              >
                {fields.length} {fields.length === 1 ? 'field' : 'fields'} •
                Updated {formatDate(item.updatedAt)}
              </Text>
            </View>
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        renderItem={({ item: field }) => (
          <FieldRow
            field={field}
            highlighted={field.id === highlightFieldId}
            onCopy={() => handleCopyField(field)}
            onEdit={() =>
              navigation.navigate('FieldForm', { itemId, fieldId: field.id })
            }
            onMenuPress={() => setMenuField(field)}
            onOpenExternal={
              field.fieldType === 'url' ||
              field.fieldType === 'email' ||
              field.fieldType === 'phone'
                ? () => handleExternalAction(field)
                : undefined
            }
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="plus"
            title="No Custom Fields Yet"
            subtitle="Add any field label and value — email, username, password, account number, link, or notes."
            actionLabel="Add First Field"
            onAction={() => navigation.navigate('FieldForm', { itemId })}
          />
        }
      />

      <Pressable
        onPress={() => navigation.navigate('FieldForm', { itemId })}
        style={[styles.fab, { backgroundColor: accent }]}
      >
        <Plus size={26} color="#FFFFFF" />
      </Pressable>

      <ActionSheetModal
        visible={itemMenuOpen}
        title={item.name}
        actions={[
          {
            label: 'Edit Item',
            icon: <Pencil size={18} color={theme.colors.text} />,
            onPress: () =>
              navigation.navigate('ItemForm', {
                categoryId: item.categoryId,
                itemId: item.id,
              }),
          },
          {
            label: 'Duplicate Item',
            icon: <Copy size={18} color={theme.colors.text} />,
            onPress: async () => {
              const copy = await duplicateItem(item.id);
              if (copy) {
                navigation.replace('ItemDetail', { itemId: copy.id });
              }
            },
          },
          {
            label: 'Delete Item',
            destructive: true,
            icon: <Trash2 size={18} color={theme.colors.danger} />,
            onPress: () => setDeleteItemOpen(true),
          },
        ]}
        onClose={() => setItemMenuOpen(false)}
      />

      <ActionSheetModal
        visible={Boolean(menuField)}
        title={menuField?.label}
        actions={fieldActions}
        onClose={() => setMenuField(null)}
      />

      <ConfirmDialog
        visible={deleteItemOpen}
        title="Delete Item?"
        message={`Deleting "${item.name}" will permanently delete all ${fields.length} custom fields inside it.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteItemOpen(false)}
        onConfirm={async () => {
          setDeleteItemOpen(false);
          await deleteItem(item.id);
          navigation.goBack();
        }}
      />

      <ConfirmDialog
        visible={Boolean(deleteTargetField)}
        title="Delete Field?"
        message={`Remove "${deleteTargetField?.label ?? ''}" from ${item.name}?`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTargetField(null)}
        onConfirm={async () => {
          if (deleteTargetField) {
            await deleteField(deleteTargetField.id);
          }
          setDeleteTargetField(null);
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerIcon: {
    padding: 6,
    borderRadius: 10,
  },
  list: {
    padding: 16,
    paddingBottom: 104,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
    gap: 14,
  },
  iconBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryBody: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 17.5,
    fontWeight: '800',
  },
  summaryDesc: {
    fontSize: 13,
    marginTop: 2,
  },
  summaryMeta: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 5,
  },
  sep: {
    height: 10,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
});
