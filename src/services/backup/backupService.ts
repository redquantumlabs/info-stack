import { InfoStackSystem } from '../../native/modules';
import {
  loadDataSnapshot,
  mutateData,
  StoredCategory,
  StoredField,
  StoredItem,
} from '../../storage/localStore';
import { BackupPayload, BackupSummary, FieldEntry, FieldType } from '../../types';
import { getBackupFilename } from '../../utils/format';
import { getStoredFieldEntries } from '../../utils/fieldEntries';
import {
  decryptBackupPayload,
  decryptFieldValue,
  encryptBackupPayload,
  encryptFieldValue,
} from '../encryption/encryptionService';

const VALID_FIELD_TYPES: FieldType[] = [
  'text',
  'multiline',
  'email',
  'password',
  'phone',
  'url',
  'number',
  'date',
];

export interface ExportBackupResult {
  saved: boolean;
  cancelled: boolean;
  fileName?: string;
  categoryCount: number;
  itemCount: number;
  fieldCount: number;
  includesSecrets: boolean;
}

export interface ParsedBackup {
  payload: BackupPayload;
  summary: BackupSummary;
}

export async function exportBackup(options: {
  includeSecrets: boolean;
  password?: string;
}): Promise<ExportBackupResult> {
  const appInfo = await InfoStackSystem.getAppInfo();
  const snapshot = await loadDataSnapshot();

  const categories = [...snapshot.categories].sort(
    (a, b) => a.display_order - b.display_order || a.created_at - b.created_at,
  );
  const items = [...snapshot.items].sort(
    (a, b) => a.display_order - b.display_order || a.created_at - b.created_at,
  );
  const rawFields = [...snapshot.fields].sort(
    (a, b) => a.display_order - b.display_order || a.created_at - b.created_at,
  );

  const fields: BackupPayload['fields'] = [];
  for (const f of rawFields) {
    const entries = getStoredFieldEntries(f);
    const outEntries: FieldEntry[] = [];
    for (const entry of entries) {
      const sensitive = entry.isSensitive || entry.fieldType === 'password';
      const outValues = [];
      for (const v of entry.values) {
        if (!sensitive) {
          outValues.push({ ...v });
        } else if (options.includeSecrets) {
          const plain = v.value ? await decryptFieldValue(v.value) : '';
          outValues.push({ ...v, value: plain });
        } else {
          outValues.push({ ...v, value: '' });
        }
      }
      outEntries.push({
        ...entry,
        isSensitive: sensitive,
        values: outValues,
      });
    }

    const first = outEntries[0];
    const anySensitive = outEntries.some(e => e.isSensitive);
    fields.push({
      ...f,
      category_id: f.category_id ?? null,
      card_title: f.card_title ?? null,
      label: first?.label ?? f.label,
      value: first?.values[0]?.value ?? '',
      field_type: first?.fieldType ?? f.field_type,
      is_sensitive: anySensitive ? 1 : 0,
      entries: outEntries,
    });
  }

  const payload: BackupPayload = {
    format: 'infostack-backup',
    version: 1,
    exportedAt: Date.now(),
    appVersion: appInfo.versionName,
    includesSecrets: options.includeSecrets,
    categories,
    items,
    fields,
  };

  let content = JSON.stringify(payload, null, 2);
  if (options.includeSecrets) {
    if (!options.password || options.password.length < 4) {
      throw new Error(
        'Password must be at least 4 characters for encrypted backups.',
      );
    }
    content = await encryptBackupPayload(content, options.password);
  }

  const fileName = getBackupFilename(options.includeSecrets);
  const result = await InfoStackSystem.saveDocument(
    fileName,
    content,
    'application/json',
  );

  return {
    saved: result.saved,
    cancelled: result.cancelled,
    fileName: result.name ?? fileName,
    categoryCount: categories.length,
    itemCount: items.length,
    fieldCount: fields.length,
    includesSecrets: options.includeSecrets,
  };
}

export function isEncryptedBackupContent(content: string): boolean {
  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    return parsed?.format === 'infostack-encrypted-backup';
  } catch {
    return false;
  }
}

