import {
  loadDataSnapshot,
  mutateData,
  StoredCategory,
  StoredItem,
} from '../../storage/localStore';
import { Item, SortOption } from '../../types';
import { generateId } from '../../utils/id';
import { encryptFieldValue } from '../../services/encryption/encryptionService';

function sortItems(list: StoredItem[], sort: SortOption): StoredItem[] {
  const copy = [...list];
  switch (sort) {
    case 'name_asc':
      return copy.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      );
    case 'name_desc':
      return copy.sort((a, b) =>
        b.name.localeCompare(a.name, undefined, { sensitivity: 'base' }),
      );
    case 'created_desc':
      return copy.sort((a, b) => b.created_at - a.created_at);
    case 'updated_desc':
      return copy.sort((a, b) => b.updated_at - a.updated_at);
    case 'custom':
    default:
      return copy.sort(
        (a, b) => a.display_order - b.display_order || a.created_at - b.created_at,
      );
  }
}

function mapItem(
  row: StoredItem,
  fieldCount: number,
  category?: StoredCategory,
): Item {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description ?? null,
    icon: row.icon,
    isFavorite: row.is_favorite === 1,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    fieldCount,
    categoryName: category?.name,
    categoryColor: category?.color,
  };
}

export async function getItemsByCategory(
  categoryId: string,
  sort: SortOption = 'custom',
): Promise<Item[]> {
  const data = await loadDataSnapshot();
  const category = data.categories.find(c => c.id === categoryId);
  const fieldCounts = new Map<string, number>();
  for (const f of data.fields) {
    fieldCounts.set(f.item_id, (fieldCounts.get(f.item_id) ?? 0) + 1);
  }
  const filtered = data.items.filter(i => i.category_id === categoryId);
  return sortItems(filtered, sort).map(i =>
    mapItem(i, fieldCounts.get(i.id) ?? 0, category),
  );
}

export async function getItemById(id: string): Promise<Item | null> {
  const data = await loadDataSnapshot();
  const row = data.items.find(i => i.id === id);
  if (!row) {
    return null;
  }
  const category = data.categories.find(c => c.id === row.category_id);
  const fieldCount = data.fields.filter(f => f.item_id === id).length;
  return mapItem(row, fieldCount, category);
}

export async function getFavoriteItems(
  sort: SortOption = 'custom',
): Promise<Item[]> {
  const data = await loadDataSnapshot();
  const catMap = new Map(data.categories.map(c => [c.id, c]));
  const fieldCounts = new Map<string, number>();
  for (const f of data.fields) {
    fieldCounts.set(f.item_id, (fieldCounts.get(f.item_id) ?? 0) + 1);
  }
  const favs = data.items.filter(i => i.is_favorite === 1);
  return sortItems(favs, sort).map(i =>
    mapItem(i, fieldCounts.get(i.id) ?? 0, catMap.get(i.category_id)),
  );
}

export async function createItem(input: {
  categoryId: string;
  name: string;
  description?: string | null;
  icon: string;
  isFavorite?: boolean;
}): Promise<Item> {
  const id = await generateId('itm');
  const now = Date.now();
  return mutateData(draft => {
    const category = draft.categories.find(c => c.id === input.categoryId);
    const maxOrder = draft.items
      .filter(i => i.category_id === input.categoryId)
      .reduce((max, i) => Math.max(max, i.display_order), -1);
    const record: StoredItem = {
      id,
      category_id: input.categoryId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      icon: input.icon,
      is_favorite: input.isFavorite ? 1 : 0,
      display_order: maxOrder + 1,
      created_at: now,
      updated_at: now,
    };
    draft.items.push(record);
    if (category) {
      category.updated_at = now;
    }
    return mapItem(record, 0, category);
  });
}

