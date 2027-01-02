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
  childItemCount: number,
  category?: StoredCategory,
  parentItemName?: string,
): Item {
  return {
    id: row.id,
    categoryId: row.category_id,
    parentItemId: row.parent_item_id ?? null,
    name: row.name,
    description: row.description ?? null,
    icon: row.icon,
    isFavorite: row.is_favorite === 1,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    fieldCount,
    childItemCount,
    categoryName: category?.name,
    categoryColor: category?.color,
    parentItemName,
  };
}

function buildCounts(
  fields: Array<{ item_id: string }>,
  items: StoredItem[],
) {
  const fieldCounts = new Map<string, number>();
  for (const f of fields) {
    if (f.item_id) {
      fieldCounts.set(f.item_id, (fieldCounts.get(f.item_id) ?? 0) + 1);
    }
  }
  const childCounts = new Map<string, number>();
  for (const i of items) {
    if (i.parent_item_id) {
      childCounts.set(
        i.parent_item_id,
        (childCounts.get(i.parent_item_id) ?? 0) + 1,
      );
    }
  }
  return { fieldCounts, childCounts };
}

/**
 * Returns top-level child items inside a Category (items with no parentItemId).
 */
export async function getItemsByCategory(
  categoryId: string,
  sort: SortOption = 'custom',
): Promise<Item[]> {
  const data = await loadDataSnapshot();
  const category = data.categories.find(c => c.id === categoryId);
  const { fieldCounts, childCounts } = buildCounts(data.fields, data.items);
  const filtered = data.items.filter(
    i => i.category_id === categoryId && !i.parent_item_id,
  );
  return sortItems(filtered, sort).map(i =>
    mapItem(i, fieldCounts.get(i.id) ?? 0, childCounts.get(i.id) ?? 0, category),
  );
}

/**
 * Returns direct nested child items inside a parent Item.
 */
export async function getChildItems(
  parentItemId: string,
  sort: SortOption = 'custom',
): Promise<Item[]> {
  const data = await loadDataSnapshot();
  const parent = data.items.find(i => i.id === parentItemId);
  const category = parent
    ? data.categories.find(c => c.id === parent.category_id)
    : undefined;
  const { fieldCounts, childCounts } = buildCounts(data.fields, data.items);
  const filtered = data.items.filter(i => i.parent_item_id === parentItemId);
  return sortItems(filtered, sort).map(i =>
    mapItem(
      i,
      fieldCounts.get(i.id) ?? 0,
      childCounts.get(i.id) ?? 0,
      category,
      parent?.name,
    ),
  );
}

/**
 * Builds the full breadcrumb string from Category down to this item's parent.
 */
export async function getItemBreadcrumb(itemId: string): Promise<string> {
  const data = await loadDataSnapshot();
  const itemMap = new Map(data.items.map(i => [i.id, i]));
  const catMap = new Map(data.categories.map(c => [c.id, c]));
  const current = itemMap.get(itemId);
  if (!current) {
    return '';
  }

  const ancestors: string[] = [];
  const visited = new Set<string>([current.id]);
  let cursor = current.parent_item_id ? itemMap.get(current.parent_item_id) : undefined;
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    ancestors.unshift(cursor.name);
    cursor = cursor.parent_item_id ? itemMap.get(cursor.parent_item_id) : undefined;
  }

  const catName = catMap.get(current.category_id)?.name;
  if (catName) {
    ancestors.unshift(catName);
  }
  return ancestors.join('  ›  ');
}

export async function getItemById(id: string): Promise<Item | null> {
  const data = await loadDataSnapshot();
  const row = data.items.find(i => i.id === id);
  if (!row) {
    return null;
  }
  const category = data.categories.find(c => c.id === row.category_id);
  const parent = row.parent_item_id
    ? data.items.find(i => i.id === row.parent_item_id)
    : undefined;
  const fieldCount = data.fields.filter(f => f.item_id === id).length;
  const childItemCount = data.items.filter(i => i.parent_item_id === id).length;
  return mapItem(row, fieldCount, childItemCount, category, parent?.name);
}

export async function getFavoriteItems(
  sort: SortOption = 'custom',
): Promise<Item[]> {
  const data = await loadDataSnapshot();
  const catMap = new Map(data.categories.map(c => [c.id, c]));
  const itemMap = new Map(data.items.map(i => [i.id, i]));
  const { fieldCounts, childCounts } = buildCounts(data.fields, data.items);
  const favs = data.items.filter(i => i.is_favorite === 1);
  return sortItems(favs, sort).map(i =>
    mapItem(
      i,
      fieldCounts.get(i.id) ?? 0,
      childCounts.get(i.id) ?? 0,
      catMap.get(i.category_id),
      i.parent_item_id ? itemMap.get(i.parent_item_id)?.name : undefined,
    ),
  );
}

