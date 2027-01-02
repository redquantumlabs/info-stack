import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronRight, Lock, Search, X } from 'lucide-react-native';
import { RootStackParamList, SearchFilter, SearchResult } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { searchAll } from '../../database/repositories/searchRepository';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { DynamicIcon } from '../../components/common/DynamicIcon';
import { EmptyState } from '../../components/common/EmptyState';

type StackNav = NativeStackNavigationProp<RootStackParamList>;

const FILTERS: Array<{ key: SearchFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'categories', label: 'Categories' },
  { key: 'items', label: 'Items' },
  { key: 'fields', label: 'Fields' },
];

export function SearchScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<StackNav>();
  const dataRevision = useInfoStackStore(state => state.dataRevision);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      searchAll(trimmed, filter)
        .then(res => {
          if (!cancelled) {
            setResults(res);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setResults([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setSearching(false);
          }
        });
    }, 160);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, filter, dataRevision]);

  const handleOpenResult = (res: SearchResult) => {
    if (res.kind === 'category') {
      navigation.navigate('CategoryDetail', { categoryId: res.categoryId });
    } else if (res.kind === 'item' && res.itemId) {
      navigation.navigate('ItemDetail', { itemId: res.itemId });
    } else if (res.kind === 'field') {
      if (res.itemId) {
        navigation.navigate('ItemDetail', {
          itemId: res.itemId,
          highlightFieldId: res.id,
        });
      } else {
        navigation.navigate('CategoryDetail', {
          categoryId: res.categoryId,
          highlightFieldId: res.id,
        });
      }
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Search</Text>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.borderStrong,
            },
          ]}
        >
          <Search size={19} color={theme.colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Categories, items, labels, or values..."
            placeholderTextColor={theme.colors.textMuted}
            style={[styles.input, { color: theme.colors.text }]}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={18} color={theme.colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map(f => {
            const active = f.key === filter;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active
                      ? theme.colors.primary
                      : theme.colors.surface,
                    borderColor: active
                      ? theme.colors.primary
                      : theme.colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? '#FFFFFF' : theme.colors.textSecondary },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={results}
        keyExtractor={item => `${item.kind}_${item.id}`}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const path =
            item.kind === 'category'
              ? 'Category'
              : item.kind === 'item'
                ? `${item.categoryName}  ›  Item`
                : `${item.categoryName}  ›  ${item.itemName ?? ''}  ›  ${item.fieldLabel ?? ''}`;

          const headline =
            item.kind === 'category'
              ? item.categoryName
              : item.kind === 'item'
                ? item.itemName ?? ''
                : item.isSensitive
                  ? `${item.fieldLabel ?? 'Field'}: ••••••••`
                  : `${item.fieldLabel ?? 'Field'}: ${item.fieldValuePreview ?? ''}`;

          const iconName =
            item.kind === 'category'
              ? item.categoryIcon
              : item.itemIcon ?? 'file-text';

          return (
            <Pressable
              onPress={() => handleOpenResult(item)}
              android_ripple={{ color: theme.colors.primarySoft }}
              style={[
                styles.row,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.iconBox,
                  { backgroundColor: `${item.categoryColor}1E` },
                ]}
              >
                <DynamicIcon
                  name={iconName}
                  size={20}
                  color={item.categoryColor}
                />
              </View>
              <View style={styles.body}>
                <Text
                  style={[styles.path, { color: theme.colors.textMuted }]}
                  numberOfLines={1}
                >
                  {path}
                </Text>
                <View style={styles.headlineRow}>
                  {item.isSensitive ? (
                    <Lock
                      size={13}
                      color={theme.colors.warning}
                      style={styles.lockIcon}
                    />
                  ) : null}
                  <Text
                    style={[styles.headline, { color: theme.colors.text }]}
                    numberOfLines={1}
                  >
                    {headline}
                  </Text>
                </View>
              </View>
              <ChevronRight size={18} color={theme.colors.textMuted} />
            </Pressable>
          );
        }}
        ListEmptyComponent={
          query.trim() ? (
            <EmptyState
              icon="search"
              title={searching ? 'Searching...' : 'No matches found'}
              subtitle={
                searching
                  ? 'Looking through your local vault.'
                  : 'Try another keyword or switch filters. Password values are excluded from plaintext search.'
              }
            />
          ) : (
            <EmptyState
              icon="search"
              title="Search Everything Locally"
              subtitle="Find categories, child items, field labels, and non-sensitive values instantly offline."
            />
          )
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    minHeight: 48,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  filterRow: {
    gap: 8,
    paddingTop: 12,
    paddingBottom: 4,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 32,
  },
  sep: {
    height: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  body: {
    flex: 1,
    marginRight: 8,
  },
  path: {
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 2,
  },
  headlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lockIcon: {
    marginRight: 5,
  },
  headline: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
});
