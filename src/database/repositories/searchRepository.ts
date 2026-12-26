import { loadDataSnapshot } from '../../storage/localStore';
import { SearchFilter, SearchResult } from '../../types';

/**
 * Searches categories, child items, field labels, and NON-SENSITIVE field values.
 * Password / sensitive field values are never matched and never returned in previews.
 */
export async function searchAll(
  rawQuery: string,
  filter: SearchFilter = 'all',
): Promise<SearchResult[]> {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return [];
  }
  const needle = trimmed.toLowerCase();
  const data = await loadDataSnapshot();
  const catMap = new Map(data.categories.map(c => [c.id, c]));
  const itemMap = new Map(data.items.map(i => [i.id, i]));
  const results: SearchResult[] = [];

  if (filter === 'all' || filter === 'categories') {
    const matched = data.categories
      .filter(
        c =>
          c.name.toLowerCase().includes(needle) ||
          (c.description ?? '').toLowerCase().includes(needle),
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      )
      .slice(0, 50);

    for (const c of matched) {
      results.push({
        kind: 'category',
        id: c.id,
        categoryId: c.id,
        categoryName: c.name,
        categoryColor: c.color,
        categoryIcon: c.icon,
        matchedIn: c.name.toLowerCase().includes(needle)
          ? 'name'
          : 'description',
      });
    }
  }

  if (filter === 'all' || filter === 'items') {
    const matched = data.items
      .filter(
        i =>
          i.name.toLowerCase().includes(needle) ||
          (i.description ?? '').toLowerCase().includes(needle),
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      )
      .slice(0, 80);

    for (const i of matched) {
      const cat = catMap.get(i.category_id);
      if (!cat) {
        continue;
      }
      results.push({
        kind: 'item',
        id: i.id,
        categoryId: cat.id,
        categoryName: cat.name,
        categoryColor: cat.color,
        categoryIcon: cat.icon,
        itemId: i.id,
        itemName: i.name,
        itemIcon: i.icon,
        matchedIn: i.name.toLowerCase().includes(needle)
          ? 'name'
          : 'description',
      });
    }
  }

  if (filter === 'all' || filter === 'fields') {
    const matched = data.fields
      .filter(f => {
        const sensitive = f.is_sensitive === 1 || f.field_type === 'password';
        if (f.label.toLowerCase().includes(needle)) {
          return true;
        }
        return !sensitive && f.value.toLowerCase().includes(needle);
      })
      .slice(0, 100);

    for (const f of matched) {
      const item = itemMap.get(f.item_id);
      if (!item) {
        continue;
      }
      const cat = catMap.get(item.category_id);
      if (!cat) {
        continue;
      }
      const sensitive = f.is_sensitive === 1 || f.field_type === 'password';
      const labelMatched = f.label.toLowerCase().includes(needle);
      results.push({
        kind: 'field',
        id: f.id,
        categoryId: cat.id,
        categoryName: cat.name,
        categoryColor: cat.color,
        categoryIcon: cat.icon,
        itemId: item.id,
        itemName: item.name,
        itemIcon: item.icon,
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
