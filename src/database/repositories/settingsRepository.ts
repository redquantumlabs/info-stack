import { InfoStackDatabase, TransactionStatement } from '../../native/modules';
import { AppSettings, SortOption, ThemeMode } from '../../types';
import { SAMPLE_CATEGORIES } from '../../constants/sampleData';
import { generateId } from '../../utils/id';
import { encryptFieldValue } from '../../services/encryption/encryptionService';

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'system',
  appLockEnabled: false,
  pinHash: null,
  biometricEnabled: false,
  autoLockSeconds: 30,
  clipboardClearSeconds: 30,
  screenSecurityEnabled: true,
  hasSeenOnboarding: false,
  categorySort: 'custom',
  itemSort: 'custom',
};

interface SettingRow {
  key: string;
  value: string;
}

export async function loadSettings(): Promise<AppSettings> {
  const rows = await InfoStackDatabase.query<SettingRow>(
    'SELECT key, value FROM settings',
  );
  const map = new Map<string, string>();
  for (const r of rows) {
    map.set(r.key, r.value);
  }

  const themeRaw = map.get('themeMode');
  const themeMode: ThemeMode =
    themeRaw === 'light' || themeRaw === 'dark' || themeRaw === 'system'
      ? themeRaw
      : DEFAULT_SETTINGS.themeMode;

  const validSorts: SortOption[] = [
    'custom',
    'name_asc',
    'name_desc',
    'created_desc',
    'updated_desc',
  ];
  const catSortRaw = map.get('categorySort') as SortOption | undefined;
  const itemSortRaw = map.get('itemSort') as SortOption | undefined;

  return {
    themeMode,
    appLockEnabled: map.get('appLockEnabled') === '1',
    pinHash: map.get('pinHash') ?? null,
    biometricEnabled: map.get('biometricEnabled') === '1',
    autoLockSeconds: Number(
      map.get('autoLockSeconds') ?? DEFAULT_SETTINGS.autoLockSeconds,
    ),
    clipboardClearSeconds: Number(
      map.get('clipboardClearSeconds') ??
        DEFAULT_SETTINGS.clipboardClearSeconds,
    ),
    screenSecurityEnabled:
      map.get('screenSecurityEnabled') !== undefined
        ? map.get('screenSecurityEnabled') === '1'
        : DEFAULT_SETTINGS.screenSecurityEnabled,
    hasSeenOnboarding: map.get('hasSeenOnboarding') === '1',
    categorySort:
      catSortRaw && validSorts.includes(catSortRaw) ? catSortRaw : 'custom',
    itemSort:
      itemSortRaw && validSorts.includes(itemSortRaw) ? itemSortRaw : 'custom',
  };
}

export async function saveSetting(
  key: keyof AppSettings,
  value: string | number | boolean | null,
): Promise<void> {
  if (value === null) {
    await InfoStackDatabase.execute('DELETE FROM settings WHERE key = ?', [key]);
    return;
  }
  const encoded =
    typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
  await InfoStackDatabase.execute(
    `INSERT INTO settings (id, key, value) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [`set_${key}`, key, encoded],
  );
}

export async function clearAllUserData(): Promise<void> {
  await InfoStackDatabase.runTransaction([
    { sql: 'DELETE FROM fields' },
    { sql: 'DELETE FROM items' },
    { sql: 'DELETE FROM categories' },
  ]);
}

export async function seedSampleData(): Promise<void> {
  const now = Date.now();
  const statements: TransactionStatement[] = [];

  for (let cIdx = 0; cIdx < SAMPLE_CATEGORIES.length; cIdx++) {
    const cat = SAMPLE_CATEGORIES[cIdx];
    const catId = await generateId('cat');
    statements.push({
      sql: `INSERT INTO categories (id, name, description, icon, color, is_favorite, display_order, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        catId,
        cat.name,
        cat.description,
        cat.icon,
        cat.color,
        cat.isFavorite ? 1 : 0,
        cIdx,
        now + cIdx,
        now + cIdx,
      ],
    });

    for (let iIdx = 0; iIdx < cat.items.length; iIdx++) {
      const item = cat.items[iIdx];
      const itemId = await generateId('itm');
      statements.push({
        sql: `INSERT INTO items (id, category_id, name, description, icon, is_favorite, display_order, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          itemId,
          catId,
          item.name,
          item.description,
          item.icon,
          item.isFavorite ? 1 : 0,
          iIdx,
          now + cIdx * 10 + iIdx,
          now + cIdx * 10 + iIdx,
        ],
      });

      for (let fIdx = 0; fIdx < item.fields.length; fIdx++) {
        const field = item.fields[fIdx];
        const fieldId = await generateId('fld');
        const isSensitive = field.fieldType === 'password';
        const storedValue = isSensitive
          ? await encryptFieldValue(field.value)
          : field.value;
        statements.push({
          sql: `INSERT INTO fields (id, item_id, label, value, field_type, is_sensitive, display_order, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          params: [
            fieldId,
            itemId,
            field.label,
            storedValue,
            field.fieldType,
            isSensitive ? 1 : 0,
            fIdx,
            now + fIdx,
            now + fIdx,
          ],
        });
      }
    }
  }

  statements.push({
    sql: `INSERT INTO settings (id, key, value) VALUES ('set_hasSeenOnboarding', 'hasSeenOnboarding', '1')
          ON CONFLICT(key) DO UPDATE SET value = '1'`,
  });

  await InfoStackDatabase.runTransaction(statements);
}
