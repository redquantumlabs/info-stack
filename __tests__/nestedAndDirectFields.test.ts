import {
  createCategory,
  deleteCategory,
  getAllCategories,
} from '../src/database/repositories/categoryRepository';
import {
  createItem,
  deleteItem,
  getChildItems,
  getItemBreadcrumb,
  getItemsByCategory,
} from '../src/database/repositories/itemRepository';
import {
  createField,
  getFieldsByCategoryId,
  getFieldsByItemId,
} from '../src/database/repositories/fieldRepository';
import { searchAll } from '../src/database/repositories/searchRepository';
import { validateAndParseBackup } from '../src/services/backup/backupService';
import { resetMemoryCache } from '../src/storage/localStore';

const mockNestedStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockNestedStore.get(key) ?? null),
  setItem: jest.fn(async (key: string, val: string) => {
    mockNestedStore.set(key, val);
  }),
  removeItem: jest.fn(async (key: string) => {
    mockNestedStore.delete(key);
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

describe('nested child items and direct category fields', () => {
  beforeEach(() => {
    mockNestedStore.clear();
    resetMemoryCache();
  });

  test('supports both direct category fields and multi-level nested child items', async () => {
    const testCat = await createCategory({
      name: 'Test',
      icon: 'folder',
      color: '#5267E8',
    });

    // Direct field directly inside Test category (no child item needed)
    await createField({
      categoryId: testCat.id,
      label: 'Direct Key',
      value: 'DIRECT-123',
      fieldType: 'text',
    });

    // Nested hierarchy: Test -> Child A -> Grandchild B -> Field
    const childA = await createItem({
      categoryId: testCat.id,
      name: 'Child A',
      icon: 'file-text',
    });
    const grandChildB = await createItem({
      categoryId: testCat.id,
      parentItemId: childA.id,
      name: 'Grandchild B',
      icon: 'file-text',
    });
    await createField({
      itemId: grandChildB.id,
      label: 'Nested Label',
      value: 'NESTED-456',
      fieldType: 'text',
    });

    // Top-level query returns only Child A, not Grandchild B
    const topItems = await getItemsByCategory(testCat.id);
    expect(topItems.map(i => i.name)).toEqual(['Child A']);
    expect(topItems[0].childItemCount).toBe(1);

    // Direct category fields returned separately
    const directFields = await getFieldsByCategoryId(testCat.id);
    expect(directFields).toHaveLength(1);
    expect(directFields[0].value).toBe('DIRECT-123');

    // Category summary counts reflect nested items & direct fields
    const cats = await getAllCategories();
    expect(cats[0].itemCount).toBe(2);
    expect(cats[0].directFieldCount).toBe(1);

    // Breadcrumb reflects full hierarchy
    expect(await getItemBreadcrumb(grandChildB.id)).toBe('Test  ›  Child A');

    // Global search finds both direct category fields and nested fields
    const directSearch = await searchAll('DIRECT-123', 'fields');
    expect(directSearch).toHaveLength(1);
    expect(directSearch[0].itemId).toBeUndefined();
    expect(directSearch[0].categoryId).toBe(testCat.id);

    const nestedSearch = await searchAll('NESTED-456', 'fields');
    expect(nestedSearch).toHaveLength(1);
    expect(nestedSearch[0].itemId).toBe(grandChildB.id);
    expect(nestedSearch[0].itemName).toBe('Child A  ›  Grandchild B');

    // Deleting Child A recursively removes Grandchild B and its fields
    await deleteItem(childA.id);
    expect(await getChildItems(childA.id)).toHaveLength(0);
    expect(await getFieldsByItemId(grandChildB.id)).toHaveLength(0);

    // Direct field still survives until Test category is deleted
    expect(await getFieldsByCategoryId(testCat.id)).toHaveLength(1);
    await deleteCategory(testCat.id);
    expect(await getFieldsByCategoryId(testCat.id)).toHaveLength(0);
  });

  test('backup validation accepts direct category fields and nested items', () => {
    const json = JSON.stringify({
      format: 'infostack-backup',
      version: 1,
      categories: [{ id: 'c1', name: 'Test' }],
      items: [
        { id: 'i1', category_id: 'c1', parent_item_id: null, name: 'Parent' },
        { id: 'i2', category_id: 'c1', parent_item_id: 'i1', name: 'Child' },
      ],
      fields: [
        {
          id: 'f_direct',
          item_id: '',
          category_id: 'c1',
          label: 'Direct',
          value: 'abc',
          field_type: 'text',
        },
        {
          id: 'f_nested',
          item_id: 'i2',
          category_id: null,
          label: 'Nested',
          value: 'xyz',
          field_type: 'text',
        },
      ],
    });
    const parsed = validateAndParseBackup(json, 'nested.json', false);
    expect(parsed.summary.itemCount).toBe(2);
    expect(parsed.summary.fieldCount).toBe(2);

    const brokenParent = JSON.stringify({
      format: 'infostack-backup',
      categories: [{ id: 'c1', name: 'Test' }],
      items: [
        { id: 'i2', category_id: 'c1', parent_item_id: 'missing', name: 'Child' },
      ],
      fields: [],
    });
    expect(() => validateAndParseBackup(brokenParent, 'bad.json', false)).toThrow(
      'missing parent item',
    );
  });
});
