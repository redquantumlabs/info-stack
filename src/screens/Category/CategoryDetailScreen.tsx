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
  ArrowUpDown,
  Copy,
  MoreVertical,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react-native';
import { Item, RootStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { getItemsByCategory } from '../../database/repositories/itemRepository';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppHeader } from '../../components/common/AppHeader';
import { DynamicIcon } from '../../components/common/DynamicIcon';
import { ItemCard } from '../../components/cards/ItemCard';
import { EmptyState } from '../../components/common/EmptyState';
import {
  ActionSheetModal,
  SheetAction,
} from '../../components/dialogs/ActionSheetModal';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';
import { SortModal } from '../../components/dialogs/SortModal';

type Nav = NativeStackNavigationProp<RootStackParamList, 'CategoryDetail'>;
type Route = RouteProp<RootStackParamList, 'CategoryDetail'>;

export function CategoryDetailScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { categoryId } = route.params;

  const categories = useInfoStackStore(state => state.categories);
  const settings = useInfoStackStore(state => state.settings);
  const dataRevision = useInfoStackStore(state => state.dataRevision);
  const updateSetting = useInfoStackStore(state => state.updateSetting);
  const toggleCategoryFavorite = useInfoStackStore(
    state => state.toggleCategoryFavorite,
  );
  const deleteCategory = useInfoStackStore(state => state.deleteCategory);
  const toggleItemFavorite = useInfoStackStore(state => state.toggleItemFavorite);
  const duplicateItem = useInfoStackStore(state => state.duplicateItem);
  const deleteItem = useInfoStackStore(state => state.deleteItem);
  const reorderItems = useInfoStackStore(state => state.reorderItems);

  const category = categories.find(c => c.id === categoryId);

  const [items, setItems] = useState<Item[]>([]);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [deleteCatOpen, setDeleteCatOpen] = useState(false);
  const [menuItem, setMenuItem] = useState<Item | null>(null);
  const [deleteTargetItem, setDeleteTargetItem] = useState<Item | null>(null);
  const [sortOpen, setSortOpen] = useState(false);

  const loadItems = useCallback(async () => {
    const list = await getItemsByCategory(categoryId, settings.itemSort);
    setItems(list);
  }, [categoryId, settings.itemSort]);

  useFocusEffect(
    useCallback(() => {
      loadItems().catch(() => {});
    }, [loadItems]),
  );

  useEffect(() => {
    loadItems().catch(() => {});
  }, [dataRevision, loadItems]);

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

  return (
    <ScreenContainer withBottomInset>
      <AppHeader
        title={category.name}
        subtitle={`${items.length} ${items.length === 1 ? 'item' : 'items'}`}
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
            <Pressable
              onPress={() => setSortOpen(true)}
              hitSlop={8}
              style={styles.headerIcon}
            >
              <ArrowUpDown size={19} color={theme.colors.text} />
            </Pressable>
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

      <FlatList
        data={items}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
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
              {category.description ? (
                <Text
                  style={[
                    styles.bannerDesc,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {category.description}
                </Text>
              ) : (
                <Text
                  style={[styles.bannerDesc, { color: theme.colors.textMuted }]}
                >
                  Add child items to organize custom fields inside this category.
                </Text>
              )}
            </View>
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        renderItem={({ item }) => (
          <ItemCard
            item={item}
            accentColor={category.color}
            onPress={() =>
              navigation.navigate('ItemDetail', { itemId: item.id })
            }
            onToggleFavorite={() => toggleItemFavorite(item)}
            onMenuPress={() => setMenuItem(item)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="file-text"
            title="No Items Yet"
            subtitle={`Add your first item inside ${category.name} (for example, an account, card, or document).`}
            actionLabel="Add Child Item"
            onAction={() => navigation.navigate('ItemForm', { categoryId })}
          />
        }
      />

      <Pressable
        onPress={() => navigation.navigate('ItemForm', { categoryId })}
        style={[
          styles.fab,
          { backgroundColor: category.color },
        ]}
      >
        <Plus size={26} color="#FFFFFF" />
      </Pressable>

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

      <ConfirmDialog
        visible={deleteCatOpen}
        title="Delete Category?"
        message={`Deleting "${category.name}" will permanently delete all ${items.length} child items and their fields.`}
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
        message={`Deleting "${deleteTargetItem?.name ?? ''}" will permanently delete all custom fields inside it.`}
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

      <SortModal
        visible={sortOpen}
        title="Sort Child Items"
        value={settings.itemSort}
        onSelect={option => {
          updateSetting('itemSort', option).catch(() => {});
        }}
        onClose={() => setSortOpen(false)}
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
    paddingBottom: 100,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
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
