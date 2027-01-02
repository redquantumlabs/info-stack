import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, FolderInput, Search, X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import {
  getAllItemsWithPaths,
  getDescendantItemIds,
} from '../../database/repositories/itemRepository';
import { DynamicIcon } from '../common/DynamicIcon';

export interface MoveDestination {
  categoryId: string;
  itemId?: string | null;
  label: string;
}

interface MoveDestinationModalProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  /** When moving an item, pass its ID so itself and all descendants are excluded */
  movingItemId?: string;
  currentCategoryId?: string | null;
  currentParentItemId?: string | null;
  onSelect: (dest: MoveDestination) => void;
  onClose: () => void;
}

interface ItemOption {
  id: string;
  categoryId: string;
  categoryColor: string;
  name: string;
  icon: string;
  path: string;
  parentItemId: string | null;
}

export function MoveDestinationModal({
  visible,
  title,
  subtitle,
  movingItemId,
  currentCategoryId,
  currentParentItemId,
  onSelect,
  onClose,
}: MoveDestinationModalProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const categories = useInfoStackStore(state => state.categories);

  const [query, setQuery] = useState('');
  const [itemOptions, setItemOptions] = useState<ItemOption[]>([]);
  const [excludedItemIds, setExcludedItemIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!visible) {
      setQuery('');
      return;
    }
    let cancelled = false;
    Promise.all([
      getAllItemsWithPaths(),
      movingItemId
        ? getDescendantItemIds(movingItemId)
        : Promise.resolve([] as string[]),
    ])
      .then(([allItems, descendants]) => {
        if (cancelled) {
          return;
        }
        const excluded = new Set<string>(descendants);
        if (movingItemId) {
          excluded.add(movingItemId);
        }
        setExcludedItemIds(excluded);
        setItemOptions(allItems);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [visible, movingItemId]);

  const needle = query.trim().toLowerCase();

  const filteredCategories = useMemo(
    () =>
      categories.filter(
        c => !needle || c.name.toLowerCase().includes(needle),
      ),
    [categories, needle],
  );

  const filteredItems = useMemo(
    () =>
      itemOptions.filter(i => {
        if (excludedItemIds.has(i.id)) {
          return false;
        }
        if (!needle) {
          return true;
        }
        return (
          i.name.toLowerCase().includes(needle) ||
          i.path.toLowerCase().includes(needle)
        );
      }),
    [itemOptions, excludedItemIds, needle],
  );

  const isCurrentCategory = (catId: string) =>
    !currentParentItemId && currentCategoryId === catId;

  const isCurrentItem = (itemId: string) => currentParentItemId === itemId;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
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
              paddingBottom: Math.max(insets.bottom + 16, 24),
            },
          ]}
        >
          <View
            style={[
              styles.handle,
              { backgroundColor: theme.colors.borderStrong },
            ]}
          />

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.headerIcon,
                  { backgroundColor: theme.colors.primarySoft },
                ]}
              >
                <FolderInput size={18} color={theme.colors.primary} />
              </View>
              <View style={styles.headerTextWrap}>
                <Text
                  style={[styles.title, { color: theme.colors.text }]}
                  numberOfLines={1}
                >
                  {title}
                </Text>
                {subtitle ? (
                  <Text
                    style={[styles.subtitle, { color: theme.colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {subtitle}
                  </Text>
                ) : null}
              </View>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <X size={20} color={theme.colors.textMuted} />
            </Pressable>
          </View>

          <View
            style={[
              styles.searchBar,
              {
                backgroundColor: theme.colors.surfaceAlt,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Search size={17} color={theme.colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search destination..."
              placeholderTextColor={theme.colors.textMuted}
              style={[styles.searchInput, { color: theme.colors.text }]}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <X size={16} color={theme.colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {filteredCategories.length > 0 ? (
              <View style={styles.section}>
                <Text
                  style={[
                    styles.sectionLabel,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  Categories
                </Text>
                {filteredCategories.map(cat => {
                  const current = isCurrentCategory(cat.id);
                  return (
                    <Pressable
                      key={cat.id}
                      disabled={current}
                      onPress={() => {
                        onClose();
                        onSelect({
                          categoryId: cat.id,
                          itemId: null,
                          label: cat.name,
                        });
                      }}
                      android_ripple={{ color: theme.colors.primarySoft }}
                      style={[
                        styles.row,
                        {
                          backgroundColor: current
                            ? theme.colors.surfaceAlt
                            : theme.colors.surface,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.rowIcon,
                          { backgroundColor: `${cat.color}1E` },
                        ]}
                      >
                        <DynamicIcon
                          name={cat.icon}
                          size={18}
                          color={cat.color}
                        />
                      </View>
                      <View style={styles.rowBody}>
                        <Text
                          style={[
                            styles.rowTitle,
                            { color: theme.colors.text },
                          ]}
                          numberOfLines={1}
                        >
                          {cat.name}
                        </Text>
                        <Text
                          style={[
                            styles.rowSub,
                            { color: theme.colors.textMuted },
                          ]}
                        >
                          {movingItemId
                            ? 'Move as top-level child'
                            : 'Move directly into category'}
                        </Text>
                      </View>
                      {current ? (
                        <View
                          style={[
                            styles.currentBadge,
                            { backgroundColor: theme.colors.primarySoft },
                          ]}
                        >
                          <Check size={12} color={theme.colors.primary} />
                          <Text
                            style={[
                              styles.currentText,
                              { color: theme.colors.primary },
                            ]}
                          >
                            Current
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {filteredItems.length > 0 ? (
              <View style={styles.section}>
                <Text
                  style={[
                    styles.sectionLabel,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  Child Items
                </Text>
                {filteredItems.map(item => {
                  const current = isCurrentItem(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      disabled={current}
                      onPress={() => {
                        onClose();
                        onSelect({
                          categoryId: item.categoryId,
                          itemId: item.id,
                          label: item.path,
                        });
                      }}
                      android_ripple={{ color: theme.colors.primarySoft }}
                      style={[
                        styles.row,
                        {
                          backgroundColor: current
                            ? theme.colors.surfaceAlt
                            : theme.colors.surface,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.rowIcon,
                          { backgroundColor: `${item.categoryColor}1C` },
                        ]}
                      >
                        <DynamicIcon
                          name={item.icon}
                          size={18}
                          color={item.categoryColor}
                        />
                      </View>
                      <View style={styles.rowBody}>
                        <Text
                          style={[
                            styles.rowTitle,
                            { color: theme.colors.text },
                          ]}
                          numberOfLines={1}
                        >
                          {item.name}
                        </Text>
                        <Text
                          style={[
                            styles.rowSub,
                            { color: theme.colors.textMuted },
                          ]}
                          numberOfLines={1}
                        >
                          {item.path}
                        </Text>
                      </View>
                      {current ? (
                        <View
                          style={[
                            styles.currentBadge,
                            { backgroundColor: theme.colors.primarySoft },
                          ]}
                        >
                          <Check size={12} color={theme.colors.primary} />
                          <Text
                            style={[
                              styles.currentText,
                              { color: theme.colors.primary },
                            ]}
                          >
                            Current
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {filteredCategories.length === 0 && filteredItems.length === 0 ? (
              <Text
                style={[styles.emptyText, { color: theme.colors.textMuted }]}
              >
                No matching categories or child items found.
              </Text>
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingHorizontal: 16,
    maxHeight: '82%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
    gap: 10,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12.5,
    marginTop: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 44,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 8,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingBottom: 6,
  },
  section: {
    marginBottom: 14,
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
    gap: 11,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 1,
  },
  currentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  currentText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 13.5,
    paddingVertical: 28,
  },
});
