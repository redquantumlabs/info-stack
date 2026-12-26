import { InfoStackDatabase, TransactionStatement } from '../../native/modules';
import { Field, FieldType } from '../../types';
import { generateId } from '../../utils/id';
import {
  decryptFieldValue,
  encryptFieldValue,
} from '../../services/encryption/encryptionService';

interface FieldRow {
  id: string;
  item_id: string;
  label: string;
  value: string;
  field_type: FieldType;
  is_sensitive: number;
  display_order: number;
  created_at: number;
  updated_at: number;
}

async function mapRowDecrypted(row: FieldRow): Promise<Field> {
  const isSensitive = row.is_sensitive === 1 || row.field_type === 'password';
  let value = row.value;
  if (isSensitive && value) {
    try {
      value = await decryptFieldValue(value);
    } catch {
      value = '';
    }
  }
  return {
    id: row.id,
    itemId: row.item_id,
    label: row.label,
    value,
    fieldType: row.field_type,
    isSensitive,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getFieldsByItemId(itemId: string): Promise<Field[]> {
  const rows = await InfoStackDatabase.query<FieldRow>(
    `SELECT * FROM fields
     WHERE item_id = ?
     ORDER BY display_order ASC, created_at ASC`,
    [itemId],
  );
  return Promise.all(rows.map(mapRowDecrypted));
}

export async function getFieldById(id: string): Promise<Field | null> {
  const rows = await InfoStackDatabase.query<FieldRow>(
    'SELECT * FROM fields WHERE id = ?',
    [id],
  );
  if (rows.length === 0) {
    return null;
  }
  return mapRowDecrypted(rows[0]);
}

export async function createField(input: {
  itemId: string;
  label: string;
  value: string;
  fieldType: FieldType;
  isSensitive?: boolean;
}): Promise<Field> {
  const now = Date.now();
  const id = await generateId('fld');
  const isSensitive =
    input.fieldType === 'password' ? true : Boolean(input.isSensitive);
  const storedValue = isSensitive
    ? await encryptFieldValue(input.value)
    : input.value;

  const maxRows = await InfoStackDatabase.query<{ max_order: number | null }>(
    'SELECT MAX(display_order) AS max_order FROM fields WHERE item_id = ?',
    [input.itemId],
  );
  const nextOrder = (maxRows[0]?.max_order ?? -1) + 1;

  await InfoStackDatabase.runTransaction([
    {
      sql: `INSERT INTO fields (id, item_id, label, value, field_type, is_sensitive, display_order, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        id,
        input.itemId,
        input.label.trim(),
        storedValue,
        input.fieldType,
        isSensitive ? 1 : 0,
        nextOrder,
        now,
        now,
      ],
    },
    {
      sql: 'UPDATE items SET updated_at = ? WHERE id = ?',
      params: [now, input.itemId],
    },
  ]);

  return {
    id,
    itemId: input.itemId,
    label: input.label.trim(),
    value: input.value,
    fieldType: input.fieldType,
    isSensitive,
    displayOrder: nextOrder,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateField(
  id: string,
  updates: {
    label: string;
    value: string;
    fieldType: FieldType;
    isSensitive?: boolean;
  },
): Promise<void> {
  const existingRows = await InfoStackDatabase.query<{ item_id: string }>(
    'SELECT item_id FROM fields WHERE id = ?',
    [id],
  );
  const itemId = existingRows[0]?.item_id;
  const now = Date.now();
  const isSensitive =
    updates.fieldType === 'password' ? true : Boolean(updates.isSensitive);
  const storedValue = isSensitive
    ? await encryptFieldValue(updates.value)
    : updates.value;

  const statements: TransactionStatement[] = [
    {
      sql: `UPDATE fields
            SET label = ?, value = ?, field_type = ?, is_sensitive = ?, updated_at = ?
            WHERE id = ?`,
      params: [
        updates.label.trim(),
        storedValue,
        updates.fieldType,
        isSensitive ? 1 : 0,
        now,
        id,
      ],
    },
  ];
  if (itemId) {
    statements.push({
      sql: 'UPDATE items SET updated_at = ? WHERE id = ?',
      params: [now, itemId],
    });
  }
  await InfoStackDatabase.runTransaction(statements);
}

export async function deleteField(id: string): Promise<void> {
  const existingRows = await InfoStackDatabase.query<{ item_id: string }>(
    'SELECT item_id FROM fields WHERE id = ?',
    [id],
  );
  const itemId = existingRows[0]?.item_id;
  const statements: TransactionStatement[] = [
    { sql: 'DELETE FROM fields WHERE id = ?', params: [id] },
  ];
  if (itemId) {
    statements.push({
      sql: 'UPDATE items SET updated_at = ? WHERE id = ?',
      params: [Date.now(), itemId],
    });
  }
  await InfoStackDatabase.runTransaction(statements);
}

export async function duplicateField(id: string): Promise<Field | null> {
  const source = await getFieldById(id);
  if (!source) {
    return null;
  }
  return createField({
    itemId: source.itemId,
    label: `${source.label} (Copy)`,
    value: source.value,
    fieldType: source.fieldType,
    isSensitive: source.isSensitive,
  });
}

export async function reorderFields(
  itemId: string,
  orderedIds: string[],
): Promise<void> {
  const now = Date.now();
  const statements: TransactionStatement[] = orderedIds.map((id, index) => ({
    sql: 'UPDATE fields SET display_order = ?, updated_at = ? WHERE id = ?',
    params: [index, now, id],
  }));
  statements.push({
    sql: 'UPDATE items SET updated_at = ? WHERE id = ?',
    params: [now, itemId],
  });
  await InfoStackDatabase.runTransaction(statements);
}
