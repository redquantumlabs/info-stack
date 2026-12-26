import { InfoStackDatabase, TransactionStatement } from '../../native/modules';
import { Category, DashboardStats, SortOption } from '../../types';
import { generateId } from '../../utils/id';

interface CategoryRow {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  is_favorite: number;
  display_order: number;
  created_at: number;
  updated_at: number;
  item_count?: number;
}

function mapRow(row: CategoryRow): Category {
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
    itemCount: row.item_count ?? 0,
  };
}

function orderClause(sort: SortOption): string {
  switch (sort) {
    case 'name_asc':
      return 'c.name COLLATE NOCASE ASC';
    case 'name_desc':
      return 'c.name COLLATE NOCASE DESC';
    case 'created_desc':
      return 'c.created_at DESC';
    case 'updated_desc':
      return 'c.updated_at DESC';
    case 'custom':
    default:
      return 'c.display_order ASC, c.created_at ASC';
  }
}

export async function getAllCategories(
  sort: SortOption = 'custom',
): Promise<Category[]> {
  const rows = await InfoStackDatabase.query<CategoryRow>(
    `SELECT c.*, COUNT(i.id) AS item_count
     FROM categories c
     LEFT JOIN items i ON i.category_id = c.id
     GROUP BY c.id
     ORDER BY ${orderClause(sort)}`,
  );
  return rows.map(mapRow);
}

export async function getCategoryById(id: string): Promise<Category | null> {
  const rows = await InfoStackDatabase.query<CategoryRow>(
    `SELECT c.*, COUNT(i.id) AS item_count
     FROM categories c
     LEFT JOIN items i ON i.category_id = c.id
     WHERE c.id = ?
     GROUP BY c.id`,
    [id],
  );
  return rows.length > 0 ? mapRow(rows[0]) : null;
}

export async function getFavoriteCategories(
  sort: SortOption = 'custom',
): Promise<Category[]> {
  const rows = await InfoStackDatabase.query<CategoryRow>(
    `SELECT c.*, COUNT(i.id) AS item_count
     FROM categories c
     LEFT JOIN items i ON i.category_id = c.id
     WHERE c.is_favorite = 1
     GROUP BY c.id
     ORDER BY ${orderClause(sort)}`,
  );
  return rows.map(mapRow);
}

export async function createCategory(input: {
  name: string;
  description?: string | null;
  icon: string;
  color: string;
  isFavorite?: boolean;
}): Promise<Category> {
  const now = Date.now();
  const id = await generateId('cat');
  const maxRows = await InfoStackDatabase.query<{ max_order: number | null }>(
    'SELECT MAX(display_order) AS max_order FROM categories',
  );
  const nextOrder = (maxRows[0]?.max_order ?? -1) + 1;

  await InfoStackDatabase.execute(
    `INSERT INTO categories (id, name, description, icon, color, is_favorite, display_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.name.trim(),
      input.description?.trim() || null,
      input.icon,
      input.color,
      input.isFavorite ? 1 : 0,
      nextOrder,
      now,
      now,
    ],
  );

  return {
    id,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    icon: input.icon,
    color: input.color,
    isFavorite: Boolean(input.isFavorite),
    displayOrder: nextOrder,
    createdAt: now,
    updatedAt: now,
    itemCount: 0,
  };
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
  const sets: string[] = ['updated_at = ?'];
  const params: Array<string | number | null> = [Date.now()];

  if (updates.name !== undefined) {
    sets.push('name = ?');
    params.push(updates.name.trim());
  }
  if (updates.description !== undefined) {
    sets.push('description = ?');
    params.push(updates.description?.trim() || null);
  }
  if (updates.icon !== undefined) {
    sets.push('icon = ?');
    params.push(updates.icon);
  }
  if (updates.color !== undefined) {
    sets.push('color = ?');
    params.push(updates.color);
  }
  if (updates.isFavorite !== undefined) {
    sets.push('is_favorite = ?');
    params.push(updates.isFavorite ? 1 : 0);
  }

  params.push(id);
  await InfoStackDatabase.execute(
    `UPDATE categories SET ${sets.join(', ')} WHERE id = ?`,
    params,
  );
}

export async function deleteCategory(id: string): Promise<void> {
  await InfoStackDatabase.execute('DELETE FROM categories WHERE id = ?', [id]);
}

export async function reorderCategories(orderedIds: string[]): Promise<void> {
  const now = Date.now();
  const statements: TransactionStatement[] = orderedIds.map((id, index) => ({
    sql: 'UPDATE categories SET display_order = ?, updated_at = ? WHERE id = ?',
    params: [index, now, id],
  }));
  await InfoStackDatabase.runTransaction(statements);
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const rows = await InfoStackDatabase.query<{
    total_categories: number;
    total_items: number;
    total_fields: number;
    fav_categories: number;
    fav_items: number;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM categories) AS total_categories,
       (SELECT COUNT(*) FROM items) AS total_items,
       (SELECT COUNT(*) FROM fields) AS total_fields,
       (SELECT COUNT(*) FROM categories WHERE is_favorite = 1) AS fav_categories,
       (SELECT COUNT(*) FROM items WHERE is_favorite = 1) AS fav_items`,
  );
  const r = rows[0];
  return {
    totalCategories: r?.total_categories ?? 0,
    totalItems: r?.total_items ?? 0,
    totalFields: r?.total_fields ?? 0,
    totalFavorites: (r?.fav_categories ?? 0) + (r?.fav_items ?? 0),
  };
}
