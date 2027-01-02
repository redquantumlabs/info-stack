import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronRight } from 'lucide-react-native';
import { RootStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { getItemById } from '../../database/repositories/itemRepository';
import { DEFAULT_ITEM_ICON } from '../../constants/colors';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppHeader } from '../../components/common/AppHeader';
import { AppTextInput } from '../../components/inputs/AppTextInput';
import { AppButton } from '../../components/common/AppButton';
import { DynamicIcon } from '../../components/common/DynamicIcon';
import { IconPickerModal } from '../../components/inputs/IconPickerModal';

type Nav = NativeStackNavigationProp<RootStackParamList, 'ItemForm'>;
type Route = RouteProp<RootStackParamList, 'ItemForm'>;

export function ItemFormScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const initialCatId = route.params?.categoryId;
  const initialParentItemId = route.params?.parentItemId ?? null;
  const itemId = route.params?.itemId;

  const categories = useInfoStackStore(state => state.categories);
  const createItem = useInfoStackStore(state => state.createItem);
  const updateItem = useInfoStackStore(state => state.updateItem);

  const [categoryId, setCategoryId] = useState(
    initialCatId ?? categories[0]?.id ?? '',
  );
  const [parentItemId, setParentItemId] = useState<string | null>(
    initialParentItemId,
  );
  const [parentItemName, setParentItemName] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState(DEFAULT_ITEM_ICON);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);

  useEffect(() => {
    if (itemId) {
      getItemById(itemId)
        .then(item => {
          if (item) {
            setCategoryId(item.categoryId);
            setParentItemId(item.parentItemId ?? null);
            setParentItemName(item.parentItemName ?? null);
            setName(item.name);
            setDescription(item.description ?? '');
            setIcon(item.icon);
          }
        })
        .catch(() => {});
      return;
    }
    if (initialParentItemId) {
      getItemById(initialParentItemId)
        .then(parent => {
          if (parent) {
            setCategoryId(parent.categoryId);
            setParentItemName(parent.name);
          }
        })
        .catch(() => {});
    }
  }, [itemId, initialParentItemId]);

  const selectedCategory = categories.find(c => c.id === categoryId);
  const accent = selectedCategory?.color ?? theme.colors.primary;

  const handleSave = async () => {
    if (saving) {
      return;
    }
    if (!categoryId) {
      setError('Please create a category first.');
      return;
    }
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Item name is required.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (itemId) {
        await updateItem(itemId, {
          categoryId,
          parentItemId,
          name: trimmed,
          description: description.trim() || null,
          icon,
        });
        navigation.goBack();
      } else {
        const created = await createItem({
          categoryId,
          parentItemId,
          name: trimmed,
          description: description.trim() || null,
          icon,
        });
        navigation.replace('ItemDetail', { itemId: created.id });
      }
    } catch {
      setError('Could not save item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer withBottomInset>
      <AppHeader
        title={
          itemId
            ? 'Edit Item'
            : parentItemId
              ? 'New Nested Child'
              : 'New Child Item'
        }
        subtitle={
          parentItemName ? `Inside ${parentItemName}` : selectedCategory?.name
        }
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {!parentItemId ? (
          <>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
              Parent Category
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catRow}
            >
              {categories.map(cat => {
                const active = cat.id === categoryId;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategoryId(cat.id)}
                    style={[
                      styles.catChip,
                      {
                        backgroundColor: active
                          ? cat.color
                          : theme.colors.surface,
                        borderColor: active
                          ? cat.color
                          : theme.colors.borderStrong,
                      },
                    ]}
                  >
                    <DynamicIcon
                      name={cat.icon}
                      size={15}
                      color={active ? '#FFFFFF' : cat.color}
                    />
                    <Text
                      style={[
                        styles.catChipText,
                        { color: active ? '#FFFFFF' : theme.colors.text },
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}

        <AppTextInput
          label="Item Name *"
          value={name}
          onChangeText={val => {
            setName(val);
            if (error) {
              setError(null);
            }
          }}
          placeholder="Item Name"
          error={error}
          maxLength={70}
          autoFocus={!itemId}
        />

        <AppTextInput
          label="Description (optional)"
          value={description}
          onChangeText={setDescription}
          placeholder="Optional note or subtitle"
          multiline
          maxLength={180}
        />

        <Pressable
          onPress={() => setIconPickerOpen(true)}
          style={[
            styles.selectorRow,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.selectorLeft}>
            <View
              style={[styles.selectorBadge, { backgroundColor: `${accent}1C` }]}
            >
              <DynamicIcon name={icon} size={20} color={accent} />
            </View>
            <View>
              <Text style={[styles.selectorTitle, { color: theme.colors.text }]}>
                Item Icon
              </Text>
              <Text
                style={[styles.selectorSub, { color: theme.colors.textMuted }]}
              >
                {icon}
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color={theme.colors.textMuted} />
        </Pressable>

        <AppButton
          label={itemId ? 'Save Changes' : 'Create Item'}
          onPress={handleSave}
          loading={saving}
          fullWidth
          style={styles.saveBtn}
        />
      </ScrollView>

      <IconPickerModal
        visible={iconPickerOpen}
        selectedIcon={icon}
        accentColor={accent}
        onSelect={setIcon}
        onClose={() => setIconPickerOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  catRow: {
    gap: 8,
    paddingBottom: 18,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
  },
  selectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  selectorBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectorTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  selectorSub: {
    fontSize: 12,
    marginTop: 1,
  },
  saveBtn: {
    marginTop: 8,
  },
});
