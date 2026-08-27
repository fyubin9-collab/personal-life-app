import { describe, expect, it } from 'vitest';
import { createDatabase } from '../../server/database/connection';

describe('database migrations', () => {
  it('creates every first-release table and default settings', () => {
    const context = createDatabase(':memory:');
    const tables = context.database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>;
    const names = new Set(tables.map((table) => table.name));
    for (const required of ['daily_tasks', 'memos', 'workout_templates', 'meal_entries', 'games', 'development_projects', 'development_steps', 'goals', 'settings']) {
      expect(names.has(required)).toBe(true);
    }
    const settings = context.database.prepare("SELECT theme, week_starts_on FROM settings WHERE id = 'default'").get();
    expect(settings).toEqual({ theme: 'system', week_starts_on: 1 });
    context.database.close();
  });

  it('enforces foreign keys and rolls back failed transactions', () => {
    const context = createDatabase(':memory:');
    expect(() => context.database.prepare(`
      INSERT INTO milestones (id, goal_id, name, created_at, updated_at)
      VALUES ('m1', 'missing', '无效里程碑', 'now', 'now')
    `).run()).toThrow();

    const insert = context.database.prepare(`
      INSERT INTO memos (id, content, created_at, updated_at) VALUES (?, ?, ?, ?)
    `);
    expect(() => context.database.transaction(() => {
      insert.run('memo-1', '会被回滚', 'now', 'now');
      throw new Error('stop');
    })()).toThrow('stop');
    expect(context.database.prepare('SELECT COUNT(*) AS count FROM memos').get()).toEqual({ count: 0 });
    context.database.close();
  });
});
