import { InfoStackDatabase } from '../../native/modules';
import { FieldType, SearchFilter, SearchResult } from '../../types';

interface CategorySearchRow {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color: string;
}

interface ItemSearchRow {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  icon: string;
  category_name: string;
  category_color: string;
  category_icon: string;
}

interface FieldSearchRow {
  id: string;
  item_id: string;
  label: string;
  value: string;
  field_type: FieldType;
  is_sensitive: number;
  item_name: string;
  item_icon: string;
  category_id: string;
  category_name: string;
  category_color: string;
  category_icon: string;
}

/**
 * Searches categories, child items, field labels, and NON-SENSITIVE field values.
 * Password / sensitive field values are never queried as plaintext and never returned in previews.
 */
export async function searchAll(
  rawQuery: string,
  filter: SearchFilter = 'all',
): Promise<SearchResult[]> {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return [];
  }
  const lower = trimmed.toLowerCase();
  const pattern = `%${trimmed}%`;
  const results: SearchResult[] = [];

  if (filter === 'all' || filter === 'categories') {
    const categories = await InfoStackDatabase.query<CategorySearchRow>(
      `SELECT id, name, description, icon, color
       FROM categories
       WHERE name LIKE ? COLLATE NOCASE
          OR COALESCE(description, '') LIKE ? COLLATE NOCASE
       ORDER BY name COLLATE NOCASE ASC
       LIMIT 50`,
      [pattern, pattern],
    );
    for (const c of categories) {
      results.push({
        kind: 'category',
        id: c.id,
        categoryId: c.id,
        categoryName: c.name,
        categoryColor: c.color,
        categoryIcon: c.icon,
        matchedIn: c.name.toLowerCase().includes(lower) ? 'name' : 'description',
      });
    }
  }

  if (filter === 'all' || filter === 'items') {
    const items = await InfoStackDatabase.query<ItemSearchRow>(
      `SELECT i.id, i.category_id, i.name, i.description, i.icon,
              c.name AS category_name, c.color AS category_color, c.icon AS category_icon
       FROM items i
       INNER JOIN categories c ON c.id = i.category_id
       WHERE i.name LIKE ? COLLATE NOCASE
          OR COALESCE(i.description, '') LIKE ? COLLATE NOCASE
       ORDER BY i.name COLLATE NOCASE ASC
       LIMIT 80`,
      [pattern, pattern],
    );
    for (const i of items) {
      results.push({
        kind: 'item',
        id: i.id,
        categoryId: i.category_id,
        categoryName: i.category_name,
        categoryColor: i.category_color,
        categoryIcon: i.category_icon,
        itemId: i.id,
        itemName: i.name,
        itemIcon: i.icon,
        matchedIn: i.name.toLowerCase().includes(lower) ? 'name' : 'description',
      });
    }
  }

  if (filter === 'all' || filter === 'fields') {
    const fields = await InfoStackDatabase.query<FieldSearchRow>(
      `SELECT f.id, f.item_id, f.label, f.value, f.field_type, f.is_sensitive,
              i.name AS item_name, i.icon AS item_icon,
              c.id AS category_id, c.name AS category_name,
              c.color AS category_color, c.icon AS category_icon
       FROM fields f
       INNER JOIN items i ON i.id = f.item_id
       INNER JOIN categories c ON c.id = i.category_id
       WHERE f.label LIKE ? COLLATE NOCASE
          OR (f.is_sensitive = 0 AND f.field_type != 'password' AND f.value LIKE ? COLLATE NOCASE)
       ORDER BY c.name COLLATE NOCASE ASC, i.name COLLATE NOCASE ASC, f.display_order ASC
       LIMIT 100`,
      [pattern, pattern],
    );
    for (const f of fields) {
      const sensitive = f.is_sensitive === 1 || f.field_type === 'password';
      const labelMatched = f.label.toLowerCase().includes(lower);
      results.push({
        kind: 'field',
        id: f.id,
        categoryId: f.category_id,
        categoryName: f.category_name,
        categoryColor: f.category_color,
        categoryIcon: f.category_icon,
        itemId: f.item_id,
        itemName: f.item_name,
        itemIcon: f.item_icon,
        fieldLabel: f.label,
        fieldValuePreview: sensitive ? '••••••••' : f.value,
        fieldType: f.field_type,
        isSensitive: sensitive,
        matchedIn: labelMatched ? 'label' : 'value',
      });
    }
  }

  return results;
}