export async function createItem(input: {
  categoryId: string;
  parentItemId?: string | null;
  name: string;
  description?: string | null;
  icon: string;
  isFavorite?: boolean;
}): Promise<Item> {
  const id = await generateId('itm');
  const now = Date.now();
  const parentId = input.parentItemId ?? null;
  return mutateData(draft => {
    const category = draft.categories.find(c => c.id === input.categoryId);
    const parent = parentId
      ? draft.items.find(i => i.id === parentId)
      : undefined;
    const maxOrder = draft.items
      .filter(
        i =>
          i.category_id === input.categoryId &&
          (i.parent_item_id ?? null) === parentId,
      )
      .reduce((max, i) => Math.max(max, i.display_order), -1);
    const record: StoredItem = {
      id,
      category_id: input.categoryId,
      parent_item_id: parentId,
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
    if (parent) {
      parent.updated_at = now;
    }
    return mapItem(record, 0, 0, category, parent?.name);
  });
}

export async function updateItem(
  id: string,
  updates: {
    categoryId?: string;
    parentItemId?: string | null;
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
    if (updates.parentItemId !== undefined) {
      target.parent_item_id = updates.parentItemId;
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
    // Recursively collect item and all nested descendant sub-items
    const removedIds = new Set<string>([id]);
    const queue = [id];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const child of draft.items) {
        if (child.parent_item_id === current && !removedIds.has(child.id)) {
          removedIds.add(child.id);
          queue.push(child.id);
        }
      }
    }
    draft.items = draft.items.filter(i => !removedIds.has(i.id));
    draft.fields = draft.fields.filter(f => !removedIds.has(f.item_id));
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
    const parentId = source.parent_item_id ?? null;
    const parent = parentId
      ? draft.items.find(i => i.id === parentId)
      : undefined;
    const maxOrder = draft.items
      .filter(
        i =>
          i.category_id === source.category_id &&
          (i.parent_item_id ?? null) === parentId,
      )
      .reduce((max, i) => Math.max(max, i.display_order), -1);
    const copyItem: StoredItem = {
      id: newItemId,
      category_id: source.category_id,
      parent_item_id: parentId,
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
        category_id: null,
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
    return mapItem(copyItem, sourceFields.length, 0, category, parent?.name);
  });
}

export async function getAllItemsWithPaths(): Promise<
  Array<{
    id: string;
    categoryId: string;
    categoryColor: string;
    name: string;
    icon: string;
    path: string;
    parentItemId: string | null;
  }>
> {
  const data = await loadDataSnapshot();
  const catMap = new Map(data.categories.map(c => [c.id, c]));
  const itemMap = new Map(data.items.map(i => [i.id, i]));

  const buildPath = (item: StoredItem): string => {
    const parts: string[] = [];
    const seen = new Set<string>();
    let cur: StoredItem | undefined = item;
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      parts.unshift(cur.name);
      cur = cur.parent_item_id ? itemMap.get(cur.parent_item_id) : undefined;
    }
    const catName = catMap.get(item.category_id)?.name;
    if (catName) {
      parts.unshift(catName);
    }
    return parts.join('  ›  ');
  };

  return data.items
    .map(item => ({
      id: item.id,
      categoryId: item.category_id,
      categoryColor: catMap.get(item.category_id)?.color ?? '#5267E8',
      name: item.name,
      icon: item.icon,
      path: buildPath(item),
      parentItemId: item.parent_item_id ?? null,
    }))
    .sort((a, b) =>
      a.path.localeCompare(b.path, undefined, { sensitivity: 'base' }),
    );
}

export async function getDescendantItemIds(rootItemId: string): Promise<string[]> {
  const data = await loadDataSnapshot();
  const result: string[] = [];
  const seen = new Set<string>([rootItemId]);
  const queue = [rootItemId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const child of data.items) {
      if (child.parent_item_id === current && !seen.has(child.id)) {
        seen.add(child.id);
        result.push(child.id);
        queue.push(child.id);
      }
    }
  }
  return result;
}

export async function moveItem(
  itemId: string,
  destination: { categoryId: string; parentItemId?: string | null },
): Promise<void> {
  const now = Date.now();
  const nextParentId = destination.parentItemId ?? null;

  await mutateData(draft => {
    const target = draft.items.find(i => i.id === itemId);
    if (!target) {
      return;
    }

    // Collect item + all descendants to detect cycles and sync category_id
    const subtreeIds = new Set<string>([itemId]);
    const queue = [itemId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const child of draft.items) {
        if (child.parent_item_id === current && !subtreeIds.has(child.id)) {
          subtreeIds.add(child.id);
          queue.push(child.id);
        }
      }
    }

    if (nextParentId && subtreeIds.has(nextParentId)) {
      throw new Error('Cannot move an item inside itself or its own child.');
    }

    // Derive target category from parent item when moving under an item
    let nextCategoryId = destination.categoryId;
    if (nextParentId) {
      const parentItem = draft.items.find(i => i.id === nextParentId);
      if (!parentItem) {
        throw new Error('Destination item was not found.');
      }
      nextCategoryId = parentItem.category_id;
    } else if (!draft.categories.some(c => c.id === nextCategoryId)) {
      throw new Error('Destination category was not found.');
    }

    const oldCategoryId = target.category_id;
    const oldParentId = target.parent_item_id ?? null;

    const maxOrder = draft.items
      .filter(
        i =>
          i.id !== itemId &&
          i.category_id === nextCategoryId &&
          (i.parent_item_id ?? null) === nextParentId,
      )
      .reduce((max, i) => Math.max(max, i.display_order), -1);

    target.category_id = nextCategoryId;
    target.parent_item_id = nextParentId;
    target.display_order = maxOrder + 1;
    target.updated_at = now;

    // Keep all nested descendants in sync with the new category
    if (oldCategoryId !== nextCategoryId) {
      for (const item of draft.items) {
        if (item.id !== itemId && subtreeIds.has(item.id)) {
          item.category_id = nextCategoryId;
          item.updated_at = now;
        }
      }
    }

    const oldCat = draft.categories.find(c => c.id === oldCategoryId);
    const newCat = draft.categories.find(c => c.id === nextCategoryId);
    if (oldCat) {
      oldCat.updated_at = now;
    }
    if (newCat) {
      newCat.updated_at = now;
    }
    if (oldParentId) {
      const oldParent = draft.items.find(i => i.id === oldParentId);
      if (oldParent) {
        oldParent.updated_at = now;
      }
    }
    if (nextParentId) {
      const newParent = draft.items.find(i => i.id === nextParentId);
      if (newParent) {
        newParent.updated_at = now;
      }
    }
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
