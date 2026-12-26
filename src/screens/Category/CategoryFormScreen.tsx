import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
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
import {
  DEFAULT_CATEGORY_COLOR,
  DEFAULT_CATEGORY_ICON,
} from '../../constants/colors';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppHeader } from '../../components/common/AppHeader';
import { AppTextInput } from '../../components/inputs/AppTextInput';
import { AppButton } from '../../components/common/AppButton';
import { DynamicIcon } from '../../components/common/DynamicIcon';
import { IconPickerModal } from '../../components/inputs/IconPickerModal';
import { ColorPickerModal } from '../../components/inputs/ColorPickerModal';

type Nav = NativeStackNavigationProp<RootStackParamList, 'CategoryForm'>;
type Route = RouteProp<RootStackParamList, 'CategoryForm'>;

export function CategoryFormScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const categoryId = route.params?.categoryId;

  const categories = useInfoStackStore(state => state.categories);
  const createCategory = useInfoStackStore(state => state.createCategory);
  const updateCategory = useInfoStackStore(state => state.updateCategory);

  const existing = categories.find(c => c.id === categoryId);

  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [icon, setIcon] = useState(existing?.icon ?? DEFAULT_CATEGORY_ICON);
  const [color, setColor] = useState(existing?.color ?? DEFAULT_CATEGORY_COLOR);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setDescription(existing.description ?? '');
      setIcon(existing.icon);
      setColor(existing.color);
    }
  }, [existing]);

  const handleSave = async () => {
    if (saving) {
      return;
    }
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Category name is required.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (existing) {
        await updateCategory(existing.id, {
          name: trimmed,
          description: description.trim() || null,
          icon,
          color,
        });
      } else {
        await createCategory({
          name: trimmed,
          description: description.trim() || null,
          icon,
          color,
        });
      }
      navigation.goBack();
    } catch {
      setError('Could not save category. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer withBottomInset>
      <AppHeader
        title={existing ? 'Edit Category' : 'New Category'}
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'android' ? undefined : 'padding'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.previewWrap}>
            <View
              style={[
                styles.previewCircle,
                { backgroundColor: `${color}1F`, borderColor: `${color}55` },
              ]}
            >
              <DynamicIcon name={icon} size={36} color={color} />
            </View>
            <Text style={[styles.previewName, { color: theme.colors.text }]}>
              {name.trim() || 'Category Preview'}
            </Text>
          </View>

          <AppTextInput
            label="Category Name *"
            value={name}
            onChangeText={val => {
              setName(val);
              if (error) {
                setError(null);
              }
            }}
            placeholder="e.g. Social Media, Banking, Work"
            error={error}
            maxLength={60}
            autoFocus={!existing}
          />

          <AppTextInput
            label="Description (optional)"
            value={description}
            onChangeText={setDescription}
            placeholder="Short note about what lives here"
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
                style={[
                  styles.selectorBadge,
                  { backgroundColor: `${color}1C` },
                ]}
              >
                <DynamicIcon name={icon} size={20} color={color} />
              </View>
              <View>
                <Text
                  style={[styles.selectorTitle, { color: theme.colors.text }]}
                >
                  Category Icon
                </Text>
                <Text
                  style={[
                    styles.selectorSub,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  {icon}
                </Text>
              </View>
            </View>
            <ChevronRight size={18} color={theme.colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => setColorPickerOpen(true)}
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
                style={[styles.colorDot, { backgroundColor: color }]}
              />
              <View>
                <Text
                  style={[styles.selectorTitle, { color: theme.colors.text }]}
                >
                  Accent Color
                </Text>
                <Text
                  style={[
                    styles.selectorSub,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  {color.toUpperCase()}
                </Text>
              </View>
            </View>
            <ChevronRight size={18} color={theme.colors.textMuted} />
          </Pressable>

          <AppButton
            label={existing ? 'Save Changes' : 'Create Category'}
            onPress={handleSave}
            loading={saving}
            fullWidth
            style={styles.saveBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <IconPickerModal
        visible={iconPickerOpen}
        selectedIcon={icon}
        accentColor={color}
        onSelect={setIcon}
        onClose={() => setIconPickerOpen(false)}
      />

      <ColorPickerModal
        visible={colorPickerOpen}
        selectedColor={color}
        onSelect={setColor}
        onClose={() => setColorPickerOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  previewWrap: {
    alignItems: 'center',
    paddingVertical: 18,
    marginBottom: 8,
  },
  previewCircle: {
    width: 78,
    height: 78,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  previewName: {
    fontSize: 17,
    fontWeight: '700',
  },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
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
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    marginHorizontal: 3,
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
    marginTop: 10,
  },
});
