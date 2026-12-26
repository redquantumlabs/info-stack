import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react-native';
import { FieldType, RootStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { getFieldById } from '../../database/repositories/fieldRepository';
import { getFieldTypeMeta } from '../../utils/format';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppHeader } from '../../components/common/AppHeader';
import { AppTextInput } from '../../components/inputs/AppTextInput';
import { FieldTypeSelector } from '../../components/inputs/FieldTypeSelector';
import { AppButton } from '../../components/common/AppButton';

type Nav = NativeStackNavigationProp<RootStackParamList, 'FieldForm'>;
type Route = RouteProp<RootStackParamList, 'FieldForm'>;

export function FieldFormScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { itemId, fieldId } = route.params;

  const createField = useInfoStackStore(state => state.createField);
  const updateField = useInfoStackStore(state => state.updateField);

  const [label, setLabel] = useState('');
  const [value, setValue] = useState('');
  const [fieldType, setFieldType] = useState<FieldType>('text');
  const [isSensitive, setIsSensitive] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [labelError, setLabelError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!fieldId) {
      return;
    }
    getFieldById(fieldId)
      .then(field => {
        if (field) {
          setLabel(field.label);
          setValue(field.value);
          setFieldType(field.fieldType);
          setIsSensitive(field.isSensitive);
        }
      })
      .catch(() => {});
  }, [fieldId]);

  const meta = getFieldTypeMeta(fieldType);
  const isPasswordType = fieldType === 'password';
  const effectiveSensitive = isPasswordType || isSensitive;

  const handleTypeChange = (next: FieldType) => {
    setFieldType(next);
    if (next === 'password') {
      setIsSensitive(true);
    }
  };

  const handleSave = async () => {
    if (saving) {
      return;
    }
    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      setLabelError('Field label is required.');
      return;
    }
    setLabelError(null);
    setSaving(true);
    try {
      if (fieldId) {
        await updateField(fieldId, {
          label: trimmedLabel,
          value,
          fieldType,
          isSensitive: effectiveSensitive,
        });
      } else {
        await createField({
          itemId,
          label: trimmedLabel,
          value,
          fieldType,
          isSensitive: effectiveSensitive,
        });
      }
      navigation.goBack();
    } catch {
      setLabelError('Could not save field. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer withBottomInset>
      <AppHeader
        title={fieldId ? 'Edit Field' : 'Add Custom Field'}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <FieldTypeSelector value={fieldType} onChange={handleTypeChange} />

        <AppTextInput
          label="Field Label *"
          value={label}
          onChangeText={val => {
            setLabel(val);
            if (labelError) {
              setLabelError(null);
            }
          }}
          placeholder="e.g. Email, Username, IFSC, Password, Notes"
          error={labelError}
          maxLength={60}
          autoFocus={!fieldId}
        />

        <AppTextInput
          label="Value"
          value={value}
          onChangeText={setValue}
          placeholder={meta.placeholder}
          multiline={fieldType === 'multiline'}
          keyboardType={meta.keyboardType}
          autoCapitalize={meta.autoCapitalize}
          secureTextEntry={isPasswordType && !showPassword}
          rightElement={
            isPasswordType ? (
              <Pressable onPress={() => setShowPassword(s => !s)} hitSlop={8}>
                {showPassword ? (
                  <EyeOff size={18} color={theme.colors.textMuted} />
                ) : (
                  <Eye size={18} color={theme.colors.textMuted} />
                )}
              </Pressable>
            ) : undefined
          }
          helper={
            effectiveSensitive
              ? 'Stored encrypted using Android Keystore (AES-256-GCM) and excluded from search previews.'
              : undefined
          }
        />

        <View
          style={[
            styles.secRow,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.secLeft}>
            <View
              style={[
                styles.secIcon,
                { backgroundColor: theme.colors.warningSoft },
              ]}
            >
              <ShieldCheck size={18} color={theme.colors.warning} />
            </View>
            <View style={styles.secText}>
              <Text style={[styles.secTitle, { color: theme.colors.text }]}>
                Sensitive / Encrypted Field
              </Text>
              <Text style={[styles.secSub, { color: theme.colors.textMuted }]}>
                Mask by default & encrypt in local storage
              </Text>
            </View>
          </View>
          <Switch
            value={effectiveSensitive}
            disabled={isPasswordType}
            onValueChange={setIsSensitive}
            trackColor={{
              false: theme.colors.borderStrong,
              true: theme.colors.primary,
            }}
            thumbColor="#FFFFFF"
          />
        </View>

        <AppButton
          label={fieldId ? 'Save Changes' : 'Add Field'}
          onPress={handleSave}
          loading={saving}
          fullWidth
          style={styles.saveBtn}
        />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  secRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 18,
  },
  secLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
    gap: 12,
  },
  secIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secText: {
    flex: 1,
  },
  secTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  secSub: {
    fontSize: 12,
    marginTop: 1,
  },
  saveBtn: {
    marginTop: 4,
  },
});