export function validateAndParseBackup(
  content: string,
  fileName: string,
  isEncrypted: boolean,
): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup structure.');
  }

  const data = raw as Partial<BackupPayload>;
  if (data.format !== 'infostack-backup') {
    throw new Error('This file is not an Info Stack backup.');
  }
  if (
    !Array.isArray(data.categories) ||
    !Array.isArray(data.items) ||
    !Array.isArray(data.fields)
  ) {
    throw new Error('Backup is missing required categories, items, or fields.');
  }

  const categoryIds = new Set<string>();
  for (const c of data.categories) {
    if (!c || typeof c.id !== 'string' || typeof c.name !== 'string') {
      throw new Error('Backup contains an invalid category entry.');
    }
    categoryIds.add(c.id);
  }

  const itemIds = new Set<string>();
  for (const i of data.items) {
    if (
      !i ||
      typeof i.id !== 'string' ||
      typeof i.category_id !== 'string' ||
      typeof i.name !== 'string'
    ) {
      throw new Error('Backup contains an invalid item entry.');
    }
    if (!categoryIds.has(i.category_id)) {
      throw new Error('Backup contains an item referencing a missing category.');
    }
    itemIds.add(i.id);
  }

  for (const i of data.items) {
    if (i.parent_item_id && !itemIds.has(i.parent_item_id)) {
      throw new Error(
        'Backup contains a nested item referencing a missing parent item.',
      );
    }
  }

  let sensitiveFieldCount = 0;
  for (const f of data.fields) {
    if (
      !f ||
      typeof f.id !== 'string' ||
      typeof f.item_id !== 'string' ||
      typeof f.label !== 'string' ||
      typeof f.value !== 'string'
    ) {
      throw new Error('Backup contains an invalid field entry.');
    }
    const isDirectCategoryField = !f.item_id && Boolean(f.category_id);
    if (isDirectCategoryField) {
      if (!categoryIds.has(f.category_id!)) {
        throw new Error(
          'Backup contains a direct field referencing a missing category.',
        );
      }
    } else if (!itemIds.has(f.item_id)) {
      throw new Error('Backup contains a field referencing a missing item.');
    }
    if (!VALID_FIELD_TYPES.includes(f.field_type)) {
      f.field_type = 'text';
    }
    if (Array.isArray(f.entries)) {
      for (const e of f.entries) {
        if (!e || typeof e.label !== 'string' || !Array.isArray(e.values)) {
          throw new Error('Backup contains an invalid multi-field entry.');
        }
        if (!VALID_FIELD_TYPES.includes(e.fieldType)) {
          e.fieldType = 'text';
        }
        if (e.isSensitive || e.fieldType === 'password') {
          sensitiveFieldCount++;
        }
      }
    } else if (f.is_sensitive === 1 || f.field_type === 'password') {
      sensitiveFieldCount++;
    }
  }

  const payload: BackupPayload = {
    format: 'infostack-backup',
    version: typeof data.version === 'number' ? data.version : 1,
    exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : Date.now(),
    appVersion: typeof data.appVersion === 'string' ? data.appVersion : 'Unknown',
    includesSecrets: Boolean(data.includesSecrets),
    categories: data.categories,
    items: data.items,
    fields: data.fields,
  };

  return {
    payload,
    summary: {
      fileName,
      exportedAt: payload.exportedAt,
      appVersion: payload.appVersion,
      isEncrypted,
      includesSecrets: payload.includesSecrets,
      categoryCount: payload.categories.length,
      itemCount: payload.items.length,
      fieldCount: payload.fields.length,
      sensitiveFieldCount,
    },
  };
}

export async function decryptAndParseBackup(
  envelopeJson: string,
  fileName: string,
  password: string,
): Promise<ParsedBackup> {
  const plainJson = await decryptBackupPayload(envelopeJson, password);
  return validateAndParseBackup(plainJson, fileName, true);
}

export async function applyRestore(
  payload: BackupPayload,
  mode: 'merge' | 'replace',
): Promise<void> {
  const encryptedFields: StoredField[] = [];
  for (const f of payload.fields) {
    const rawEntries = getStoredFieldEntries(f);
    const encEntries: FieldEntry[] = [];
    for (const entry of rawEntries) {
      const sensitive = entry.isSensitive || entry.fieldType === 'password';
      const encValues = [];
      for (const v of entry.values) {
        const storedVal =
          sensitive && v.value ? await encryptFieldValue(v.value) : v.value;
        encValues.push({ id: v.id, value: storedVal });
      }
      encEntries.push({
        id: entry.id,
        label: entry.label,
        fieldType: entry.fieldType,
        isSensitive: sensitive,
        values: encValues,
      });
    }
    const first = encEntries[0];
    const anySensitive = encEntries.some(e => e.isSensitive);
    encryptedFields.push({
      id: f.id,
      item_id: f.item_id,
      category_id: f.item_id ? null : f.category_id ?? null,
      card_title: f.card_title ?? null,
      label: first?.label ?? f.label,
      value: first?.values[0]?.value ?? f.value,
      field_type: first?.fieldType ?? f.field_type,
      is_sensitive: anySensitive ? 1 : 0,
      entries: encEntries,
      display_order: Number(f.display_order) || 0,
      created_at: Number(f.created_at) || Date.now(),
      updated_at: Number(f.updated_at) || Date.now(),
    });
  }

  await mutateData(draft => {
    if (mode === 'replace') {
      draft.categories = [];
      draft.items = [];
      draft.fields = [];
    }

    const catMap = new Map<string, StoredCategory>(
      draft.categories.map(c => [c.id, c]),
    );
    for (const c of payload.categories) {
      catMap.set(c.id, {
        id: c.id,
        name: c.name,
        description: c.description ?? null,
        icon: c.icon || 'folder',
        color: c.color || '#5267E8',
        is_favorite: c.is_favorite ? 1 : 0,
        display_order: Number(c.display_order) || 0,
        created_at: Number(c.created_at) || Date.now(),
        updated_at: Number(c.updated_at) || Date.now(),
      });
    }
    draft.categories = Array.from(catMap.values());

    const itemMap = new Map<string, StoredItem>(
      draft.items.map(i => [i.id, i]),
    );
    for (const i of payload.items) {
      itemMap.set(i.id, {
        id: i.id,
        category_id: i.category_id,
        parent_item_id: i.parent_item_id ?? null,
        name: i.name,
        description: i.description ?? null,
        icon: i.icon || 'file-text',
        is_favorite: i.is_favorite ? 1 : 0,
        display_order: Number(i.display_order) || 0,
        created_at: Number(i.created_at) || Date.now(),
        updated_at: Number(i.updated_at) || Date.now(),
      });
    }
    draft.items = Array.from(itemMap.values());

    const fieldMap = new Map<string, StoredField>(
      draft.fields.map(f => [f.id, f]),
    );
    for (const f of encryptedFields) {
      const existing = fieldMap.get(f.id);
      if (
        mode === 'merge' &&
        existing &&
        f.is_sensitive === 1 &&
        !payload.includesSecrets
      ) {
        continue;
      }
      fieldMap.set(f.id, f);
    }
    draft.fields = Array.from(fieldMap.values());
  });
}

export async function pickBackupDocument() {
  return InfoStackSystem.openDocument();
}
