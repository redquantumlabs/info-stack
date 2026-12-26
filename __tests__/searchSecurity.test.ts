import AsyncStorage from '@react-native-async-storage/async-storage';
import { searchAll } from '../src/database/repositories/searchRepository';
import { resetMemoryCache, STORAGE_KEYS } from '../src/storage/localStore';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

describe('search security (AsyncStorage)', () => {
  beforeEach(() => {
    resetMemoryCache();
    jest.clearAllMocks();
  });

  test('never matches or exposes sensitive password values', async () => {
    const getItemMock = AsyncStorage.getItem as jest.Mock;
    getItemMock.mockImplementation(async (key: string) => {
      if (key === STORAGE_KEYS.categories) {
        return JSON.stringify([
          {
            id: 'cat_1',
            name: 'Social',
            description: null,
            icon: 'share-2',
            color: '#5267E8',
            is_favorite: 0,
            display_order: 0,
            created_at: 1,
            updated_at: 1,
          },
        ]);
      }
      if (key === STORAGE_KEYS.items) {
        return JSON.stringify([
          {
            id: 'itm_1',
            category_id: 'cat_1',
            name: 'Google',
            description: null,
            icon: 'mail',
            is_favorite: 0,
            display_order: 0,
            created_at: 1,
            updated_at: 1,
          },
        ]);
      }
      if (key === STORAGE_KEYS.fields) {
        return JSON.stringify([
          {
            id: 'fld_pw',
            item_id: 'itm_1',
            label: 'Password',
            value: 'v1:iv:super_secret_cipher',
            field_type: 'password',
            is_sensitive: 1,
            display_order: 0,
            created_at: 1,
            updated_at: 1,
          },
        ]);
      }
      return null;
    });

    // Searching by secret value must return zero results
    const valueResults = await searchAll('super_secret_cipher', 'all');
    expect(valueResults).toHaveLength(0);

    // Searching by label masks preview
    const labelResults = await searchAll('password', 'fields');
    expect(labelResults).toHaveLength(1);
    expect(labelResults[0].fieldValuePreview).toBe('••••••••');
    expect(labelResults[0].isSensitive).toBe(true);
  });
});
