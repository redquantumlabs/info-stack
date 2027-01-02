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
  ArrowUpDown,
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
import { getItemsByCategory } from '../../database/repositories/itemRepository';
import { getFieldsByCategoryId } from '../../database/repositories/fieldRepository';
import { copyValueToClipboard } from '../../services/clipboard/clipboardService';
import {
  openDialerSafely,
  openEmailSafely,
  openUrlSafely,
} from '../../utils/actions';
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
import { SortModal } from '../../components/dialogs/SortModal';
import { MoveDestinationModal } from '../../components/dialogs/MoveDestinationModal';

type Nav = NativeStackNavigationProp<RootStackParamList, 'CategoryDetail'>;
type Route = RouteProp<RootStackParamList, 'CategoryDetail'>;

export function CategoryDetailScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { categoryId, highlightFieldId } = route.params;

  const categories = useInfoStackStore(state => state.categories);
  const settings = useInfoStackStore(state => state.settings);
  const dataRevision = useInfoStackStore(state => state.dataRevision);
  const showToast = useInfoStackStore(state => state.showToast);
  const updateSetting = useInfoStackStore(state => state.updateSetting);
  const toggleCategoryFavorite = useInfoStackStore(
    state => state.toggleCategoryFavorite,
  );
  const deleteCategory = useInfoStackStore(state => state.deleteCategory);
  const toggleItemFavorite = useInfoStackStore(state => state.toggleItemFavorite);
  const duplicateItem = useInfoStackStore(state => state.duplicateItem);
  const moveItemTo = useInfoStackStore(state => state.moveItem);
  const deleteItem = useInfoStackStore(state => state.deleteItem);
  const reorderItems = useInfoStackStore(state => state.reorderItems);
  const duplicateField = useInfoStackStore(state => state.duplicateField);
  const moveFieldTo = useInfoStackStore(state => state.moveField);
  const deleteField = useInfoStackStore(state => state.deleteField);
  const reorderFields = useInfoStackStore(state => state.reorderFields);

  const category = categories.find(c => c.id === categoryId);

  const [items, setItems] = useState<Item[]>([]);
  const [directFields, setDirectFields] = useState<Field[]>([]);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [deleteCatOpen, setDeleteCatOpen] = useState(false);
  const [menuItem, setMenuItem] = useState<Item | null>(null);
  const [deleteTargetItem, setDeleteTargetItem] = useState<Item | null>(null);
  const [menuField, setMenuField] = useState<Field | null>(null);
  const [deleteTargetField, setDeleteTargetField] = useState<Field | null>(null);
  const [moveTargetItem, setMoveTargetItem] = useState<Item | null>(null);
  const [moveTargetField, setMoveTargetField] = useState<Field | null>(null);
  const [sortOpen, setSortOpen] = useState(false);

  const loadData = useCallback(async () => {
    const [loadedItems, loadedFields] = await Promise.all([
      getItemsByCategory(categoryId, settings.itemSort),
      getFieldsByCategoryId(categoryId),
    ]);
    setItems(loadedItems);
    setDirectFields(loadedFields);
  }, [categoryId, settings.itemSort]);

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

  const moveItem = async (item: Item, dir: -1 | 1) => {
    const idx = items.findIndex(i => i.id === item.id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= items.length) {
      return;
    }
    const ids = items.map(i => i.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(nextIdx, 0, moved);
    await reorderItems(ids);
  };

  const moveField = async (field: Field, dir: -1 | 1) => {
    const idx = directFields.findIndex(f => f.id === field.id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= directFields.length) {
      return;
    }
    const ids = directFields.map(f => f.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(nextIdx, 0, moved);
    await reorderFields({ categoryId }, ids);
  };

  const itemActions = useMemo<SheetAction[]>(() => {
    if (!menuItem) {
      return [];
    }
    const idx = items.findIndex(i => i.id === menuItem.id);
    const actions: SheetAction[] = [
      {
        label: 'Edit Item',
        icon: <Pencil size={18} color={theme.colors.text} />,
        onPress: () =>
          navigation.navigate('ItemForm', { categoryId, itemId: menuItem.id }),
      },
      {
        label: 'Duplicate Item',
        icon: <Copy size={18} color={theme.colors.text} />,
        onPress: () => duplicateItem(menuItem.id),
      },
      {
        label: 'Move to...',
        icon: <FolderInput size={18} color={theme.colors.text} />,
        onPress: () => setMoveTargetItem(menuItem),
      },
      {
        label: menuItem.isFavorite
          ? 'Remove from Favorites'
          : 'Add to Favorites',
        icon: (
          <Star
            size={18}
            color="#F59E0B"
            fill={menuItem.isFavorite ? '#F59E0B' : 'transparent'}
          />
        ),
        onPress: () => toggleItemFavorite(menuItem),
      },
    ];
    if (idx > 0) {
      actions.push({
        label: 'Move Up',
        icon: <ArrowUp size={18} color={theme.colors.text} />,
        onPress: () => moveItem(menuItem, -1),
      });
    }
    if (idx >= 0 && idx < items.length - 1) {
      actions.push({
        label: 'Move Down',
        icon: <ArrowDown size={18} color={theme.colors.text} />,
        onPress: () => moveItem(menuItem, 1),
      });
    }
    actions.push({
      label: 'Delete Item',
      destructive: true,
      icon: <Trash2 size={18} color={theme.colors.danger} />,
      onPress: () => setDeleteTargetItem(menuItem),
    });
    return actions;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuItem, items, theme, categoryId]);

  const fieldActions = useMemo<SheetAction[]>(() => {
    if (!menuField) {
      return [];
    }
    const idx = directFields.findIndex(f => f.id === menuField.id);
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
          navigation.navigate('FieldForm', {
            categoryId,
            fieldId: menuField.id,
          }),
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
    if (idx >= 0 && idx < directFields.length - 1) {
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
  }, [menuField, directFields, theme, categoryId]);

  if (!category) {
    return (
      <ScreenContainer withBottomInset>
        <AppHeader title="Category" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="folder"
          title="Category not found"
          subtitle="This category may have been deleted."
          actionLabel="Go Back"
          onAction={() => navigation.goBack()}
        />
      </ScreenContainer>
    );
  }

  const isEmpty = items.length === 0 && directFields.length === 0;
  const subParts: string[] = [];
  if (items.length > 0 || directFields.length === 0) {
    subParts.push(`${items.length} ${items.length === 1 ? 'item' : 'items'}`);
  }
  if (directFields.length > 0) {
    subParts.push(
      `${directFields.length} ${directFields.length === 1 ? 'field' : 'fields'}`,
    );
  }

  return (
    <ScreenContainer withBottomInset>
      <AppHeader
        title={category.name}
        subtitle={subParts.join(' • ')}
        onBack={() => navigation.goBack()}
        right={
          <>
            <Pressable
              onPress={() => toggleCategoryFavorite(category)}
              hitSlop={8}
              style={styles.headerIcon}
            >
              <Star
                size={20}
                color={category.isFavorite ? '#F59E0B' : theme.colors.textMuted}
                fill={category.isFavorite ? '#F59E0B' : 'transparent'}
              />
            </Pressable>
            {items.length > 1 ? (
              <Pressable
                onPress={() => setSortOpen(true)}
                hitSlop={8}
                style={styles.headerIcon}
              >
                <ArrowUpDown size={19} color={theme.colors.text} />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setCatMenuOpen(true)}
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
            styles.banner,
            {
              backgroundColor: `${category.color}14`,
              borderColor: `${category.color}30`,
            },
          ]}
        >
          <View
            style={[
              styles.bannerIcon,
              { backgroundColor: `${category.color}26` },
            ]}
          >
            <DynamicIcon
              name={category.icon}
              size={26}
              color={category.color}
            />
          </View>
          <View style={styles.bannerBody}>
            <Text style={[styles.bannerTitle, { color: theme.colors.text }]}>
              {category.name}
            </Text>
            <Text
              style={[
                styles.bannerDesc,
                {
                  color: category.description
                    ? theme.colors.textSecondary
                    : theme.colors.textMuted,
                },
              ]}
            >
              {category.description ||
                'Add nested child items or direct labels & values inside this category.'}
            </Text>
          </View>
        </View>

        {isEmpty ? (
          <EmptyState
            icon="folder"
            title="Choose How to Organize"
            subtitle={`Add nested child items inside ${category.name}, or store labels & values directly here.`}
            actionLabel="Add Child Item"
            onAction={() => navigation.navigate('ItemForm', { categoryId })}
            secondaryLabel="Add Labels & Values"
            onSecondaryAction={() =>
              navigation.navigate('FieldForm', { categoryId })
            }
          />
        ) : null}

        {items.length > 0 ? (
          <View style={styles.section}>
            <Text
              style={[styles.sectionTitle, { color: theme.colors.textMuted }]}
            >
              Child Items ({items.length})
            </Text>
            <View style={styles.stack}>
              {items.map(item => (
                <ItemCard
                  key={item.id}
                  item={item}
                  accentColor={category.color}
                  onPress={() =>
                    navigation.navigate('ItemDetail', { itemId: item.id })
                  }
                  onToggleFavorite={() => toggleItemFavorite(item)}
                  onMenuPress={() => setMenuItem(item)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {directFields.length > 0 ? (
          <View style={styles.section}>
            <Text
              style={[styles.sectionTitle, { color: theme.colors.textMuted }]}
            >
              Labels & Values ({directFields.length})
            </Text>
            <View style={styles.stack}>
              {directFields.map(field => (
                <FieldRow
                  key={field.id}
                  field={field}
                  highlighted={field.id === highlightFieldId}
                  onCopyValue={(val, lbl, sec) => handleCopyText(val, lbl, sec)}
                  onEdit={() =>
                    navigation.navigate('FieldForm', {
                      categoryId,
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
        secondaryLabel="Add Child Item"
        accentColor={category.color}
        onCreateCategory={() =>
          navigation.navigate('FieldForm', { categoryId })
        }
        onCreateItem={() => navigation.navigate('ItemForm', { categoryId })}
      />

      <ActionSheetModal
        visible={catMenuOpen}
        title={category.name}
        actions={[
          {
            label: 'Edit Category',
            icon: <Pencil size={18} color={theme.colors.text} />,
            onPress: () =>
              navigation.navigate('CategoryForm', { categoryId: category.id }),
          },
          {
            label: 'Delete Category',
            destructive: true,
            icon: <Trash2 size={18} color={theme.colors.danger} />,
            onPress: () => setDeleteCatOpen(true),
          },
        ]}
        onClose={() => setCatMenuOpen(false)}
      />

      <ActionSheetModal
        visible={Boolean(menuItem)}
        title={menuItem?.name}
        actions={itemActions}
        onClose={() => setMenuItem(null)}
      />

      <ActionSheetModal
        visible={Boolean(menuField)}
        title={menuField?.cardTitle || menuField?.label}
        actions={fieldActions}
        onClose={() => setMenuField(null)}
      />

      <ConfirmDialog
        visible={deleteCatOpen}
        title="Delete Category?"
        message={`Deleting "${category.name}" will permanently delete all nested items and fields inside it.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteCatOpen(false)}
        onConfirm={async () => {
          setDeleteCatOpen(false);
          await deleteCategory(category.id);
          navigation.goBack();
        }}
      />

      <ConfirmDialog
        visible={Boolean(deleteTargetItem)}
        title="Delete Item?"
        message={`Deleting "${deleteTargetItem?.name ?? ''}" will permanently delete all nested sub-items and fields inside it.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTargetItem(null)}
        onConfirm={async () => {
          if (deleteTargetItem) {
            await deleteItem(deleteTargetItem.id);
          }
          setDeleteTargetItem(null);
        }}
      />

      <ConfirmDialog
        visible={Boolean(deleteTargetField)}
        title="Delete Field?"
        message={`Remove "${deleteTargetField?.cardTitle || deleteTargetField?.label || ''}" from ${category.name}?`}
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

      <SortModal
        visible={sortOpen}
        title="Sort Child Items"
        value={settings.itemSort}
        onSelect={option => {
          updateSetting('itemSort', option).catch(() => {});
        }}
        onClose={() => setSortOpen(false)}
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
        currentCategoryId={moveTargetField?.categoryId ?? categoryId}
        currentParentItemId={moveTargetField?.itemId || null}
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
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 18,
    gap: 14,
  },
  bannerIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerBody: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  bannerDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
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
