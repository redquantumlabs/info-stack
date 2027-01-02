import {
  loadDataSnapshot,
  mutateData,
  StoredField,
} from '../../storage/localStore';
import { Field, FieldEntry, FieldType } from '../../types';
import { generateId } from '../../utils/id';
import {
  decryptFieldValue,
  encryptFieldValue,
} from '../../services/encryption/encryptionService';
import {
  getCardPrimaryDisplay,
  getStoredFieldEntries,
} from '../../utils/fieldEntries';

async function encryptEntries(entries: FieldEntry[]): Promise<FieldEntry[]> {
  const out: FieldEntry[] = [];
  for (const entry of entries) {
    const isSensitive =
      entry.fieldType === 'password' ? true : Boolean(entry.isSensitive);
    const encValues = [];
    for (const v of entry.values) {
      const storedVal =
        isSensitive && v.value ? await encryptFieldValue(v.value) : v.value;
      encValues.push({ id: v.id, value: storedVal });
    }
    out.push({
      id: entry.id,
      label: entry.label.trim(),
      fieldType: entry.fieldType,
      isSensitive,
      values:
        encValues.length > 0 ? encValues : [{ id: `${entry.id}_v0`, value: '' }],
    });
  }
  return out;
}

async function decryptEntries(entries: FieldEntry[]): Promise<FieldEntry[]> {
  const out: FieldEntry[] = [];
  for (const entry of entries) {
    const isSensitive =
      entry.fieldType === 'password' ? true : Boolean(entry.isSensitive);
    const decValues = [];
    for (const v of entry.values) {
      let plain = v.value;
      if (isSensitive && plain) {
        try {
          plain = await decryptFieldValue(plain);
        } catch {
          plain = '';
        }
      }
      decValues.push({ id: v.id, value: plain });
    }
    out.push({
      id: entry.id,
      label: entry.label,
      fieldType: entry.fieldType,
      isSensitive,
      values: decValues,
    });
  }
  return out;
}

