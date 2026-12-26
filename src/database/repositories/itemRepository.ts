import { InfoStackDatabase, TransactionStatement } from '../../native/modules';
import { Item, SortOption } from '../../types';
import { generateId } from '../../utils/id';
import { encryptFieldValue } from '../../services/encryption/encryptionService';
import { getFieldsByItemId } from './fieldRepository';

interface ItemRow {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  icon: string;
  is_favorite: number;
  display_order: number;
  created_at: number;
  updated_at: number;
  field_count?: number;
  category_name?: string;
  category_color?: string;
}

function mapRow(row: ItemRow): Item {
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
    fieldCount: row.field_count ?? 0,
    categoryName: row.category_name,
    categoryColor: row.category_color,
  };
}

function orderClause(sort: SortOption): string {
  switch (sort) {
    case 'name_asc':
      return 'i.name COLLATE NOCASE ASC';
    case 'name_desc':
      return 'i.name COLLATE NOCASE DESC';
    case 'created_desc':
      return 'i.created_at DESC';
    case 'updated_desc':
      return 'i.updated_at DESC';
    case 'custom':
    default:
      return 'i.display_order ASC, i.created_at ASC';
  }
}

export async function getItemsByCategory(
  categoryId: string,
  sort: SortOption = 'custom',
): Promise<Item[]> {
  const rows = await InfoStackDatabase.query<ItemRow>(
    `SELECT i.*, c.name AS category_name, c.color AS category_color, COUNT(f.id) AS field_count
     FROM items i
     INNER JOIN categories c ON c.id = i.category_id
     LEFT JOIN fields f ON f.item_id = i.id
     WHERE i.category_id = ?
     GROUP BY i.id
     ORDER BY ${orderClause(sort)}`,
    [categoryId],
  );
  return rows.map(mapRow);
}

export async function getItemById(id: string): Promise<Item | null> {
  const rows = await InfoStackDatabase.query<ItemRow>(
    `SELECT i.*, c.name AS category_name, c.color AS category_color, COUNT(f.id) AS field_count
     FROM items i
     INNER JOIN categories c ON c.id = i.category_id
     LEFT JOIN fields f ON f.item_id = i.id
     WHERE i.id = ?
     GROUP BY i.id`,
    [id],
  );
  return rows.length > 0 ? mapRow(rows[0]) : null;
}

export async function getFavoriteItems(
  sort: SortOption = 'custom',
): Promise<Item[]> {
  const rows = await InfoStackDatabase.query<ItemRow>(
    `SELECT i.*, c.name AS category_name, c.color AS category_color, COUNT(f.id) AS field_count
     FROM items i
     INNER JOIN categories c ON c.id = i.category_id
     LEFT JOIN fields f ON f.item_id = i.id
     WHERE i.is_favorite = 1
     GROUP BY i.id
     ORDER BY ${orderClause(sort)}`,
  );
  return rows.map(mapRow);
}

export async function createItem(input: {
  categoryId: string;
  name: string;
  description?: string | null;
  icon: string;
  isFavorite?: boolean;
}): Promise<Item> {
  const now = Date.now();
  const id = await generateId('itm');
  const maxRows = await InfoStackDatabase.query<{ max_order: number | null }>(
    'SELECT MAX(display_order) AS max_order FROM items WHERE category_id = ?',
    [input.categoryId],
  );
  const nextOrder = (maxRows[0]?.max_order ?? -1) + 1;

  await InfoStackDatabase.runTransaction([
    {
      sql: `INSERT INTO items (id, category_id, name, description, icon, is_favorite, display_order, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        id,
        input.categoryId,
        input.name.trim(),
        input.description?.trim() || null,
        input.icon,
        input.isFavorite ? 1 : 0,
        nextOrder,
        now,
        now,
      ],
    },
    {
      sql: 'UPDATE categories SET updated_at = ? WHERE id = ?',
      params: [now, input.categoryId],
    },
  ]);

  return {
    id,
    categoryId: input.categoryId,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    icon: input.icon,
    isFavorite: Boolean(input.isFavorite),
    displayOrder: nextOrder,
    createdAt: now,
    updatedAt: now,
    fieldCount: 0,
  };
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
  const now = Date.now();
  const sets: string[] = ['updated_at = ?'];
  const params: Array<string | number | null> = [now];

  if (updates.categoryId !== undefined) {
    sets.push('category_id = ?');
    params.push(updates.categoryId);
  }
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
  if (updates.isFavorite !== undefined) {
    sets.push('is_favorite = ?');
    params.push(updates.isFavorite ? 1 : 0);
  }

  params.push(id);
  await InfoStackDatabase.execute(
    `UPDATE items SET ${sets.join(', ')} WHERE id = ?`,
    params,
  );
}

export async function deleteItem(id: string): Promise<void> {
  await InfoStackDatabase.execute('DELETE FROM items WHERE id = ?', [id]);
}

export async function duplicateItem(id: string): Promise<Item | null> {
  const source = await getItemById(id);
  if (!source) {
    return null;
  }
  const sourceFields = await getFieldsByItemId(id);
  const now = Date.now();
  const newItemId = await generateId('itm');
  const maxRows = await InfoStackDatabase.query<{ max_order: number | null }>(
    'SELECT MAX(display_order) AS max_order FROM items WHERE category_id = ?',
    [source.categoryId],
  );
  const nextOrder = (maxRows[0]?.max_order ?? -1) + 1;

  const statements: TransactionStatement[] = [
    {
      sql: `INSERT INTO items (id, category_id, name, description, icon, is_favorite, display_order, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        newItemId,
        source.categoryId,
        `${source.name} (Copy)`,
        source.description,
        source.icon,
        0,
        nextOrder,
        now,
        now,
      ],
    },
  ];

  for (let i = 0; i < sourceFields.length; i++) {
    const f = sourceFields[i];
    const newFieldId = await generateId('fld');
    const storedValue = f.isSensitive
      ? await encryptFieldValue(f.value)
      : f.value;
    statements.push({
      sql: `INSERT INTO fields (id, item_id, label, value, field_type, is_sensitive, display_order, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        newFieldId,
        newItemId,
        f.label,
        storedValue,
        f.fieldType,
        f.isSensitive ? 1 : 0,
        i,
        now,
        now,
      ],
    });
  }

  statements.push({
    sql: 'UPDATE categories SET updated_at = ? WHERE id = ?',
    params: [now, source.categoryId],
  });

  await InfoStackDatabase.runTransaction(statements);
  return getItemById(newItemId);
}

export async function reorderItems(orderedIds: string[]): Promise<void> {
  const now = Date.now();
  const statements: TransactionStatement[] = orderedIds.map((id, index) => ({
    sql: 'UPDATE items SET display_order = ?, updated_at = ? WHERE id = ?',
    params: [index, now, id],
  }));
  await InfoStackDatabase.runTransaction(statements);
}
