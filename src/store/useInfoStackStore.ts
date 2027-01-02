import { create } from 'zustand';
import {
  AppSettings,
  Category,
  DashboardStats,
  Field,
  FieldEntry,
  FieldType,
  Item,
  SortOption,
  ToastMessage,
} from '../types';
import * as categoryRepo from '../database/repositories/categoryRepository';
import * as itemRepo from '../database/repositories/itemRepository';
import * as fieldRepo from '../database/repositories/fieldRepository';
import * as settingsRepo from '../database/repositories/settingsRepository';
import { setScreenSecurity } from '../services/encryption/encryptionService';

interface InfoStackState {
  initialized: boolean;
  isLocked: boolean;
  loading: boolean;
  categories: Category[];
  favoriteCategories: Category[];
  favoriteItems: Item[];
  stats: DashboardStats;
  settings: AppSettings;
  toast: ToastMessage | null;
  dataRevision: number;

  initialize: () => Promise<void>;
  refreshAll: () => Promise<void>;
  setLocked: (locked: boolean) => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  clearToast: () => void;

  // Settings
  updateSetting: <K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K],
  ) => Promise<void>;
  clearAllData: () => Promise<void>;

  // Categories
  createCategory: (input: {
    name: string;
    description?: string | null;
    icon: string;
    color: string;
    isFavorite?: boolean;
  }) => Promise<Category>;
  updateCategory: (
    id: string,
    updates: {
      name?: string;
      description?: string | null;
      icon?: string;
      color?: string;
      isFavorite?: boolean;
    },
  ) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  toggleCategoryFavorite: (category: Category) => Promise<void>;
  reorderCategories: (orderedIds: string[]) => Promise<void>;

  // Items
  createItem: (input: {
    categoryId: string;
    parentItemId?: string | null;
    name: string;
    description?: string | null;
    icon: string;
    isFavorite?: boolean;
  }) => Promise<Item>;
  updateItem: (
    id: string,
    updates: {
      categoryId?: string;
      parentItemId?: string | null;
      name?: string;
      description?: string | null;
      icon?: string;
      isFavorite?: boolean;
    },
  ) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  duplicateItem: (id: string) => Promise<Item | null>;
  moveItem: (
    itemId: string,
    destination: { categoryId: string; parentItemId?: string | null },
  ) => Promise<void>;
  toggleItemFavorite: (item: Item) => Promise<void>;
  reorderItems: (orderedIds: string[]) => Promise<void>;

  // Fields
  createField: (input: {
    itemId?: string;
    categoryId?: string | null;
    cardTitle?: string | null;
    label: string;
    value: string;
    fieldType: FieldType;
    isSensitive?: boolean;
    entries?: FieldEntry[];
  }) => Promise<Field>;
  updateField: (
    id: string,
    updates: {
      cardTitle?: string | null;
      label: string;
      value: string;
      fieldType: FieldType;
      isSensitive?: boolean;
      entries?: FieldEntry[];
    },
  ) => Promise<void>;
  deleteField: (id: string) => Promise<void>;
  duplicateField: (id: string) => Promise<Field | null>;
  moveField: (
    fieldId: string,
    destination: { categoryId?: string | null; itemId?: string | null },
  ) => Promise<void>;
  reorderFields: (
    owner: { itemId?: string; categoryId?: string },
    orderedIds: string[],
  ) => Promise<void>;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;
let toastSeq = 1;

