import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
  FolderInput,
  MoreVertical,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react-native';
import { Field, FieldType, Item, RootStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import {
  getChildItems,
  getItemBreadcrumb,
  getItemById,
} from '../../database/repositories/itemRepository';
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
import { ItemCard } from '../../components/cards/ItemCard';
import { FieldRow } from '../../components/cards/FieldRow';
import { EmptyState } from '../../components/common/EmptyState';
import { FabMenu } from '../../components/navigation/FabMenu';
import {
  ActionSheetModal,
  SheetAction,
} from '../../components/dialogs/ActionSheetModal';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';
import { MoveDestinationModal } from '../../components/dialogs/MoveDestinationModal';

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
  const moveItemTo = useInfoStackStore(state => state.moveItem);
  const deleteItem = useInfoStackStore(state => state.deleteItem);
  const reorderItems = useInfoStackStore(state => state.reorderItems);
  const duplicateField = useInfoStackStore(state => state.duplicateField);
  const moveFieldTo = useInfoStackStore(state => state.moveField);
  const deleteField = useInfoStackStore(state => state.deleteField);
  const reorderFields = useInfoStackStore(state => state.reorderFields);

  const [item, setItem] = useState<Item | null>(null);
  const [breadcrumb, setBreadcrumb] = useState('');
  const [childItems, setChildItems] = useState<Item[]>([]);
  const [fields, setFields] = useState<Field[]>([]);
  const [itemMenuOpen, setItemMenuOpen] = useState(false);
  const [deleteItemOpen, setDeleteItemOpen] = useState(false);
  const [menuChildItem, setMenuChildItem] = useState<Item | null>(null);
  const [deleteTargetChild, setDeleteTargetChild] = useState<Item | null>(null);
  const [menuField, setMenuField] = useState<Field | null>(null);
  const [deleteTargetField, setDeleteTargetField] = useState<Field | null>(null);
  const [moveTargetItem, setMoveTargetItem] = useState<Item | null>(null);
  const [moveTargetField, setMoveTargetField] = useState<Field | null>(null);

  const loadData = useCallback(async () => {
    const [loadedItem, loadedChildren, loadedFields, crumb] = await Promise.all([
      getItemById(itemId),
      getChildItems(itemId, settings.itemSort),
      getFieldsByItemId(itemId),
      getItemBreadcrumb(itemId),
    ]);
    setItem(loadedItem);
    setChildItems(loadedChildren);
    setFields(loadedFields);
    setBreadcrumb(crumb);
  }, [itemId, settings.itemSort]);

  useFocusEffect(
    useCallback(() => {
      loadData().catch(() => {});
    }, [loadData]),
  );

  useEffect(() => {
    loadData().catch(() => {});
  }, [dataRevision, loadData]);

  const handleCopyText = async (
    value: string,
    label: string,
    isSecret: boolean,
  ) => {
    if (!value) {
      showToast('Nothing to copy', 'info');
      return;
    }
    const ok = await copyValueToClipboard(
      value,
      isSecret,
      settings.clipboardClearSeconds,
    );
    if (ok) {
      showToast(
        isSecret && settings.clipboardClearSeconds > 0
          ? `Copied (auto-clears in ${settings.clipboardClearSeconds}s)`
          : `${label} copied`,
        'success',
      );
    } else {
      showToast('Could not copy value', 'error');
    }
  };

  const handleExternalText = async (fieldType: FieldType, value: string) => {
    let ok = false;
    if (fieldType === 'url') {
      ok = await openUrlSafely(value);
    } else if (fieldType === 'email') {
      ok = await openEmailSafely(value);
    } else if (fieldType === 'phone') {
      ok = await openDialerSafely(value);
    }
    if (!ok) {
      showToast('No supported app found for this action', 'error');
    }
  };

  const moveChildItem = async (child: Item, dir: -1 | 1) => {
    const idx = childItems.findIndex(i => i.id === child.id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= childItems.length) {
      return;
    }
    const ids = childItems.map(i => i.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(nextIdx, 0, moved);
    await reorderItems(ids);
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
    await reorderFields({ itemId }, ids);
  };

  const childActions = useMemo<SheetAction[]>(() => {
    if (!menuChildItem || !item) {
      return [];
    }
    const idx = childItems.findIndex(i => i.id === menuChildItem.id);
    const actions: SheetAction[] = [
      {
        label: 'Edit Item',
        icon: <Pencil size={18} color={theme.colors.text} />,
        onPress: () =>
          navigation.navigate('ItemForm', {
            categoryId: item.categoryId,
            parentItemId: item.id,
            itemId: menuChildItem.id,
          }),
      },
      {
        label: 'Duplicate Item',
        icon: <Copy size={18} color={theme.colors.text} />,
        onPress: () => duplicateItem(menuChildItem.id),
      },
      {
        label: 'Move to...',
        icon: <FolderInput size={18} color={theme.colors.text} />,
        onPress: () => setMoveTargetItem(menuChildItem),
      },
      {
        label: menuChildItem.isFavorite
          ? 'Remove from Favorites'
          : 'Add to Favorites',
        icon: (
          <Star
            size={18}
            color="#F59E0B"
            fill={menuChildItem.isFavorite ? '#F59E0B' : 'transparent'}
          />
        ),
        onPress: () => toggleItemFavorite(menuChildItem),
      },
    ];
    if (idx > 0) {
      actions.push({
        label: 'Move Up',
        icon: <ArrowUp size={18} color={theme.colors.text} />,
        onPress: () => moveChildItem(menuChildItem, -1),
      });
    }
    if (idx >= 0 && idx < childItems.length - 1) {
      actions.push({
        label: 'Move Down',
        icon: <ArrowDown size={18} color={theme.colors.text} />,
        onPress: () => moveChildItem(menuChildItem, 1),
      });
    }
    actions.push({
      label: 'Delete Item',
      destructive: true,
      icon: <Trash2 size={18} color={theme.colors.danger} />,
      onPress: () => setDeleteTargetChild(menuChildItem),
    });
    return actions;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuChildItem, childItems, item, theme]);

  const fieldActions = useMemo<SheetAction[]>(() => {
    if (!menuField) {
      return [];
    }
    const idx = fields.findIndex(f => f.id === menuField.id);
    const list: SheetAction[] = [
      {
        label: 'Copy Primary Value',
        icon: <Copy size={18} color={theme.colors.text} />,
        onPress: () =>
          handleCopyText(
            menuField.value,
            menuField.label,
            menuField.isSensitive || menuField.fieldType === 'password',
          ),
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
      {
        label: 'Move to...',
        icon: <FolderInput size={18} color={theme.colors.text} />,
        onPress: () => setMoveTargetField(menuField),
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
  const isEmpty = childItems.length === 0 && fields.length === 0;
  const summaryParts: string[] = [];
  if (childItems.length > 0) {
    summaryParts.push(
      `${childItems.length} ${childItems.length === 1 ? 'child' : 'children'}`,
    );
  }
  summaryParts.push(`${fields.length} ${fields.length === 1 ? 'field' : 'fields'}`);

  return (
    <ScreenContainer withBottomInset>
      <AppHeader
        title={item.name}
        subtitle={breadcrumb || item.categoryName}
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
                  parentItemId: item.parentItemId ?? null,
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

      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.summary,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={[styles.iconBox, { backgroundColor: `${accent}1F` }]}>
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
              {summaryParts.join(' • ')} • Updated {formatDate(item.updatedAt)}
            </Text>
          </View>
        </View>

        {isEmpty ? (
          <EmptyState
            icon="plus"
            title="Nothing Added Yet"
            subtitle="Add labels & values directly inside this item, or create a nested child item."
            actionLabel="Add Labels & Values"
            onAction={() => navigation.navigate('FieldForm', { itemId })}
            secondaryLabel="Add Nested Child"
            onSecondaryAction={() =>
              navigation.navigate('ItemForm', {
                categoryId: item.categoryId,
                parentItemId: item.id,
              })
            }
          />
        ) : null}

        {childItems.length > 0 ? (
          <View style={styles.section}>
            <Text
              style={[styles.sectionTitle, { color: theme.colors.textMuted }]}
            >
              Nested Children ({childItems.length})
            </Text>
            <View style={styles.stack}>
              {childItems.map(child => (
                <ItemCard
                  key={child.id}
                  item={child}
                  accentColor={accent}
                  onPress={() =>
                    navigation.push('ItemDetail', { itemId: child.id })
                  }
                  onToggleFavorite={() => toggleItemFavorite(child)}
                  onMenuPress={() => setMenuChildItem(child)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {fields.length > 0 ? (
          <View style={styles.section}>
            <Text
              style={[styles.sectionTitle, { color: theme.colors.textMuted }]}
            >
              Labels & Values ({fields.length})
            </Text>
            <View style={styles.stack}>
              {fields.map(field => (
                <FieldRow
                  key={field.id}
                  field={field}
                  highlighted={field.id === highlightFieldId}
                  onCopyValue={(val, lbl, sec) => handleCopyText(val, lbl, sec)}
                  onEdit={() =>
                    navigation.navigate('FieldForm', {
                      itemId,
                      fieldId: field.id,
                    })
                  }
                  onMenuPress={() => setMenuField(field)}
                  onOpenExternalValue={(type, val) =>
                    handleExternalText(type, val)
                  }
                />
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <FabMenu
        canCreateItem
        primaryLabel="Add Labels & Values"
        secondaryLabel="Add Nested Child"
        accentColor={accent}
        onCreateCategory={() => navigation.navigate('FieldForm', { itemId })}
        onCreateItem={() =>
          navigation.navigate('ItemForm', {
            categoryId: item.categoryId,
            parentItemId: item.id,
          })
        }
      />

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
                parentItemId: item.parentItemId ?? null,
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
            label: 'Move to...',
            icon: <FolderInput size={18} color={theme.colors.text} />,
            onPress: () => setMoveTargetItem(item),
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
        visible={Boolean(menuChildItem)}
        title={menuChildItem?.name}
        actions={childActions}
        onClose={() => setMenuChildItem(null)}
      />

      <ActionSheetModal
        visible={Boolean(menuField)}
        title={menuField?.cardTitle || menuField?.label}
        actions={fieldActions}
        onClose={() => setMenuField(null)}
      />

      <ConfirmDialog
        visible={deleteItemOpen}
        title="Delete Item?"
        message={`Deleting "${item.name}" will permanently delete all nested children and fields inside it.`}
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
        visible={Boolean(deleteTargetChild)}
        title="Delete Nested Item?"
        message={`Deleting "${deleteTargetChild?.name ?? ''}" will permanently remove all its sub-items and fields.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTargetChild(null)}
        onConfirm={async () => {
          if (deleteTargetChild) {
            await deleteItem(deleteTargetChild.id);
          }
          setDeleteTargetChild(null);
        }}
      />

      <ConfirmDialog
        visible={Boolean(deleteTargetField)}
        title="Delete Field?"
        message={`Remove "${deleteTargetField?.cardTitle || deleteTargetField?.label || ''}" from ${item.name}?`}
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

      <MoveDestinationModal
        visible={Boolean(moveTargetItem)}
        title={`Move "${moveTargetItem?.name ?? ''}"`}
        subtitle="Select a category or child item"
        movingItemId={moveTargetItem?.id}
        currentCategoryId={moveTargetItem?.categoryId}
        currentParentItemId={moveTargetItem?.parentItemId ?? null}
        onClose={() => setMoveTargetItem(null)}
        onSelect={async dest => {
          if (!moveTargetItem) {
            return;
          }
          try {
            await moveItemTo(moveTargetItem.id, {
              categoryId: dest.categoryId,
              parentItemId: dest.itemId ?? null,
            });
          } catch (e) {
            showToast(
              e instanceof Error ? e.message : 'Could not move item',
              'error',
            );
          }
        }}
      />

      <MoveDestinationModal
        visible={Boolean(moveTargetField)}
        title={`Move "${moveTargetField?.cardTitle || moveTargetField?.label || ''}"`}
        subtitle="Select a category or child item"
        currentCategoryId={moveTargetField?.categoryId ?? item.categoryId}
        currentParentItemId={moveTargetField?.itemId || item.id}
        onClose={() => setMoveTargetField(null)}
        onSelect={async dest => {
          if (!moveTargetField) {
            return;
          }
          try {
            await moveFieldTo(moveTargetField.id, {
              categoryId: dest.itemId ? null : dest.categoryId,
              itemId: dest.itemId ?? null,
            });
          } catch (e) {
            showToast(
              e instanceof Error ? e.message : 'Could not move field',
              'error',
            );
          }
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
    marginBottom: 18,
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
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  stack: {
    gap: 10,
  },
});
