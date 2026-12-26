import { searchAll } from '../src/database/repositories/searchRepository';
import { InfoStackDatabase } from '../src/native/modules';

jest.mock('../src/native/modules', () => ({
  InfoStackDatabase: {
    query: jest.fn(),
    execute: jest.fn(),
    runTransaction: jest.fn(),
  },
}));

describe('search security', () => {
  test('excludes sensitive field values from SQL search and masks previews', async () => {
    const queryMock = InfoStackDatabase.query as jest.Mock;
    queryMock
      .mockResolvedValueOnce([]) // categories
      .mockResolvedValueOnce([]) // items
      .mockResolvedValueOnce([
        {
          id: 'fld_pw',
          item_id: 'itm_1',
          label: 'Password',
          value: 'v1:iv:ciphertext',
          field_type: 'password',
          is_sensitive: 1,
          item_name: 'Google',
          item_icon: 'mail',
          category_id: 'cat_1',
          category_name: 'Social',
          category_color: '#5267E8',
          category_icon: 'share-2',
        },
      ]);

    const results = await searchAll('pass', 'all');
    const fieldSql = queryMock.mock.calls[2][0] as string;
    expect(fieldSql).toContain('f.is_sensitive = 0');
    expect(fieldSql).toContain("f.field_type != 'password'");
    expect(results).toHaveLength(1);
    expect(results[0].fieldValuePreview).toBe('••••••••');
    expect(results[0].isSensitive).toBe(true);
  });
});
