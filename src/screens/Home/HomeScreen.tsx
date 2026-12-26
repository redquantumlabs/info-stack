import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Pencil,
  Search,
  Settings,
  Star,
  Trash2,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { Category, RootStackParamList, RootTabParamList } from '../../types';
import { getGreeting } from '../../utils/format';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { StatCard } from '../../components/cards/StatCard';
import { CategoryCard } from '../../components/cards/CategoryCard';
import { EmptyState } from '../../components/common/EmptyState';
import { FabMenu } from '../../components/navigation/FabMenu';
import {
  ActionSheetModal,
  SheetAction,
} from '../../components/dialogs/ActionSheetModal';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';
import { SortModal } from '../../components/dialogs/SortModal';

type StackNav = NativeStackNavigationProp<RootStackParamList>;
type TabNav = BottomTabNavigationProp<RootTabParamList>;

export function HomeScreen() {
  const { theme } = useTheme();
  const stackNav = useNavigation<StackNav>();
  const tabNav = useNavigation<TabNav>();

  const categories = useInfoStackStore(state => state.categories);
  const stats = useInfoStackStore(state => state.stats);
  const settings = useInfoStackStore(state => state.settings);
  const updateSetting = useInfoStackStore(state => state.updateSetting);
  const toggleCategoryFavorite = useInfoStackStore(
    state => state.toggleCategoryFavorite,
  );
  const deleteCategory = useInfoStackStore(state => state.deleteCategory);
  const reorderCategories = useInfoStackStore(state => state.reorderCategories);
  const loadSampleData = useInfoStackStore(state => state.loadSampleData);
  const skipSampleData = useInfoStackStore(state => state.skipSampleData);

  const [menuCategory, setMenuCategory] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [sortVisible, setSortVisible] = useState(false);

  const rows = useMemo(() => {
    const pairs: Array<Category[]> = [];
    for (let i = 0; i < categories.length; i += 2) {
      pairs.push(categories.slice(i, i + 2));
    }
    return pairs;
  }, [categories]);

  const moveCategory = async (cat: Category, direction: -1 | 1) => {
    const idx = categories.findIndex(c => c.id === cat.id);
    const nextIdx = idx + direction;
    if (idx < 0 || nextIdx < 0 || nextIdx >= categories.length) {
      return;
    }
    const ids = categories.map(c => c.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(nextIdx, 0, moved);
    await reorderCategories(ids);
  };

  const menuActions = useMemo<SheetAction[]>(() => {
    if (!menuCategory) {
      return [];
    }
    const idx = categories.findIndex(c => c.id === menuCategory.id);
    const list: SheetAction[] = [
      {
        label: 'Edit Category',
        icon: <Pencil size={18} color={theme.colors.text} />,
        onPress: () =>
          stackNav.navigate('CategoryForm', { categoryId: menuCategory.id }),
      },
      {
        label: menuCategory.isFavorite
          ? 'Remove from Favorites'
          : 'Add to Favorites',
        icon: (
          <Star
            size={18}
            color="#F59E0B"
            fill={menuCategory.isFavorite ? '#F59E0B' : 'transparent'}
          />
        ),
        onPress: () => toggleCategoryFavorite(menuCategory),
      },
    ];
    if (idx > 0) {
      list.push({
        label: 'Move Earlier',
        icon: <ArrowUp size={18} color={theme.colors.text} />,
        onPress: () => moveCategory(menuCategory, -1),
      });
    }
    if (idx >= 0 && idx < categories.length - 1) {
      list.push({
        label: 'Move Later',
        icon: <ArrowDown size={18} color={theme.colors.text} />,
        onPress: () => moveCategory(menuCategory, 1),
      });
    }
    list.push({
      label: 'Delete Category',
      destructive: true,
      icon: <Trash2 size={18} color={theme.colors.danger} />,
      onPress: () => setDeleteTarget(menuCategory),
    });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuCategory, categories, theme]);

  const header = (
    <View>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <View>
            <Text style={[styles.appName, { color: theme.colors.text }]}>
              InfoStack
            </Text>
            <Text
              style={[styles.greeting, { color: theme.colors.textMuted }]}
            >
              {getGreeting()} • Everything organized
            </Text>
          </View>
        </View>
        <View style={styles.headerIcons}>
          <Pressable
            onPress={() => tabNav.navigate('SearchTab')}
            style={[
              styles.iconBtn,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            <Search size={19} color={theme.colors.text} />
          </Pressable>
          <Pressable
            onPress={() => tabNav.navigate('SettingsTab')}
            style={[
              styles.iconBtn,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            <Settings size={19} color={theme.colors.text} />
          </Pressable>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <StatCard
          label="Categories"
          value={stats.totalCategories}
          icon="folder"
          color={theme.colors.primary}
          softBg={theme.colors.primarySoft}
        />
        <StatCard
          label="Items"
          value={stats.totalItems}
          icon="file-text"
          color={theme.colors.secondary}
          softBg={theme.colors.secondarySoft}
        />
        <StatCard
          label="Fields"
          value={stats.totalFields}
          icon="database"
          color={theme.colors.success}
          softBg={theme.colors.successSoft}
        />
        <StatCard
          label="Favorites"
          value={stats.totalFavorites}
          icon="star"
          color={theme.colors.warning}
          softBg={theme.colors.warningSoft}
        />
      </View>

      {categories.length > 0 ? (
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Your Categories
          </Text>
          <Pressable
            onPress={() => setSortVisible(true)}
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
        </View>
      ) : null}
    </View>
  );

  return (
    <ScreenContainer>
      <FlatList
        data={rows}
        keyExtractor={pair => pair.map(c => c.id).join('_')}
        ListHeaderComponent={header}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item: pair }) => (
          <View style={styles.gridRow}>
            {pair.map(cat => (
              <CategoryCard
                key={cat.id}
                category={cat}
                onPress={() =>
                  stackNav.navigate('CategoryDetail', { categoryId: cat.id })
                }
                onMenuPress={() => setMenuCategory(cat)}
              />
            ))}
            {pair.length === 1 ? <View style={styles.gridSpacer} /> : null}
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="folder"
            title="Start Your InfoStack"
            subtitle="Organize accounts, banking details, notes, and custom records with unlimited categories, items, and fields."
            actionLabel="Create Your First Category"
            onAction={() => {
              skipSampleData().catch(() => {});
              stackNav.navigate('CategoryForm', {});
            }}
            secondaryLabel={
              !settings.hasSeenOnboarding ? 'Load Fictional Sample Data' : undefined
            }
            onSecondaryAction={
              !settings.hasSeenOnboarding
                ? () => {
                    loadSampleData().catch(() => {});
                  }
                : undefined
            }
          />
        }
      />

      <FabMenu
        canCreateItem={categories.length > 0}
        onCreateCategory={() => stackNav.navigate('CategoryForm', {})}
        onCreateItem={() => stackNav.navigate('ItemForm', {})}
      />

      <ActionSheetModal
        visible={Boolean(menuCategory)}
        title={menuCategory?.name}
        subtitle={`${menuCategory?.itemCount ?? 0} items`}
        actions={menuActions}
        onClose={() => setMenuCategory(null)}
      />

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete Category?"
        message={`Deleting "${deleteTarget?.name ?? ''}" will permanently remove all child items and custom fields inside it.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteCategory(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />

      <SortModal
        visible={sortVisible}
        title="Sort Categories"
        value={settings.categorySort}
        onSelect={option => {
          updateSetting('categorySort', option).catch(() => {});
        }}
        onClose={() => setSortVisible(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 18,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 11,
  },
  logo: {
    width: 42,
    height: 42,
  },
  appName: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  greeting: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 1,
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 22,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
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
  gridRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  gridSpacer: {
    flex: 1,
  },
});