export const useInfoStackStore = create<InfoStackState>((set, get) => ({
  initialized: false,
  isLocked: false,
  loading: false,
  categories: [],
  favoriteCategories: [],
  favoriteItems: [],
  stats: {
    totalCategories: 0,
    totalItems: 0,
    totalFields: 0,
    totalFavorites: 0,
  },
  settings: settingsRepo.DEFAULT_SETTINGS,
  toast: null,
  dataRevision: 0,

  initialize: async () => {
    set({ loading: true });
    try {
      const settings = await settingsRepo.loadSettings();
      await setScreenSecurity(settings.screenSecurityEnabled);

      const [categories, favoriteCategories, favoriteItems, stats] =
        await Promise.all([
          categoryRepo.getAllCategories(settings.categorySort),
          categoryRepo.getFavoriteCategories(settings.categorySort),
          itemRepo.getFavoriteItems(settings.itemSort),
          categoryRepo.getDashboardStats(),
        ]);

      const shouldLock = Boolean(settings.appLockEnabled && settings.pinHash);

      set({
        settings,
        categories,
        favoriteCategories,
        favoriteItems,
        stats,
        isLocked: shouldLock,
        initialized: true,
        loading: false,
      });
    } catch {
      set({ initialized: true, loading: false });
      get().showToast('Could not initialize local storage.', 'error');
    }
  },

  refreshAll: async () => {
    const { settings } = get();
    const [categories, favoriteCategories, favoriteItems, stats] =
      await Promise.all([
        categoryRepo.getAllCategories(settings.categorySort),
        categoryRepo.getFavoriteCategories(settings.categorySort),
        itemRepo.getFavoriteItems(settings.itemSort),
        categoryRepo.getDashboardStats(),
      ]);
    set(state => ({
      categories,
      favoriteCategories,
      favoriteItems,
      stats,
      dataRevision: state.dataRevision + 1,
    }));
  },

  setLocked: locked => set({ isLocked: locked }),

  showToast: (text, tone = 'info') => {
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    const id = toastSeq++;
    set({ toast: { id, text, tone } });
    toastTimer = setTimeout(() => {
      const current = get().toast;
      if (current && current.id === id) {
        set({ toast: null });
      }
    }, 2600);
  },

  clearToast: () => {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    set({ toast: null });
  },

  updateSetting: async (key, value) => {
    await settingsRepo.saveSetting(key, value);
    set(state => ({
      settings: { ...state.settings, [key]: value },
    }));
    if (key === 'screenSecurityEnabled') {
      await setScreenSecurity(Boolean(value));
    }
    if (key === 'categorySort' || key === 'itemSort') {
      await get().refreshAll();
    }
  },

  clearAllData: async () => {
    await settingsRepo.clearAllUserData();
    await get().refreshAll();
    get().showToast('All data cleared', 'success');
  },

  createCategory: async input => {
    const created = await categoryRepo.createCategory(input);
    await get().refreshAll();
    get().showToast(`Category "${created.name}" created`, 'success');
    return created;
  },

  updateCategory: async (id, updates) => {
    await categoryRepo.updateCategory(id, updates);
    await get().refreshAll();
    get().showToast('Category updated', 'success');
  },

  deleteCategory: async id => {
    await categoryRepo.deleteCategory(id);
    await get().refreshAll();
    get().showToast('Category deleted', 'success');
  },

  toggleCategoryFavorite: async category => {
    const next = !category.isFavorite;
    await categoryRepo.updateCategory(category.id, { isFavorite: next });
    await get().refreshAll();
    get().showToast(
      next ? 'Added to Favorites' : 'Removed from Favorites',
      'info',
    );
  },

  reorderCategories: async orderedIds => {
    await categoryRepo.reorderCategories(orderedIds);
    await settingsRepo.saveSetting('categorySort', 'custom' as SortOption);
    set(state => ({
      settings: { ...state.settings, categorySort: 'custom' },
    }));
    await get().refreshAll();
  },

  createItem: async input => {
    const created = await itemRepo.createItem(input);
    await get().refreshAll();
    get().showToast(`Item "${created.name}" created`, 'success');
    return created;
  },

  updateItem: async (id, updates) => {
    await itemRepo.updateItem(id, updates);
    await get().refreshAll();
    get().showToast('Item updated', 'success');
  },

  deleteItem: async id => {
    await itemRepo.deleteItem(id);
    await get().refreshAll();
    get().showToast('Item deleted', 'success');
  },

  duplicateItem: async id => {
    const copy = await itemRepo.duplicateItem(id);
    await get().refreshAll();
    if (copy) {
      get().showToast(`Duplicated "${copy.name}"`, 'success');
    }
    return copy;
  },

  moveItem: async (itemId, destination) => {
    await itemRepo.moveItem(itemId, destination);
    await get().refreshAll();
    get().showToast('Item moved successfully', 'success');
  },

  toggleItemFavorite: async item => {
    const next = !item.isFavorite;
    await itemRepo.updateItem(item.id, { isFavorite: next });
    await get().refreshAll();
    get().showToast(
      next ? 'Added to Favorites' : 'Removed from Favorites',
      'info',
    );
  },

  reorderItems: async orderedIds => {
    await itemRepo.reorderItems(orderedIds);
    await settingsRepo.saveSetting('itemSort', 'custom' as SortOption);
    set(state => ({
      settings: { ...state.settings, itemSort: 'custom' },
    }));
    await get().refreshAll();
  },

  createField: async input => {
    const created = await fieldRepo.createField(input);
    await get().refreshAll();
    const entryCount = created.entries?.length ?? 1;
    get().showToast(
      entryCount > 1
        ? `Card with ${entryCount} fields added`
        : `Field "${created.label}" added`,
      'success',
    );
    return created;
  },

  updateField: async (id, updates) => {
    await fieldRepo.updateField(id, updates);
    await get().refreshAll();
    get().showToast('Field updated', 'success');
  },

  deleteField: async id => {
    await fieldRepo.deleteField(id);
    await get().refreshAll();
    get().showToast('Field deleted', 'success');
  },

  duplicateField: async id => {
    const copy = await fieldRepo.duplicateField(id);
    await get().refreshAll();
    if (copy) {
      get().showToast('Field duplicated', 'success');
    }
    return copy;
  },

  moveField: async (fieldId, destination) => {
    await fieldRepo.moveField(fieldId, destination);
    await get().refreshAll();
    get().showToast('Moved successfully', 'success');
  },

  reorderFields: async (owner, orderedIds) => {
    await fieldRepo.reorderFields(owner, orderedIds);
    await get().refreshAll();
  },
}));
