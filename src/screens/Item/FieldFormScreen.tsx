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
import {
  Eye,
  EyeOff,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react-native';
import { FieldEntry, FieldType, RootStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { getFieldById } from '../../database/repositories/fieldRepository';
import { getFieldEntries } from '../../utils/fieldEntries';
import { getFieldTypeMeta } from '../../utils/format';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppHeader } from '../../components/common/AppHeader';
import { AppTextInput } from '../../components/inputs/AppTextInput';
import { FieldTypeSelector } from '../../components/inputs/FieldTypeSelector';
import { AppButton } from '../../components/common/AppButton';

type Nav = NativeStackNavigationProp<RootStackParamList, 'FieldForm'>;
type Route = RouteProp<RootStackParamList, 'FieldForm'>;

let localSeq = 1;
function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${localSeq++}`;
}

function createEmptyEntry(): FieldEntry {
  return {
    id: makeLocalId('ent'),
    label: '',
    fieldType: 'text',
    isSensitive: false,
    values: [{ id: makeLocalId('val'), value: '' }],
  };
}

export function FieldFormScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { itemId, categoryId, fieldId } = route.params;

  const createField = useInfoStackStore(state => state.createField);
  const updateField = useInfoStackStore(state => state.updateField);

  const [cardTitle, setCardTitle] = useState('');
  const [entries, setEntries] = useState<FieldEntry[]>([createEmptyEntry()]);
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!fieldId) {
      return;
    }
    getFieldById(fieldId)
      .then(field => {
        if (field) {
          setCardTitle(field.cardTitle ?? '');
          setEntries(getFieldEntries(field));
        }
      })
      .catch(() => {});
  }, [fieldId]);

  const updateEntry = (
    entryId: string,
    updater: (entry: FieldEntry) => FieldEntry,
  ) => {
    setEntries(prev =>
      prev.map(entry => (entry.id === entryId ? updater(entry) : entry)),
    );
  };

  const handleAddEntry = () => {
    setEntries(prev => [...prev, createEmptyEntry()]);
  };

  const handleRemoveEntry = (entryId: string) => {
    setEntries(prev =>
      prev.length > 1 ? prev.filter(e => e.id !== entryId) : prev,
    );
    setErrors(prev => {
      const next = { ...prev };
      delete next[entryId];
      return next;
    });
  };

  const handleAddValue = (entryId: string) => {
    updateEntry(entryId, entry => ({
      ...entry,
      values: [...entry.values, { id: makeLocalId('val'), value: '' }],
    }));
  };

  const handleRemoveValue = (entryId: string, valueId: string) => {
    updateEntry(entryId, entry => ({
      ...entry,
      values:
        entry.values.length > 1
          ? entry.values.filter(v => v.id !== valueId)
          : entry.values,
    }));
  };

  const handleValueChange = (
    entryId: string,
    valueId: string,
    text: string,
  ) => {
    updateEntry(entryId, entry => ({
      ...entry,
      values: entry.values.map(v =>
        v.id === valueId ? { ...v, value: text } : v,
      ),
    }));
  };

  const handleTypeChange = (entryId: string, nextType: FieldType) => {
    updateEntry(entryId, entry => ({
      ...entry,
      fieldType: nextType,
      isSensitive: nextType === 'password' ? true : entry.isSensitive,
    }));
  };

  const toggleReveal = (valueId: string) => {
    setRevealedMap(prev => ({ ...prev, [valueId]: !prev[valueId] }));
  };

  const handleSave = async () => {
    if (saving) {
      return;
    }

    const nextErrors: Record<string, string> = {};
    for (const entry of entries) {
      if (!entry.label.trim()) {
        nextErrors[entry.id] = 'Field label is required.';
      }
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError('Please enter a label for every field.');
      return;
    }

    setErrors({});
    setFormError(null);
    setSaving(true);

    const normalized: FieldEntry[] = entries.map(entry => ({
      ...entry,
      label: entry.label.trim(),
      isSensitive:
        entry.fieldType === 'password' ? true : Boolean(entry.isSensitive),
    }));
    const first = normalized[0];
    const cleanCardTitle = cardTitle.trim() || null;

    try {
      if (fieldId) {
        await updateField(fieldId, {
          cardTitle: cleanCardTitle,
          label: first.label,
          value: first.values[0]?.value ?? '',
          fieldType: first.fieldType,
          isSensitive: normalized.some(e => e.isSensitive),
          entries: normalized,
        });
      } else {
        await createField({
          itemId: itemId ?? '',
          categoryId: itemId ? null : categoryId ?? null,
          cardTitle: cleanCardTitle,
          label: first.label,
          value: first.values[0]?.value ?? '',
          fieldType: first.fieldType,
          isSensitive: normalized.some(e => e.isSensitive),
          entries: normalized,
        });
      }
      navigation.goBack();
    } catch {
      setFormError('Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const isMultiField = entries.length > 1;
  const saveLabel = fieldId
    ? 'Save Changes'
    : isMultiField
      ? `Save Card (${entries.length} Fields)`
      : 'Add Field';

  return (
    <ScreenContainer withBottomInset>
      <AppHeader
        title={fieldId ? 'Edit Field Card' : 'Add Custom Field'}
        subtitle={
          isMultiField ? `${entries.length} fields in one card` : undefined
        }
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <AppTextInput
          label="Card Title (optional)"
          value={cardTitle}
          onChangeText={setCardTitle}
          placeholder="Card Title"
          maxLength={60}
        />

        {entries.map((entry, idx) => {
          const meta = getFieldTypeMeta(entry.fieldType);
          const isPasswordType = entry.fieldType === 'password';
          const effectiveSensitive = isPasswordType || entry.isSensitive;

          return (
            <View
              key={entry.id}
              style={[
                styles.entryCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: errors[entry.id]
                    ? theme.colors.danger
                    : theme.colors.border,
                },
              ]}
            >
              <View style={styles.entryHeader}>
                <Text
                  style={[styles.entryBadge, { color: theme.colors.primary }]}
                >
                  {`Field ${idx + 1}`}
                </Text>
                {entries.length > 1 ? (
                  <Pressable
                    onPress={() => handleRemoveEntry(entry.id)}
                    hitSlop={8}
                    style={[
                      styles.removeEntryBtn,
                      { backgroundColor: theme.colors.dangerSoft },
                    ]}
                  >
                    <Trash2 size={14} color={theme.colors.danger} />
                    <Text
                      style={[
                        styles.removeEntryText,
                        { color: theme.colors.danger },
                      ]}
                    >
                      Remove
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <FieldTypeSelector
                value={entry.fieldType}
                onChange={nextType => handleTypeChange(entry.id, nextType)}
              />

              <AppTextInput
                label="Field Label *"
                value={entry.label}
                onChangeText={val => {
                  updateEntry(entry.id, cur => ({ ...cur, label: val }));
                  if (errors[entry.id]) {
                    setErrors(prev => {
                      const next = { ...prev };
                      delete next[entry.id];
                      return next;
                    });
                  }
                }}
                placeholder="Field Label"
                error={errors[entry.id] ?? null}
                maxLength={60}
                autoFocus={!fieldId && idx === 0 && entries.length === 1}
              />

              {entry.values.map((valObj, vIdx) => {
                const isRevealed = Boolean(revealedMap[valObj.id]);
                const valLabel =
                  entry.values.length > 1 ? `Value ${vIdx + 1}` : 'Value';

                return (
                  <View key={valObj.id} style={styles.valueRowWrap}>
                    <View style={styles.valueInputFlex}>
                      <AppTextInput
                        label={valLabel}
                        value={valObj.value}
                        onChangeText={text =>
                          handleValueChange(entry.id, valObj.id, text)
                        }
                        placeholder={meta.placeholder}
                        multiline={entry.fieldType === 'multiline'}
                        keyboardType={meta.keyboardType}
                        autoCapitalize={meta.autoCapitalize}
                        secureTextEntry={isPasswordType && !isRevealed}
                        rightElement={
                          isPasswordType || entry.values.length > 1 ? (
                            <View style={styles.rightIcons}>
                              {isPasswordType ? (
                                <Pressable
                                  onPress={() => toggleReveal(valObj.id)}
                                  hitSlop={8}
                                >
                                  {isRevealed ? (
                                    <EyeOff
                                      size={18}
                                      color={theme.colors.textMuted}
                                    />
                                  ) : (
                                    <Eye
                                      size={18}
                                      color={theme.colors.textMuted}
                                    />
                                  )}
                                </Pressable>
                              ) : null}
                              {entry.values.length > 1 ? (
                                <Pressable
                                  onPress={() =>
                                    handleRemoveValue(entry.id, valObj.id)
                                  }
                                  hitSlop={8}
                                >
                                  <X size={18} color={theme.colors.danger} />
                                </Pressable>
                              ) : null}
                            </View>
                          ) : undefined
                        }
                        helper={
                          effectiveSensitive && vIdx === entry.values.length - 1
                            ? 'Encrypted with Android Keystore (AES-256-GCM).'
                            : undefined
                        }
                      />
                    </View>
                  </View>
                );
              })}

              <Pressable
                onPress={() => handleAddValue(entry.id)}
                style={[
                  styles.addValueBtn,
                  {
                    backgroundColor: theme.colors.primarySoft,
                    borderColor: `${theme.colors.primary}40`,
                  },
                ]}
              >
                <Plus size={15} color={theme.colors.primary} />
                <Text
                  style={[
                    styles.addValueText,
                    { color: theme.colors.primary },
                  ]}
                >
                  Add Value
                </Text>
              </Pressable>

              <View
                style={[
                  styles.secRow,
                  {
                    backgroundColor: theme.colors.surfaceAlt,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <View style={styles.secLeft}>
                  <ShieldCheck size={17} color={theme.colors.warning} />
                  <Text
                    style={[styles.secTitle, { color: theme.colors.text }]}
                  >
                    Sensitive / Encrypted
                  </Text>
                </View>
                <Switch
                  value={effectiveSensitive}
                  disabled={isPasswordType}
                  onValueChange={val =>
                    updateEntry(entry.id, cur => ({ ...cur, isSensitive: val }))
                  }
                  trackColor={{
                    false: theme.colors.borderStrong,
                    true: theme.colors.primary,
                  }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>
          );
        })}

        <Pressable
          onPress={handleAddEntry}
          style={[
            styles.addFieldBtn,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.primary,
            },
          ]}
        >
          <Plus size={18} color={theme.colors.primary} />
          <Text style={[styles.addFieldText, { color: theme.colors.primary }]}>
            Add Another Field to This Card
          </Text>
        </Pressable>

        {formError ? (
          <Text style={[styles.formError, { color: theme.colors.danger }]}>
            {formError}
          </Text>
        ) : null}

        <AppButton
          label={saveLabel}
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
    padding: 16,
    paddingBottom: 42,
  },
  entryCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  entryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  entryBadge: {
    fontSize: 12.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  removeEntryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  removeEntryText: {
    fontSize: 12,
    fontWeight: '700',
  },
  valueRowWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  valueInputFlex: {
    flex: 1,
  },
  rightIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addValueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 12,
  },
  addValueText: {
    fontSize: 13,
    fontWeight: '700',
  },
  secRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
  },
  secLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  secTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  addFieldBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    marginBottom: 16,
  },
  addFieldText: {
    fontSize: 14,
    fontWeight: '700',
  },
  formError: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 10,
  },
  saveBtn: {
    marginTop: 2,
  },
});
