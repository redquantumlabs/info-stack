import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createField,
  duplicateField,
  getFieldById,
} from '../src/database/repositories/fieldRepository';
import { searchAll } from '../src/database/repositories/searchRepository';
import { validateAndParseBackup } from '../src/services/backup/backupService';
import { resetMemoryCache, STORAGE_KEYS } from '../src/storage/localStore';

const mockStoreMap = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockStoreMap.get(key) ?? null),
  setItem: jest.fn(async (key: string, val: string) => {
    mockStoreMap.set(key, val);
  }),
  removeItem: jest.fn(async (key: string) => {
    mockStoreMap.delete(key);
  }),
}));

jest.mock('react-native', () => ({
  NativeModules: {
    InfoStackSecurity: {
      encrypt: jest.fn(async (v: string) => `v1:iv:${v}`),
      decrypt: jest.fn(async (v: string) => v.replace('v1:iv:', '')),
      hashPin: jest.fn(),
      verifyPin: jest.fn(),
      encryptWithPassword: jest.fn(),
      decryptWithPassword: jest.fn(),
      randomBytesHex: jest.fn(async () =>
        Math.random().toString(16).slice(2, 14),
      ),
      setFlagSecure: jest.fn(),
    },
    InfoStackBiometric: { isAvailable: jest.fn(), authenticate: jest.fn() },
    InfoStackSystem: {
      copyToClipboard: jest.fn(),
      clearClipboard: jest.fn(),
      saveDocument: jest.fn(),
      openDocument: jest.fn(),
      shareText: jest.fn(),
      setSystemBarAppearance: jest.fn(),
      getAppInfo: jest.fn(),
    },
  },
}));

describe('multi-field & multi-value cards', () => {
  beforeEach(() => {
    mockStoreMap.clear();
    resetMemoryCache();
    mockStoreMap.set(
      STORAGE_KEYS.categories,
      JSON.stringify([
        {
          id: 'cat_1',
          name: 'Work',
          description: null,
          icon: 'briefcase',
          color: '#5267E8',
          is_favorite: 0,
          display_order: 0,
          created_at: 1,
          updated_at: 1,
        },
      ]),
    );
    mockStoreMap.set(
      STORAGE_KEYS.items,
      JSON.stringify([
        {
          id: 'itm_1',
          category_id: 'cat_1',
          name: 'Portal',
          description: null,
          icon: 'globe',
          is_favorite: 0,
          display_order: 0,
          created_at: 1,
          updated_at: 1,
        },
      ]),
    );
    mockStoreMap.set(STORAGE_KEYS.fields, JSON.stringify([]));
  });

  test('encrypts every sensitive value inside a multi-field card and decrypts on read', async () => {
    const created = await createField({
      itemId: 'itm_1',
      cardTitle: 'Login Bundle',
      label: 'Emails',
      value: 'primary@example.com',
      fieldType: 'email',
      isSensitive: false,
      entries: [
        {
          id: 'ent_1',
          label: 'Emails',
          fieldType: 'email',
          isSensitive: false,
          values: [
            { id: 'v1', value: 'primary@example.com' },
            { id: 'v2', value: 'backup@example.com' },
          ],
        },
        {
          id: 'ent_2',
          label: 'Passwords',
          fieldType: 'password',
          isSensitive: true,
          values: [
            { id: 'v3', value: 'alphaSecret1' },
            { id: 'v4', value: 'betaSecret2' },
          ],
        },
      ],
    });

    // Check raw persisted AsyncStorage JSON has encrypted password values
    const raw = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.fields)) ?? '[]');
    expect(raw[0].entries[1].values[0].value).toBe('v1:iv:alphaSecret1');
    expect(raw[0].entries[1].values[1].value).toBe('v1:iv:betaSecret2');

    // Reading through repository decrypts all values
    const loaded = await getFieldById(created.id);
    expect(loaded?.cardTitle).toBe('Login Bundle');
    expect(loaded?.entries?.[0].values.map(v => v.value)).toEqual([
      'primary@example.com',
      'backup@example.com',
    ]);
    expect(loaded?.entries?.[1].values.map(v => v.value)).toEqual([
      'alphaSecret1',
      'betaSecret2',
    ]);

    // Search finds secondary non-sensitive email & card title, never secret passwords
    expect(await searchAll('backup@example.com', 'fields')).toHaveLength(1);
    expect(await searchAll('Login Bundle', 'fields')).toHaveLength(1);
    expect(await searchAll('betaSecret2', 'all')).toHaveLength(0);

    // Duplicating preserves all entries & values with new IDs
    const copy = await duplicateField(created.id);
    expect(copy?.id).not.toBe(created.id);
    expect(copy?.cardTitle).toBe('Login Bundle (Copy)');
    expect(copy?.entries).toHaveLength(2);
    expect(copy?.entries?.[1].values.map(v => v.value)).toEqual([
      'alphaSecret1',
      'betaSecret2',
    ]);
  });

  test('backup validation accepts valid multi-entry cards and rejects malformed ones', () => {
    const valid = JSON.stringify({
      format: 'infostack-backup',
      version: 1,
      categories: [{ id: 'c1', name: 'Work' }],
      items: [{ id: 'i1', category_id: 'c1', name: 'Portal' }],
      fields: [
        {
          id: 'f1',
          item_id: 'i1',
          card_title: 'Bundle',
          label: 'Emails',
          value: 'a@b.com',
          field_type: 'email',
          is_sensitive: 1,
          entries: [
            {
              id: 'e1',
              label: 'Emails',
              fieldType: 'email',
              isSensitive: false,
              values: [{ id: 'v1', value: 'a@b.com' }],
            },
            {
              id: 'e2',
              label: 'Password',
              fieldType: 'password',
              isSensitive: true,
              values: [{ id: 'v2', value: '' }],
            },
          ],
        },
      ],
    });
    const parsed = validateAndParseBackup(valid, 'bundle.json', false);
    expect(parsed.summary.sensitiveFieldCount).toBe(1);

    const invalid = JSON.stringify({
      format: 'infostack-backup',
      categories: [{ id: 'c1', name: 'Work' }],
      items: [{ id: 'i1', category_id: 'c1', name: 'Portal' }],
      fields: [
        {
          id: 'f1',
          item_id: 'i1',
          label: 'Bad',
          value: '',
          field_type: 'text',
          entries: [{ id: 'e1', label: 'Oops', values: 'not-array' }],
        },
      ],
    });
    expect(() => validateAndParseBackup(invalid, 'bad.json', false)).toThrow(
      'invalid multi-field entry',
    );
  });
});
