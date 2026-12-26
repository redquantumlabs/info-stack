import {
  InfoStackDatabase,
  InfoStackSystem,
  TransactionStatement,
} from '../../native/modules';
import { BackupPayload, BackupSummary, FieldType } from '../../types';
import { getBackupFilename } from '../../utils/format';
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
  const categories = await InfoStackDatabase.query<
    BackupPayload['categories'][number]
  >('SELECT * FROM categories ORDER BY display_order ASC, created_at ASC');
  const items = await InfoStackDatabase.query<BackupPayload['items'][number]>(
    'SELECT * FROM items ORDER BY display_order ASC, created_at ASC',
  );
  const rawFields = await InfoStackDatabase.query<
    BackupPayload['fields'][number]
  >('SELECT * FROM fields ORDER BY display_order ASC, created_at ASC');

  const fields: BackupPayload['fields'] = [];
  for (const f of rawFields) {
    const isSensitive = f.is_sensitive === 1 || f.field_type === 'password';
    if (!isSensitive) {
      fields.push(f);
    } else if (options.includeSecrets) {
      const plain = f.value ? await decryptFieldValue(f.value) : '';
      fields.push({ ...f, value: plain, is_sensitive: 1 });
    } else {
      // Never export plaintext passwords in unencrypted backups
      fields.push({ ...f, value: '', is_sensitive: 1 });
    }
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
      throw new Error('Password must be at least 4 characters for encrypted backups.');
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
    throw new Error('This file is not an InfoStack backup.');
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
    if (!itemIds.has(f.item_id)) {
      throw new Error('Backup contains a field referencing a missing item.');
    }
    if (!VALID_FIELD_TYPES.includes(f.field_type)) {
      f.field_type = 'text';
    }
    if (f.is_sensitive === 1 || f.field_type === 'password') {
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
  const statements: TransactionStatement[] = [];

  if (mode === 'replace') {
    statements.push({ sql: 'DELETE FROM fields' });
    statements.push({ sql: 'DELETE FROM items' });
    statements.push({ sql: 'DELETE FROM categories' });
  }

  for (const c of payload.categories) {
    statements.push({
      sql: `INSERT INTO categories (id, name, description, icon, color, is_favorite, display_order, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              description = excluded.description,
              icon = excluded.icon,
              color = excluded.color,
              is_favorite = excluded.is_favorite,
              display_order = excluded.display_order,
              updated_at = excluded.updated_at`,
      params: [
        c.id,
        c.name,
        c.description ?? null,
        c.icon || 'folder',
        c.color || '#5267E8',
        c.is_favorite ? 1 : 0,
        Number(c.display_order) || 0,
        Number(c.created_at) || Date.now(),
        Number(c.updated_at) || Date.now(),
      ],
    });
  }

  for (const i of payload.items) {
    statements.push({
      sql: `INSERT INTO items (id, category_id, name, description, icon, is_favorite, display_order, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              category_id = excluded.category_id,
              name = excluded.name,
              description = excluded.description,
              icon = excluded.icon,
              is_favorite = excluded.is_favorite,
              display_order = excluded.display_order,
              updated_at = excluded.updated_at`,
      params: [
        i.id,
        i.category_id,
        i.name,
        i.description ?? null,
        i.icon || 'file-text',
        i.is_favorite ? 1 : 0,
        Number(i.display_order) || 0,
        Number(i.created_at) || Date.now(),
        Number(i.updated_at) || Date.now(),
      ],
    });
  }

  for (const f of payload.fields) {
    const isSensitive = f.is_sensitive === 1 || f.field_type === 'password';
    const storedValue =
      isSensitive && f.value ? await encryptFieldValue(f.value) : f.value;

    // On merge, if backup excluded secrets and existing record already has a secret, preserve it
    if (mode === 'merge' && isSensitive && !f.value && !payload.includesSecrets) {
      statements.push({
        sql: `INSERT OR IGNORE INTO fields (id, item_id, label, value, field_type, is_sensitive, display_order, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          f.id,
          f.item_id,
          f.label,
          '',
          f.field_type,
          1,
          Number(f.display_order) || 0,
          Number(f.created_at) || Date.now(),
          Number(f.updated_at) || Date.now(),
        ],
      });
    } else {
      statements.push({
        sql: `INSERT INTO fields (id, item_id, label, value, field_type, is_sensitive, display_order, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                item_id = excluded.item_id,
                label = excluded.label,
                value = excluded.value,
                field_type = excluded.field_type,
                is_sensitive = excluded.is_sensitive,
                display_order = excluded.display_order,
                updated_at = excluded.updated_at`,
        params: [
          f.id,
          f.item_id,
          f.label,
          storedValue,
          f.field_type,
          isSensitive ? 1 : 0,
          Number(f.display_order) || 0,
          Number(f.created_at) || Date.now(),
          Number(f.updated_at) || Date.now(),
        ],
      });
    }
  }

  await InfoStackDatabase.runTransaction(statements);
}

export async function pickBackupDocument() {
  return InfoStackSystem.openDocument();
}