async function mapFieldDecrypted(row: StoredField): Promise<Field> {
  const rawEntries = getStoredFieldEntries(row);
  const decryptedEntries = await decryptEntries(rawEntries);
  const primary = getCardPrimaryDisplay(decryptedEntries);

  return {
    id: row.id,
    itemId: row.item_id,
    categoryId: row.category_id ?? null,
    cardTitle: row.card_title ?? null,
    label: primary.label,
    value: primary.value,
    fieldType: primary.fieldType,
    isSensitive: decryptedEntries.some(e => e.isSensitive),
    entries: decryptedEntries,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildNormalizedEntries(input: {
  id: string;
  label: string;
  value: string;
  fieldType: FieldType;
  isSensitive?: boolean;
  entries?: FieldEntry[];
}): FieldEntry[] {
  if (input.entries && input.entries.length > 0) {
    return input.entries.map((entry, idx) => ({
      id: entry.id || `${input.id}_e${idx}`,
      label: entry.label.trim(),
      fieldType: entry.fieldType,
      isSensitive:
        entry.fieldType === 'password' ? true : Boolean(entry.isSensitive),
      values:
        entry.values && entry.values.length > 0
          ? entry.values.map((v, vIdx) => ({
              id: v.id || `${input.id}_e${idx}_v${vIdx}`,
              value: v.value,
            }))
          : [{ id: `${input.id}_e${idx}_v0`, value: '' }],
    }));
  }
  return [
    {
      id: `${input.id}_e0`,
      label: input.label.trim(),
      fieldType: input.fieldType,
      isSensitive:
        input.fieldType === 'password' ? true : Boolean(input.isSensitive),
      values: [{ id: `${input.id}_v0`, value: input.value }],
    },
  ];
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

export async function getFieldsByCategoryId(
  categoryId: string,
): Promise<Field[]> {
  const data = await loadDataSnapshot();
  const rows = data.fields
    .filter(f => f.category_id === categoryId && !f.item_id)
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
  itemId?: string;
  categoryId?: string | null;
  cardTitle?: string | null;
  label: string;
  value: string;
  fieldType: FieldType;
  isSensitive?: boolean;
  entries?: FieldEntry[];
}): Promise<Field> {
  const id = await generateId('fld');
  const now = Date.now();
  const itemId = input.itemId ?? '';
  const categoryId = itemId ? null : input.categoryId ?? null;
  const plainEntries = buildNormalizedEntries({ id, ...input });
  const encryptedEntries = await encryptEntries(plainEntries);
  const storedPrimary = getCardPrimaryDisplay(encryptedEntries);
  const plainPrimary = getCardPrimaryDisplay(plainEntries);
  const anySensitive = plainEntries.some(e => e.isSensitive);
  const trimmedCardTitle = input.cardTitle?.trim() || null;

  return mutateData(draft => {
    const siblings = itemId
      ? draft.fields.filter(f => f.item_id === itemId)
      : draft.fields.filter(f => f.category_id === categoryId && !f.item_id);
    const maxOrder = siblings.reduce(
      (max, f) => Math.max(max, f.display_order),
      -1,
    );

    const record: StoredField = {
      id,
      item_id: itemId,
      category_id: categoryId,
      card_title: trimmedCardTitle,
      label: storedPrimary.label,
      value: storedPrimary.value,
      field_type: storedPrimary.fieldType,
      is_sensitive: anySensitive ? 1 : 0,
      entries: encryptedEntries,
      display_order: maxOrder + 1,
      created_at: now,
      updated_at: now,
    };
    draft.fields.push(record);
    if (itemId) {
      const item = draft.items.find(i => i.id === itemId);
      if (item) {
        item.updated_at = now;
      }
    } else if (categoryId) {
      const cat = draft.categories.find(c => c.id === categoryId);
      if (cat) {
        cat.updated_at = now;
      }
    }
    return {
      id,
      itemId,
      categoryId,
      cardTitle: trimmedCardTitle,
      label: plainPrimary.label,
      value: plainPrimary.value,
      fieldType: plainPrimary.fieldType,
      isSensitive: anySensitive,
      entries: plainEntries,
      displayOrder: record.display_order,
      createdAt: now,
      updatedAt: now,
    };
  });
}

export async function updateField(
  id: string,
  updates: {
    cardTitle?: string | null;
    label: string;
    value: string;
    fieldType: FieldType;
    isSensitive?: boolean;
    entries?: FieldEntry[];
  },
): Promise<void> {
  const plainEntries = buildNormalizedEntries({ id, ...updates });
  const encryptedEntries = await encryptEntries(plainEntries);
  const storedPrimary = getCardPrimaryDisplay(encryptedEntries);
  const anySensitive = plainEntries.some(e => e.isSensitive);
  const trimmedCardTitle =
    updates.cardTitle !== undefined ? updates.cardTitle?.trim() || null : undefined;
  const now = Date.now();

  await mutateData(draft => {
    const target = draft.fields.find(f => f.id === id);
    if (!target) {
      return;
    }
    if (trimmedCardTitle !== undefined) {
      target.card_title = trimmedCardTitle;
    }
    target.label = storedPrimary.label;
    target.value = storedPrimary.value;
    target.field_type = storedPrimary.fieldType;
    target.is_sensitive = anySensitive ? 1 : 0;
    target.entries = encryptedEntries;
    target.updated_at = now;

    if (target.item_id) {
      const item = draft.items.find(i => i.id === target.item_id);
      if (item) {
        item.updated_at = now;
      }
    } else if (target.category_id) {
      const cat = draft.categories.find(c => c.id === target.category_id);
      if (cat) {
        cat.updated_at = now;
      }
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
    if (target.item_id) {
      const item = draft.items.find(i => i.id === target.item_id);
      if (item) {
        item.updated_at = now;
      }
    } else if (target.category_id) {
      const cat = draft.categories.find(c => c.id === target.category_id);
      if (cat) {
        cat.updated_at = now;
      }
    }
  });
}

export async function duplicateField(id: string): Promise<Field | null> {
  const source = await getFieldById(id);
  if (!source) {
    return null;
  }
  const clonedEntries: FieldEntry[] = [];
  for (const e of source.entries ?? []) {
    const newEntryId = await generateId('ent');
    const newValues = [];
    for (const v of e.values) {
      const newValId = await generateId('val');
      newValues.push({ id: newValId, value: v.value });
    }
    clonedEntries.push({
      id: newEntryId,
      label: e.label,
      fieldType: e.fieldType,
      isSensitive: e.isSensitive,
      values: newValues,
    });
  }

  return createField({
    itemId: source.itemId,
    categoryId: source.categoryId,
    cardTitle: source.cardTitle ? `${source.cardTitle} (Copy)` : null,
    label: clonedEntries.length > 1 ? source.label : `${source.label} (Copy)`,
    value: source.value,
    fieldType: source.fieldType,
    isSensitive: source.isSensitive,
    entries:
      clonedEntries.length > 1
        ? clonedEntries
        : clonedEntries.map(e => ({ ...e, label: `${e.label} (Copy)` })),
  });
}

export async function moveField(
  fieldId: string,
  destination: { categoryId?: string | null; itemId?: string | null },
): Promise<void> {
  const now = Date.now();
  const nextItemId = destination.itemId ? destination.itemId : '';
  const nextCategoryId = nextItemId ? null : destination.categoryId ?? null;

  await mutateData(draft => {
    const target = draft.fields.find(f => f.id === fieldId);
    if (!target) {
      return;
    }

    if (nextItemId) {
      if (!draft.items.some(i => i.id === nextItemId)) {
        throw new Error('Destination item was not found.');
      }
    } else if (
      !nextCategoryId ||
      !draft.categories.some(c => c.id === nextCategoryId)
    ) {
      throw new Error('Destination category was not found.');
    }

    const oldItemId = target.item_id;
    const oldCategoryId = target.category_id ?? null;

    const siblings = nextItemId
      ? draft.fields.filter(f => f.id !== fieldId && f.item_id === nextItemId)
      : draft.fields.filter(
          f =>
            f.id !== fieldId &&
            f.category_id === nextCategoryId &&
            !f.item_id,
        );
    const maxOrder = siblings.reduce(
      (max, f) => Math.max(max, f.display_order),
      -1,
    );

    target.item_id = nextItemId;
    target.category_id = nextCategoryId;
    target.display_order = maxOrder + 1;
    target.updated_at = now;

    if (oldItemId) {
      const oldItem = draft.items.find(i => i.id === oldItemId);
      if (oldItem) {
        oldItem.updated_at = now;
      }
    } else if (oldCategoryId) {
      const oldCat = draft.categories.find(c => c.id === oldCategoryId);
      if (oldCat) {
        oldCat.updated_at = now;
      }
    }

    if (nextItemId) {
      const newItem = draft.items.find(i => i.id === nextItemId);
      if (newItem) {
        newItem.updated_at = now;
      }
    } else if (nextCategoryId) {
      const newCat = draft.categories.find(c => c.id === nextCategoryId);
      if (newCat) {
        newCat.updated_at = now;
      }
    }
  });
}

export async function reorderFields(
  owner: { itemId?: string; categoryId?: string },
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
    if (owner.itemId) {
      const item = draft.items.find(i => i.id === owner.itemId);
      if (item) {
        item.updated_at = now;
      }
    } else if (owner.categoryId) {
      const cat = draft.categories.find(c => c.id === owner.categoryId);
      if (cat) {
        cat.updated_at = now;
      }
    }
  });
}
