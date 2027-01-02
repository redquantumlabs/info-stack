import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowUpDown,
  Copy,
  FolderInput,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react-native';
import { Category, Item, RootStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { CategoryCard } from '../../components/cards/CategoryCard';
import { ItemCard } from '../../components/cards/ItemCard';
import { EmptyState } from '../../components/common/EmptyState';
import {
  ActionSheetModal,
  SheetAction,
} from '../../components/dialogs/ActionSheetModal';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';
import { SortModal } from '../../components/dialogs/SortModal';
import { MoveDestinationModal } from '../../components/dialogs/MoveDestinationModal';

type StackNav = NativeStackNavigationProp<RootStackParamList>;

export function FavoritesScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<StackNav>();

  const favoriteCategories = useInfoStackStore(
    state => state.favoriteCategories,
  );
  const favoriteItems = useInfoStackStore(state => state.favoriteItems);
  const settings = useInfoStackStore(state => state.settings);
  const updateSetting = useInfoStackStore(state => state.updateSetting);
  const toggleCategoryFavorite = useInfoStackStore(
    state => state.toggleCategoryFavorite,
  );
  const toggleItemFavorite = useInfoStackStore(state => state.toggleItemFavorite);
  const duplicateItem = useInfoStackStore(state => state.duplicateItem);
  const moveItem = useInfoStackStore(state => state.moveItem);
  const deleteItem = useInfoStackStore(state => state.deleteItem);
  const showToast = useInfoStackStore(state => state.showToast);

  const [menuCategory, setMenuCategory] = useState<Category | null>(null);
  const [menuItem, setMenuItem] = useState<Item | null>(null);
  const [moveTargetItem, setMoveTargetItem] = useState<Item | null>(null);
  const [deleteTargetItem, setDeleteTargetItem] = useState<Item | null>(null);
  const [sortOpen, setSortOpen] = useState(false);

  const isEmpty =
    favoriteCategories.length === 0 && favoriteItems.length === 0;

  const itemActions = useMemo<SheetAction[]>(() => {
    if (!menuItem) {
      return [];
    }
    return [
      {
        label: 'Edit Item',
        icon: <Pencil size={18} color={theme.colors.text} />,
        onPress: () =>
          navigation.navigate('ItemForm', {
            categoryId: menuItem.categoryId,
            itemId: menuItem.id,
          }),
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
        label: 'Remove from Favorites',
        icon: <Star size={18} color="#F59E0B" />,
        onPress: () => toggleItemFavorite(menuItem),
      },
      {
        label: 'Delete Item',
        destructive: true,
        icon: <Trash2 size={18} color={theme.colors.danger} />,
        onPress: () => setDeleteTargetItem(menuItem),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuItem, theme]);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Favorites
        </Text>
        {!isEmpty ? (
          <Pressable
            onPress={() => setSortOpen(true)}
            style={[
              styles.sortBtn,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <ArrowUpDown size={14} color={theme.colors.textSecondary} />
            <Text
              style={[styles.sortText, { color: theme.colors.textSecondary }]}
            >
              Sort
            </Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {isEmpty ? (
          <EmptyState
            icon="star"
            title="No Favorites Yet"
            subtitle="Star any category or child item to pin it here for instant access."
          />
        ) : null}

        {favoriteCategories.length > 0 ? (
          <View style={styles.section}>
            <Text
              style={[styles.sectionTitle, { color: theme.colors.textMuted }]}
            >
              Categories ({favoriteCategories.length})
            </Text>
            <View style={styles.stack}>
              {favoriteCategories.map(cat => (
                <CategoryCard
                  key={cat.id}
                  category={cat}
                  compact
                  onPress={() =>
                    navigation.navigate('CategoryDetail', {
                      categoryId: cat.id,
                    })
                  }
                  onMenuPress={() => setMenuCategory(cat)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {favoriteItems.length > 0 ? (
          <View style={styles.section}>
            <Text
              style={[styles.sectionTitle, { color: theme.colors.textMuted }]}
            >
              Items ({favoriteItems.length})
            </Text>
            <View style={styles.stack}>
              {favoriteItems.map(item => (
                <ItemCard
                  key={item.id}
                  item={item}
                  showCategoryBadge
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
      </ScrollView>

      <ActionSheetModal
        visible={Boolean(menuCategory)}
        title={menuCategory?.name}
        actions={
          menuCategory
            ? [
                {
                  label: 'Edit Category',
                  icon: <Pencil size={18} color={theme.colors.text} />,
                  onPress: () =>
                    navigation.navigate('CategoryForm', {
                      categoryId: menuCategory.id,
                    }),
                },
                {
                  label: 'Remove from Favorites',
                  icon: <Star size={18} color="#F59E0B" />,
                  onPress: () => toggleCategoryFavorite(menuCategory),
                },
              ]
            : []
        }
        onClose={() => setMenuCategory(null)}
      />

      <ActionSheetModal
        visible={Boolean(menuItem)}
        title={menuItem?.name}
        actions={itemActions}
        onClose={() => setMenuItem(null)}
      />

      <ConfirmDialog
        visible={Boolean(deleteTargetItem)}
        title="Delete Item?"
        message={`Deleting "${deleteTargetItem?.name ?? ''}" will permanently remove all its custom fields.`}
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
        title="Sort Favorites"
        value={settings.itemSort}
        onSelect={option => {
          updateSetting('itemSort', option).catch(() => {});
          updateSetting('categorySort', option).catch(() => {});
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
            await moveItem(moveTargetItem.id, {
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
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  sortText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  section: {
    marginBottom: 22,
  },
  sectionTitle: {
    fontSize: 12.5,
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
