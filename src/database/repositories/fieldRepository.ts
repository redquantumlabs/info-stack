import {
  loadDataSnapshot,
  mutateData,
  StoredField,
} from '../../storage/localStore';
import { Field, FieldType } from '../../types';
import { generateId } from '../../utils/id';
import {
  decryptFieldValue,
  encryptFieldValue,
} from '../../services/encryption/encryptionService';

async function mapFieldDecrypted(row: StoredField): Promise<Field> {
  const isSensitive = row.is_sensitive === 1 || row.field_type === 'password';
  let value = row.value;
  if (isSensitive && value) {
    try {
      value = await decryptFieldValue(value);
    } catch {
      value = '';
    }
  }
  return {
    id: row.id,
    itemId: row.item_id,
    label: row.label,
    value,
    fieldType: row.field_type,
    isSensitive,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getFieldsByItemId(itemId: string): Promise<Field[]> {
  const data = await loadDataSnapshot();
  const rows = data.fields
    .filter(f => f.item_id === itemId)
    .sort(
      (a, b) => a.display_order - b.display_order || a.created_at - b.created_at,
    );
  return Promise.all(rows.map(mapFieldDecrypted));
}

export async function getFieldById(id: string): Promise<Field | null> {
  const data = await loadDataSnapshot();
  const row = data.fields.find(f => f.id === id);
  if (!row) {
    return null;
  }
  return mapFieldDecrypted(row);
}

export async function createField(input: {
  itemId: string;
  label: string;
  value: string;
  fieldType: FieldType;
  isSensitive?: boolean;
}): Promise<Field> {
  const id = await generateId('fld');
  const now = Date.now();
  const isSensitive =
    input.fieldType === 'password' ? true : Boolean(input.isSensitive);
  const storedValue = isSensitive
    ? await encryptFieldValue(input.value)
    : input.value;

  return mutateData(draft => {
    const maxOrder = draft.fields
      .filter(f => f.item_id === input.itemId)
      .reduce((max, f) => Math.max(max, f.display_order), -1);
    const record: StoredField = {
      id,
      item_id: input.itemId,
      label: input.label.trim(),
      value: storedValue,
      field_type: input.fieldType,
      is_sensitive: isSensitive ? 1 : 0,
      display_order: maxOrder + 1,
      created_at: now,
      updated_at: now,
    };
    draft.fields.push(record);
    const item = draft.items.find(i => i.id === input.itemId);
    if (item) {
      item.updated_at = now;
    }
    return {
      id,
      itemId: input.itemId,
      label: record.label,
      value: input.value,
      fieldType: input.fieldType,
      isSensitive,
      displayOrder: record.display_order,
      createdAt: now,
      updatedAt: now,
    };
  });
}

export async function updateField(
  id: string,
  updates: {
    label: string;
    value: string;
    fieldType: FieldType;
    isSensitive?: boolean;
  },
): Promise<void> {
  const isSensitive =
    updates.fieldType === 'password' ? true : Boolean(updates.isSensitive);
  const storedValue = isSensitive
    ? await encryptFieldValue(updates.value)
    : updates.value;
  const now = Date.now();

  await mutateData(draft => {
    const target = draft.fields.find(f => f.id === id);
    if (!target) {
      return;
    }
    target.label = updates.label.trim();
    target.value = storedValue;
    target.field_type = updates.fieldType;
    target.is_sensitive = isSensitive ? 1 : 0;
    target.updated_at = now;

    const item = draft.items.find(i => i.id === target.item_id);
    if (item) {
      item.updated_at = now;
    }
  });
}

export async function deleteField(id: string): Promise<void> {
  const now = Date.now();
  await mutateData(draft => {
    const target = draft.fields.find(f => f.id === id);
    if (!target) {
      return;
    }
    draft.fields = draft.fields.filter(f => f.id !== id);
    const item = draft.items.find(i => i.id === target.item_id);
    if (item) {
      item.updated_at = now;
    }
  });
}

export async function duplicateField(id: string): Promise<Field | null> {
  const source = await getFieldById(id);
  if (!source) {
    return null;
  }
  return createField({
    itemId: source.itemId,
    label: `${source.label} (Copy)`,
    value: source.value,
    fieldType: source.fieldType,
    isSensitive: source.isSensitive,
  });
}

export async function reorderFields(
  itemId: string,
  orderedIds: string[],
): Promise<void> {
  const now = Date.now();
  const orderMap = new Map(orderedIds.map((id, index) => [id, index]));
  await mutateData(draft => {
    for (const field of draft.fields) {
      const idx = orderMap.get(field.id);
      if (idx !== undefined) {
        field.display_order = idx;
        field.updated_at = now;
      }
    }
    const item = draft.items.find(i => i.id === itemId);
    if (item) {
      item.updated_at = now;
    }
  });
}
