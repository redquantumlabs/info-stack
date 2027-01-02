import { loadDataSnapshot } from '../../storage/localStore';
import { SearchFilter, SearchResult } from '../../types';
import { getStoredFieldEntries } from '../../utils/fieldEntries';

/**
 * Searches categories, child items (including nested), direct category fields,
 * card titles, entry labels, and NON-SENSITIVE entry values.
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

  const buildItemPath = (itemId: string): string => {
    const parts: string[] = [];
    const seen = new Set<string>();
    let cur = itemMap.get(itemId);
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      parts.unshift(cur.name);
      cur = cur.parent_item_id ? itemMap.get(cur.parent_item_id) : undefined;
    }
    return parts.join('  ›  ');
  };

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
        itemName: buildItemPath(i.id),
        itemIcon: i.icon,
        matchedIn: i.name.toLowerCase().includes(needle)
          ? 'name'
          : 'description',
      });
    }
  }

  if (filter === 'all' || filter === 'fields') {
    for (const f of data.fields) {
      if (results.length >= 150) {
        break;
      }
      const item = f.item_id ? itemMap.get(f.item_id) : undefined;
      const catId = item ? item.category_id : f.category_id ?? '';
      const cat = catMap.get(catId);
      if (!cat) {
        continue;
      }

      const entries = getStoredFieldEntries(f);
      const titleMatched = (f.card_title ?? '').toLowerCase().includes(needle);
      let pushedForCard = false;
      const itemPath = item ? buildItemPath(item.id) : undefined;

      for (const entry of entries) {
        const sensitive = entry.isSensitive || entry.fieldType === 'password';
        const labelMatched = entry.label.toLowerCase().includes(needle);
        const matchingVal = !sensitive
          ? entry.values.find(v => v.value.toLowerCase().includes(needle))
          : undefined;

        if (labelMatched || matchingVal) {
          pushedForCard = true;
          results.push({
            kind: 'field',
            id: f.id,
            categoryId: cat.id,
            categoryName: cat.name,
            categoryColor: cat.color,
            categoryIcon: cat.icon,
            itemId: item?.id,
            itemName: itemPath,
            itemIcon: item?.icon ?? cat.icon,
            fieldLabel: f.card_title
              ? `${f.card_title} • ${entry.label}`
              : entry.label,
            fieldValuePreview: sensitive
              ? '••••••••'
              : matchingVal?.value ?? entry.values[0]?.value ?? '',
            fieldType: entry.fieldType,
            isSensitive: sensitive,
            matchedIn: labelMatched ? 'label' : 'value',
          });
        }
      }

      if (!pushedForCard && titleMatched) {
        results.push({
          kind: 'field',
          id: f.id,
          categoryId: cat.id,
          categoryName: cat.name,
          categoryColor: cat.color,
          categoryIcon: cat.icon,
          itemId: item?.id,
          itemName: itemPath,
          itemIcon: item?.icon ?? cat.icon,
          fieldLabel: f.card_title ?? f.label,
          fieldValuePreview: `${entries.length} ${entries.length === 1 ? 'field' : 'fields'}`,
          fieldType: entries[0]?.fieldType ?? f.field_type,
          isSensitive: false,
          matchedIn: 'label',
        });
      }
    }
  }

  return results;
}
