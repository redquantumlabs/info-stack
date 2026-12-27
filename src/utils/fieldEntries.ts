import { Field, FieldEntry, FieldType } from '../types';
import { StoredField } from '../storage/localStore';

export function getFieldEntries(field: Field): FieldEntry[] {
  if (field.entries && field.entries.length > 0) {
    return field.entries.map(entry => ({
      ...entry,
      isSensitive: entry.fieldType === 'password' ? true : entry.isSensitive,
      values:
        entry.values && entry.values.length > 0
          ? entry.values
          : [{ id: `${entry.id}_v0`, value: '' }],
    }));
  }
  return [
    {
      id: `${field.id}_e0`,
      label: field.label,
      fieldType: field.fieldType,
      isSensitive: field.fieldType === 'password' ? true : field.isSensitive,
      values: [{ id: `${field.id}_v0`, value: field.value }],
    },
  ];
}

export function getStoredFieldEntries(row: StoredField): FieldEntry[] {
  if (row.entries && row.entries.length > 0) {
    return row.entries.map(entry => ({
      ...entry,
      isSensitive: entry.fieldType === 'password' ? true : entry.isSensitive,
      values:
        entry.values && entry.values.length > 0
          ? entry.values
          : [{ id: `${entry.id}_v0`, value: '' }],
    }));
  }
  return [
    {
      id: `${row.id}_e0`,
      label: row.label,
      fieldType: row.field_type,
      isSensitive: row.field_type === 'password' ? true : row.is_sensitive === 1,
      values: [{ id: `${row.id}_v0`, value: row.value }],
    },
  ];
}

export function sanitizeFieldType(
  type: FieldType,
  validTypes: FieldType[],
): FieldType {
  return validTypes.includes(type) ? type : 'text';
}

export function getCardPrimaryDisplay(entries: FieldEntry[]): {
  label: string;
  value: string;
  fieldType: FieldType;
  isSensitive: boolean;
} {
  const first = entries[0];
  if (!first) {
    return {
      label: '',
      value: '',
      fieldType: 'text',
      isSensitive: false,
    };
  }
  return {
    label: first.label.trim(),
    value: first.values[0]?.value ?? '',
    fieldType: first.fieldType,
    isSensitive: first.fieldType === 'password' ? true : first.isSensitive,
  };
}
