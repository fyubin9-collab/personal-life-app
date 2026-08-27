import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase } from '../../server/database/connection';

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) {
    const resolved = path.resolve(directory);
    if (!resolved.startsWith(path.resolve(os.tmpdir()))) throw new Error('Refusing to remove a non-temporary test directory.');
    fs.rmSync(resolved, { recursive: true, force: true });
  }
});

describe('SQLite persistence', () => {
  it('keeps data after closing and reopening the database file', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'personal-life-app-'));
    directories.push(directory);
    const databasePath = path.join(directory, 'life.sqlite');
    const first = createDatabase(databasePath);
    first.database.prepare('INSERT INTO memos (id, content, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .run('memo-1', '重新启动后仍然存在', 'now', 'now');
    first.database.close();

    const second = createDatabase(databasePath);
    const memo = second.database.prepare('SELECT content FROM memos WHERE id = ?').get('memo-1');
    expect(memo).toEqual({ content: '重新启动后仍然存在' });
    second.database.close();
  });
});
