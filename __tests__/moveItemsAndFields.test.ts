import {
  createCategory,
  getCategoryById,
} from '../src/database/repositories/categoryRepository';
import {
  createItem,
  getChildItems,
  getDescendantItemIds,
  getItemById,
  moveItem,
} from '../src/database/repositories/itemRepository';
import {
  createField,
  getFieldById,
  getFieldsByCategoryId,
  getFieldsByItemId,
  moveField,
} from '../src/database/repositories/fieldRepository';
import { resetMemoryCache } from '../src/storage/localStore';

const mockMoveStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockMoveStore.get(key) ?? null),
  setItem: jest.fn(async (key: string, val: string) => {
    mockMoveStore.set(key, val);
  }),
  removeItem: jest.fn(async (key: string) => {
    mockMoveStore.delete(key);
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

describe('move items and fields', () => {
  beforeEach(() => {
    mockMoveStore.clear();
    resetMemoryCache();
  });

  test('moves an item with nested subtree across categories and blocks circular moves', async () => {
    const catA = await createCategory({
      name: 'Cat A',
      icon: 'folder',
      color: '#5267E8',
    });
    const catB = await createCategory({
      name: 'Cat B',
      icon: 'folder',
      color: '#10B981',
    });
    const parent = await createItem({
      categoryId: catA.id,
      name: 'Parent',
      icon: 'file-text',
    });
    const child = await createItem({
      categoryId: catA.id,
      parentItemId: parent.id,
      name: 'Child',
      icon: 'file-text',
    });
    const targetParent = await createItem({
      categoryId: catB.id,
      name: 'Target Host',
      icon: 'file-text',
    });

    expect(await getDescendantItemIds(parent.id)).toEqual([child.id]);

    // Circular moves must fail safely
    await expect(
      moveItem(parent.id, { categoryId: catA.id, parentItemId: parent.id }),
    ).rejects.toThrow('Cannot move an item inside itself');
    await expect(
      moveItem(parent.id, { categoryId: catA.id, parentItemId: child.id }),
    ).rejects.toThrow('Cannot move an item inside itself');

    // Move Parent (and nested Child) into Target Host inside Cat B
    await moveItem(parent.id, {
      categoryId: catB.id,
      parentItemId: targetParent.id,
    });

    const movedParent = await getItemById(parent.id);
    const movedChild = await getItemById(child.id);
    expect(movedParent?.categoryId).toBe(catB.id);
    expect(movedParent?.parentItemId).toBe(targetParent.id);
    expect(movedChild?.categoryId).toBe(catB.id);
    expect(movedChild?.parentItemId).toBe(parent.id);
    expect((await getChildItems(targetParent.id)).map(i => i.id)).toEqual([
      parent.id,
    ]);
    expect((await getCategoryById(catA.id))?.itemCount).toBe(0);
    expect((await getCategoryById(catB.id))?.itemCount).toBe(3);

    // Move Parent back out to top-level of Cat A
    await moveItem(parent.id, { categoryId: catA.id, parentItemId: null });
    expect((await getItemById(parent.id))?.parentItemId).toBeNull();
    expect((await getItemById(parent.id))?.categoryId).toBe(catA.id);
    expect((await getItemById(child.id))?.categoryId).toBe(catA.id);
  });

  test('moves encrypted field card between category and child items without losing data', async () => {
    const catA = await createCategory({
      name: 'Cat A',
      icon: 'folder',
      color: '#5267E8',
    });
    const catB = await createCategory({
      name: 'Cat B',
      icon: 'folder',
      color: '#F97316',
    });
    const itemB = await createItem({
      categoryId: catB.id,
      name: 'Vault Item',
      icon: 'lock',
    });

    // Direct field inside Cat A
    const field = await createField({
      categoryId: catA.id,
      cardTitle: 'Secrets',
      label: 'Password',
      value: 'my-real-secret',
      fieldType: 'password',
    });

    // Move direct field from Cat A -> Item B
    await moveField(field.id, { itemId: itemB.id });
    expect(await getFieldsByCategoryId(catA.id)).toHaveLength(0);
    expect(await getFieldsByItemId(itemB.id)).toHaveLength(1);
    expect((await getFieldById(field.id))?.value).toBe('my-real-secret');

    // Move field from Item B -> directly into Cat B
    await moveField(field.id, { categoryId: catB.id, itemId: null });
    expect(await getFieldsByItemId(itemB.id)).toHaveLength(0);
    expect(await getFieldsByCategoryId(catB.id)).toHaveLength(1);
    expect((await getFieldById(field.id))?.value).toBe('my-real-secret');
  });
});
