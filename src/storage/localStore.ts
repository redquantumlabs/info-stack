import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, FieldEntry, FieldType } from '../types';

export interface StoredCategory {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  is_favorite: number;
  display_order: number;
  created_at: number;
  updated_at: number;
}

export interface StoredItem {
  id: string;
  category_id: string;
  parent_item_id?: string | null;
  name: string;
  description: string | null;
  icon: string;
  is_favorite: number;
  display_order: number;
  created_at: number;
  updated_at: number;
}

export interface StoredField {
  id: string;
  item_id: string;
  category_id?: string | null;
  card_title?: string | null;
  label: string;
  value: string;
  field_type: FieldType;
  is_sensitive: number;
  entries?: FieldEntry[];
  display_order: number;
  created_at: number;
  updated_at: number;
}

export interface AppDataSnapshot {
  categories: StoredCategory[];
  items: StoredItem[];
  fields: StoredField[];
}

export const STORAGE_KEYS = {
  categories: '@infostack/categories',
  items: '@infostack/items',
  fields: '@infostack/fields',
  settings: '@infostack/settings',
} as const;

let cachedData: AppDataSnapshot | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function parseJsonArray<T>(raw: string | null): T[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export async function loadDataSnapshot(): Promise<AppDataSnapshot> {
  if (cachedData) {
    return cachedData;
  }
  const [rawCats, rawItems, rawFields] = await Promise.all([
    AsyncStorage.getItem(STORAGE_KEYS.categories),
    AsyncStorage.getItem(STORAGE_KEYS.items),
    AsyncStorage.getItem(STORAGE_KEYS.fields),
  ]);
  cachedData = {
    categories: parseJsonArray<StoredCategory>(rawCats),
    items: parseJsonArray<StoredItem>(rawItems),
    fields: parseJsonArray<StoredField>(rawFields),
  };
  return cachedData;
}

/**
 * Serializes mutations through a single promise chain so rapid updates
 * never clobber one another in AsyncStorage.
 */
export function mutateData<T>(
  mutator: (draft: AppDataSnapshot) => Promise<T> | T,
): Promise<T> {
  const run = async (): Promise<T> => {
    const current = await loadDataSnapshot();
    const draft: AppDataSnapshot = {
      categories: current.categories.map(c => ({ ...c })),
      items: current.items.map(i => ({ ...i })),
      fields: current.fields.map(f => ({ ...f })),
    };
    const result = await mutator(draft);
    await Promise.all([
      AsyncStorage.setItem(
        STORAGE_KEYS.categories,
        JSON.stringify(draft.categories),
      ),
      AsyncStorage.setItem(STORAGE_KEYS.items, JSON.stringify(draft.items)),
      AsyncStorage.setItem(STORAGE_KEYS.fields, JSON.stringify(draft.fields)),
    ]);
    cachedData = draft;
    return result;
  };

  const next = writeQueue.then(run, run);
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export async function loadRawSettings(): Promise<Partial<AppSettings>> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.settings);
  if (!raw) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Partial<AppSettings>)
      : {};
  } catch {
    return {};
  }
}

export async function saveRawSettings(
  settings: Partial<AppSettings>,
): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export function resetMemoryCache(): void {
  cachedData = null;
}
