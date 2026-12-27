export type FieldType =
  | 'text'
  | 'multiline'
  | 'email'
  | 'password'
  | 'phone'
  | 'url'
  | 'number'
  | 'date';

export type ThemeMode = 'light' | 'dark' | 'system';

export type SortOption =
  | 'custom'
  | 'name_asc'
  | 'name_desc'
  | 'created_desc'
  | 'updated_desc';

export type SearchFilter = 'all' | 'categories' | 'items' | 'fields';

export interface Category {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  isFavorite: boolean;
  displayOrder: number;
  createdAt: number;
  updatedAt: number;
  itemCount?: number;
}

export interface Item {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  icon: string;
  isFavorite: boolean;
  displayOrder: number;
  createdAt: number;
  updatedAt: number;
  fieldCount?: number;
  categoryName?: string;
  categoryColor?: string;
}

export interface FieldValueItem {
  id: string;
  value: string;
}

export interface FieldEntry {
  id: string;
  label: string;
  fieldType: FieldType;
  isSensitive: boolean;
  values: FieldValueItem[];
}

export interface Field {
  id: string;
  itemId: string;
  cardTitle?: string | null;
  label: string;
  value: string;
  fieldType: FieldType;
  isSensitive: boolean;
  entries?: FieldEntry[];
  displayOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface DashboardStats {
  totalCategories: number;
  totalItems: number;
  totalFields: number;
  totalFavorites: number;
}

export interface SearchResult {
  kind: 'category' | 'item' | 'field';
  id: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  itemId?: string;
  itemName?: string;
  itemIcon?: string;
  fieldLabel?: string;
  fieldValuePreview?: string;
  fieldType?: FieldType;
  isSensitive?: boolean;
  matchedIn: 'name' | 'description' | 'label' | 'value';
}

export interface AppSettings {
  themeMode: ThemeMode;
  appLockEnabled: boolean;
  pinHash: string | null;
  biometricEnabled: boolean;
  autoLockSeconds: number;
  clipboardClearSeconds: number;
  screenSecurityEnabled: boolean;
  categorySort: SortOption;
  itemSort: SortOption;
}

export interface BackupPayload {
  format: 'infostack-backup';
  version: number;
  exportedAt: number;
  appVersion: string;
  includesSecrets: boolean;
  categories: Array<{
    id: string;
    name: string;
    description: string | null;
    icon: string;
    color: string;
    is_favorite: number;
    display_order: number;
    created_at: number;
    updated_at: number;
  }>;
  items: Array<{
    id: string;
    category_id: string;
    name: string;
    description: string | null;
    icon: string;
    is_favorite: number;
    display_order: number;
    created_at: number;
    updated_at: number;
  }>;
  fields: Array<{
    id: string;
    item_id: string;
    card_title?: string | null;
    label: string;
    value: string;
    field_type: FieldType;
    is_sensitive: number;
    entries?: FieldEntry[];
    display_order: number;
    created_at: number;
    updated_at: number;
  }>;
}

export interface BackupSummary {
  fileName: string;
  exportedAt: number;
  appVersion: string;
  isEncrypted: boolean;
  includesSecrets: boolean;
  categoryCount: number;
  itemCount: number;
  fieldCount: number;
  sensitiveFieldCount: number;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

export type RootTabParamList = {
  HomeTab: undefined;
  SearchTab: undefined;
  FavoritesTab: undefined;
  SettingsTab: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  CategoryForm: { categoryId?: string } | undefined;
  CategoryDetail: { categoryId: string };
  ItemForm: { categoryId?: string; itemId?: string };
  ItemDetail: { itemId: string; highlightFieldId?: string };
  FieldForm: { itemId: string; fieldId?: string };
  PinSetup: { mode: 'enable' | 'change' | 'disable' };
  BackupRestore: undefined;
};
