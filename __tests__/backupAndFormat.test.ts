import {
  isEncryptedBackupContent,
  validateAndParseBackup,
} from '../src/services/backup/backupService';
import {
  getAutoLockLabel,
  getClipboardLabel,
  maskSecret,
  normalizeUrl,
} from '../src/utils/format';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

jest.mock('react-native', () => ({
  NativeModules: {
    InfoStackSecurity: {
      encrypt: jest.fn(),
      decrypt: jest.fn(),
      hashPin: jest.fn(),
      verifyPin: jest.fn(),
      encryptWithPassword: jest.fn(),
      decryptWithPassword: jest.fn(),
      randomBytesHex: jest.fn(),
      setFlagSecure: jest.fn(),
    },
    InfoStackBiometric: { isAvailable: jest.fn(), authenticate: jest.fn() },
    InfoStackSystem: {
      copyToClipboard: jest.fn(),
      clearClipboard: jest.fn(),
      saveDocument: jest.fn(),
      openDocument: jest.fn(),
      shareText: jest.fn(),
      getAppInfo: jest.fn(),
    },
  },
}));

describe('format helpers', () => {
  test('maskSecret always obscures text', () => {
    expect(maskSecret('supersecret')).not.toContain('super');
    expect(maskSecret('')).toBe('••••••••');
  });

  test('normalizeUrl prepends https:// when missing', () => {
    expect(normalizeUrl('example.com')).toBe('https://example.com');
    expect(normalizeUrl('http://192.168.1.1')).toBe('http://192.168.1.1');
    expect(normalizeUrl('https://google.com')).toBe('https://google.com');
  });

  test('labels format durations cleanly', () => {
    expect(getAutoLockLabel(0)).toBe('Immediately');
    expect(getAutoLockLabel(30)).toBe('30 sec');
    expect(getAutoLockLabel(300)).toBe('5 min');
    expect(getClipboardLabel(0)).toBe('Never');
    expect(getClipboardLabel(60)).toBe('1 min');
  });
});

describe('backup validation', () => {
  test('detects encrypted backup envelope', () => {
    expect(
      isEncryptedBackupContent(
        JSON.stringify({ format: 'infostack-encrypted-backup', version: 1 }),
      ),
    ).toBe(true);
    expect(
      isEncryptedBackupContent(JSON.stringify({ format: 'infostack-backup' })),
    ).toBe(false);
    expect(isEncryptedBackupContent('not-json')).toBe(false);
  });

  test('validates well-formed backup and counts sensitive fields', () => {
    const json = JSON.stringify({
      format: 'infostack-backup',
      version: 1,
      exportedAt: 1700000000000,
      appVersion: '1.0.0',
      includesSecrets: false,
      categories: [
        {
          id: 'cat_1',
          name: 'Social',
          description: null,
          icon: 'globe',
          color: '#5267E8',
          is_favorite: 1,
          display_order: 0,
          created_at: 1700000000000,
          updated_at: 1700000000000,
        },
      ],
      items: [
        {
          id: 'itm_1',
          category_id: 'cat_1',
          name: 'Google',
          description: null,
          icon: 'mail',
          is_favorite: 0,
          display_order: 0,
          created_at: 1700000000000,
          updated_at: 1700000000000,
        },
      ],
      fields: [
        {
          id: 'fld_1',
          item_id: 'itm_1',
          label: 'Email',
          value: 'demo@example.com',
          field_type: 'email',
          is_sensitive: 0,
          display_order: 0,
          created_at: 1700000000000,
          updated_at: 1700000000000,
        },
        {
          id: 'fld_2',
          item_id: 'itm_1',
          label: 'Password',
          value: '',
          field_type: 'password',
          is_sensitive: 1,
          display_order: 1,
          created_at: 1700000000000,
          updated_at: 1700000000000,
        },
      ],
    });

    const parsed = validateAndParseBackup(json, 'test.json', false);
    expect(parsed.summary.categoryCount).toBe(1);
    expect(parsed.summary.itemCount).toBe(1);
    expect(parsed.summary.fieldCount).toBe(2);
    expect(parsed.summary.sensitiveFieldCount).toBe(1);
  });

  test('rejects invalid JSON and broken foreign keys', () => {
    expect(() => validateAndParseBackup('{bad', 'bad.json', false)).toThrow(
      'not valid JSON',
    );
    expect(() =>
      validateAndParseBackup(JSON.stringify({ format: 'other' }), 'x.json', false),
    ).toThrow('not an Info Stack backup');
    expect(() =>
      validateAndParseBackup(
        JSON.stringify({
          format: 'infostack-backup',
          categories: [],
          items: [{ id: 'i1', category_id: 'missing', name: 'Item' }],
          fields: [],
        }),
        'broken.json',
        false,
      ),
    ).toThrow('missing category');
  });
});
