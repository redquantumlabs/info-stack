import {
  loadRawSettings,
  mutateData,
  saveRawSettings,
} from '../../storage/localStore';
import { AppSettings, SortOption, ThemeMode } from '../../types';

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'system',
  appLockEnabled: false,
  pinHash: null,
  biometricEnabled: false,
  autoLockSeconds: 30,
  clipboardClearSeconds: 30,
  screenSecurityEnabled: true,
  categorySort: 'custom',
  itemSort: 'custom',
};

const VALID_SORTS: SortOption[] = [
  'custom',
  'name_asc',
  'name_desc',
  'created_desc',
  'updated_desc',
];

export async function loadSettings(): Promise<AppSettings> {
  const raw = await loadRawSettings();
  const themeMode: ThemeMode =
    raw.themeMode === 'light' ||
    raw.themeMode === 'dark' ||
    raw.themeMode === 'system'
      ? raw.themeMode
      : DEFAULT_SETTINGS.themeMode;

  return {
    themeMode,
    appLockEnabled: Boolean(raw.appLockEnabled),
    pinHash: typeof raw.pinHash === 'string' ? raw.pinHash : null,
    biometricEnabled: Boolean(raw.biometricEnabled),
    autoLockSeconds:
      typeof raw.autoLockSeconds === 'number'
        ? raw.autoLockSeconds
        : DEFAULT_SETTINGS.autoLockSeconds,
    clipboardClearSeconds:
      typeof raw.clipboardClearSeconds === 'number'
        ? raw.clipboardClearSeconds
        : DEFAULT_SETTINGS.clipboardClearSeconds,
    screenSecurityEnabled:
      typeof raw.screenSecurityEnabled === 'boolean'
        ? raw.screenSecurityEnabled
        : DEFAULT_SETTINGS.screenSecurityEnabled,
    categorySort:
      raw.categorySort && VALID_SORTS.includes(raw.categorySort)
        ? raw.categorySort
        : 'custom',
    itemSort:
      raw.itemSort && VALID_SORTS.includes(raw.itemSort)
        ? raw.itemSort
        : 'custom',
  };
}

export async function saveSetting<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K],
): Promise<void> {
  const current = await loadSettings();
  const next: AppSettings = { ...current, [key]: value };
  await saveRawSettings(next);
}

export async function clearAllUserData(): Promise<void> {
  await mutateData(draft => {
    draft.categories = [];
    draft.items = [];
    draft.fields = [];
  });
}