export async function updateItem(
  id: string,
  updates: {
    categoryId?: string;
    name?: string;
    description?: string | null;
    icon?: string;
    isFavorite?: boolean;
  },
): Promise<void> {
  await mutateData(draft => {
    const target = draft.items.find(i => i.id === id);
    if (!target) {
      return;
    }
    if (updates.categoryId !== undefined) {
      target.category_id = updates.categoryId;
    }
    if (updates.name !== undefined) {
      target.name = updates.name.trim();
    }
    if (updates.description !== undefined) {
      target.description = updates.description?.trim() || null;
    }
    if (updates.icon !== undefined) {
      target.icon = updates.icon;
    }
    if (updates.isFavorite !== undefined) {
      target.is_favorite = updates.isFavorite ? 1 : 0;
    }
    target.updated_at = Date.now();
  });
}

export async function deleteItem(id: string): Promise<void> {
  await mutateData(draft => {
    draft.items = draft.items.filter(i => i.id !== id);
    draft.fields = draft.fields.filter(f => f.item_id !== id);
  });
}

export async function duplicateItem(id: string): Promise<Item | null> {
  const newItemId = await generateId('itm');
  const now = Date.now();
  return mutateData(async draft => {
    const source = draft.items.find(i => i.id === id);
    if (!source) {
      return null;
    }
    const category = draft.categories.find(c => c.id === source.category_id);
    const maxOrder = draft.items
      .filter(i => i.category_id === source.category_id)
      .reduce((max, i) => Math.max(max, i.display_order), -1);
    const copyItem: StoredItem = {
      id: newItemId,
      category_id: source.category_id,
      name: `${source.name} (Copy)`,
      description: source.description,
      icon: source.icon,
      is_favorite: 0,
      display_order: maxOrder + 1,
      created_at: now,
      updated_at: now,
    };
    draft.items.push(copyItem);

    const sourceFields = draft.fields
      .filter(f => f.item_id === id)
      .sort((a, b) => a.display_order - b.display_order);

    for (let i = 0; i < sourceFields.length; i++) {
      const f = sourceFields[i];
      const newFieldId = await generateId('fld');
      const isSensitive = f.is_sensitive === 1 || f.field_type === 'password';
      // Keep encrypted ciphertext intact or re-encrypt plain strings safely
      const value =
        isSensitive && f.value && !f.value.startsWith('v1:')
          ? await encryptFieldValue(f.value)
          : f.value;

      let clonedEntries;
      if (f.entries && f.entries.length > 0) {
        clonedEntries = [];
        for (const entry of f.entries) {
          const entrySensitive =
            entry.isSensitive || entry.fieldType === 'password';
          const newEntryId = await generateId('ent');
          const clonedValues = [];
          for (const v of entry.values) {
            const newValId = await generateId('val');
            const valStr =
              entrySensitive && v.value && !v.value.startsWith('v1:')
                ? await encryptFieldValue(v.value)
                : v.value;
            clonedValues.push({ id: newValId, value: valStr });
          }
          clonedEntries.push({
            id: newEntryId,
            label: entry.label,
            fieldType: entry.fieldType,
            isSensitive: entrySensitive,
            values: clonedValues,
          });
        }
      }

      draft.fields.push({
        id: newFieldId,
        item_id: newItemId,
        card_title: f.card_title ?? null,
        label: f.label,
        value,
        field_type: f.field_type,
        is_sensitive: isSensitive ? 1 : 0,
        entries: clonedEntries,
        display_order: i,
        created_at: now,
        updated_at: now,
      });
    }

    if (category) {
      category.updated_at = now;
    }
    return mapItem(copyItem, sourceFields.length, category);
  });
}

export async function reorderItems(orderedIds: string[]): Promise<void> {
  const now = Date.now();
  const orderMap = new Map(orderedIds.map((id, index) => [id, index]));
  await mutateData(draft => {
    for (const item of draft.items) {
      const idx = orderMap.get(item.id);
      if (idx !== undefined) {
        item.display_order = idx;
        item.updated_at = now;
      }
    }
  });
}
