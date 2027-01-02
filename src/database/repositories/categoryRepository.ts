import {
  loadDataSnapshot,
  mutateData,
  StoredCategory,
} from '../../storage/localStore';
import { Category, DashboardStats, SortOption } from '../../types';
import { generateId } from '../../utils/id';

function sortCategories(
  list: StoredCategory[],
  sort: SortOption,
): StoredCategory[] {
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

function mapCategory(
  row: StoredCategory,
  itemCount: number,
  directFieldCount: number,
): Category {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    icon: row.icon,
    color: row.color,
    isFavorite: row.is_favorite === 1,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    itemCount,
    directFieldCount,
  };
}

export async function getAllCategories(
  sort: SortOption = 'custom',
): Promise<Category[]> {
  const data = await loadDataSnapshot();
  const itemCounts = new Map<string, number>();
  for (const item of data.items) {
    itemCounts.set(item.category_id, (itemCounts.get(item.category_id) ?? 0) + 1);
  }
  const directFieldCounts = new Map<string, number>();
  for (const field of data.fields) {
    if (field.category_id && !field.item_id) {
      directFieldCounts.set(
        field.category_id,
        (directFieldCounts.get(field.category_id) ?? 0) + 1,
      );
    }
  }
  return sortCategories(data.categories, sort).map(c =>
    mapCategory(c, itemCounts.get(c.id) ?? 0, directFieldCounts.get(c.id) ?? 0),
  );
}

export async function getCategoryById(id: string): Promise<Category | null> {
  const data = await loadDataSnapshot();
  const row = data.categories.find(c => c.id === id);
  if (!row) {
    return null;
  }
  const itemCount = data.items.filter(i => i.category_id === id).length;
  const directFieldCount = data.fields.filter(
    f => f.category_id === id && !f.item_id,
  ).length;
  return mapCategory(row, itemCount, directFieldCount);
}

export async function getFavoriteCategories(
  sort: SortOption = 'custom',
): Promise<Category[]> {
  const all = await getAllCategories(sort);
  return all.filter(c => c.isFavorite);
}

export async function createCategory(input: {
  name: string;
  description?: string | null;
  icon: string;
  color: string;
  isFavorite?: boolean;
}): Promise<Category> {
  const id = await generateId('cat');
  const now = Date.now();
  return mutateData(draft => {
    const maxOrder = draft.categories.reduce(
      (max, c) => Math.max(max, c.display_order),
      -1,
    );
    const record: StoredCategory = {
      id,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      icon: input.icon,
      color: input.color,
      is_favorite: input.isFavorite ? 1 : 0,
      display_order: maxOrder + 1,
      created_at: now,
      updated_at: now,
    };
    draft.categories.push(record);
    return mapCategory(record, 0, 0);
  });
}

export async function updateCategory(
  id: string,
  updates: {
    name?: string;
    description?: string | null;
    icon?: string;
    color?: string;
    isFavorite?: boolean;
  },
): Promise<void> {
  await mutateData(draft => {
    const target = draft.categories.find(c => c.id === id);
    if (!target) {
      return;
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
    if (updates.color !== undefined) {
      target.color = updates.color;
    }
    if (updates.isFavorite !== undefined) {
      target.is_favorite = updates.isFavorite ? 1 : 0;
    }
    target.updated_at = Date.now();
  });
}

export async function deleteCategory(id: string): Promise<void> {
  await mutateData(draft => {
    const removedItemIds = new Set(
      draft.items.filter(i => i.category_id === id).map(i => i.id),
    );
    draft.categories = draft.categories.filter(c => c.id !== id);
    draft.items = draft.items.filter(i => i.category_id !== id);
    draft.fields = draft.fields.filter(
      f => f.category_id !== id && !removedItemIds.has(f.item_id),
    );
  });
}

export async function reorderCategories(orderedIds: string[]): Promise<void> {
  const now = Date.now();
  const orderMap = new Map(orderedIds.map((id, index) => [id, index]));
  await mutateData(draft => {
    for (const cat of draft.categories) {
      const idx = orderMap.get(cat.id);
      if (idx !== undefined) {
        cat.display_order = idx;
        cat.updated_at = now;
      }
    }
  });
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const data = await loadDataSnapshot();
  const favCategories = data.categories.filter(c => c.is_favorite === 1).length;
  const favItems = data.items.filter(i => i.is_favorite === 1).length;
  return {
    totalCategories: data.categories.length,
    totalItems: data.items.length,
    totalFields: data.fields.length,
    totalFavorites: favCategories + favItems,
  };
}
