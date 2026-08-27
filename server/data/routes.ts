import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import type { DatabaseContext } from '../database/connection';
import { HttpError } from '../errors';

const TABLES = [
  'settings',
  'workout_templates',
  'workout_template_exercises',
  'workout_schedules',
  'workout_sessions',
  'workout_session_sets',
  'meal_entries',
  'favorite_dishes',
  'dish_ingredients',
  'shopping_items',
  'games',
  'game_schedules',
  'development_projects',
  'development_steps',
  'goals',
  'milestones',
  'goal_actions',
  'memos',
  'daily_tasks',
] as const;

const OPTIONAL_BACKUP_TABLES = new Set<string>(['development_projects', 'development_steps']);

const settingsSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]).optional(),
  defaultTaskDuration: z.number().int().positive().max(1440).optional(),
});

const backupSchema = z.object({
  format: z.literal('personal-life-app-backup'),
  version: z.literal(1),
  createdAt: z.string().datetime(),
  counts: z.record(z.string(), z.number().int().nonnegative()),
  data: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});
const undoSchema = z.object({
  entity: z.enum(['task', 'memo', 'workout-template', 'meal-entry', 'dish', 'shopping-item', 'game', 'development-project', 'development-step', 'goal', 'milestone', 'goal-action']),
  id: z.string().min(1),
});

type Backup = z.infer<typeof backupSchema>;

function settingsMap(row: any) {
  return {
    theme: row.theme,
    weekStartsOn: row.week_starts_on,
    defaultTaskDuration: row.default_task_duration,
    lastBackupAt: row.last_backup_at,
  };
}

function encodeValue(value: unknown) {
  return Buffer.isBuffer(value) ? { __type: 'base64', value: value.toString('base64') } : value;
}

function decodeValue(value: unknown) {
  if (value && typeof value === 'object' && (value as any).__type === 'base64' && typeof (value as any).value === 'string') {
    return Buffer.from((value as any).value, 'base64');
  }
  return value;
}

function createBackup(context: DatabaseContext, createdAt = new Date().toISOString()): Backup {
  const data = Object.fromEntries(TABLES.map((table) => [table, (context.database.prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, unknown>>)
    .map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, encodeValue(value)])))]));
  const counts = Object.fromEntries(TABLES.map((table) => [table, data[table].filter((row: any) => !row.deleted_at).length]));
  return { format: 'personal-life-app-backup', version: 1, createdAt, counts, data };
}

function parseBackup(input: unknown): Backup {
  const backup = backupSchema.parse(input);
  const missing = TABLES.filter((table) => !OPTIONAL_BACKUP_TABLES.has(table) && !Array.isArray(backup.data[table]));
  if (missing.length) throw new HttpError(400, 'INVALID_BACKUP', `备份缺少数据表：${missing.join('、')}。`);
  if (backup.data.settings.length !== 1 || backup.data.settings[0].id !== 'default') {
    throw new HttpError(400, 'INVALID_BACKUP', '备份中的设置数据不完整。');
  }
  OPTIONAL_BACKUP_TABLES.forEach((table) => {
    if (!Array.isArray(backup.data[table])) backup.data[table] = [];
  });
  return backup;
}

function insertTableRows(context: DatabaseContext, table: typeof TABLES[number], rows: Array<Record<string, unknown>>) {
  const columns = (context.database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((item) => item.name);
  const insert = context.database.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`);
  rows.forEach((row) => insert.run(...columns.map((column) => decodeValue(row[column] ?? null))));
}

function restoreBackup(context: DatabaseContext, backup: Backup) {
  try {
    context.database.transaction(() => {
      [...TABLES].reverse().forEach((table) => context.database.prepare(`DELETE FROM ${table}`).run());
      TABLES.forEach((table) => insertTableRows(context, table, backup.data[table]));
      const foreignKeyProblems = context.database.pragma('foreign_key_check') as unknown[];
      if (foreignKeyProblems.length) throw new Error('Foreign key validation failed.');
    })();
  } catch {
    throw new HttpError(400, 'INVALID_BACKUP', '备份内容无法完整恢复，当前数据未被修改。');
  }
}

async function createSafetyCopy(context: DatabaseContext) {
  if (context.databasePath === ':memory:') return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = path.join(path.dirname(context.databasePath), `life.pre-restore-${stamp}.sqlite`);
  await context.database.backup(target);
  return target;
}

function dataCounts(context: DatabaseContext) {
  const named: Record<string, string> = {
    tasks: 'daily_tasks', memos: 'memos', workoutTemplates: 'workout_templates', workoutSessions: 'workout_sessions',
    meals: 'meal_entries', dishes: 'favorite_dishes', shoppingItems: 'shopping_items', games: 'games', developmentProjects: 'development_projects', goals: 'goals',
  };
  return Object.fromEntries(Object.entries(named).map(([name, table]) => [name, (context.database.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE deleted_at IS NULL`).get() as { count: number }).count]));
}

export function createDataRouter(context: DatabaseContext) {
  const router = Router();

  router.post('/save', (_request, response) => {
    const savedAt = new Date().toISOString();
    context.database.prepare("UPDATE settings SET updated_at = ? WHERE id = 'default'").run(savedAt);
    if (context.databasePath !== ':memory:') context.database.pragma('wal_checkpoint(FULL)');
    response.json({ data: { savedAt, databasePath: context.databasePath }, error: null });
  });

  router.get('/settings', (_request, response) => {
    const row = context.database.prepare("SELECT * FROM settings WHERE id = 'default'").get();
    response.json({ data: settingsMap(row), error: null });
  });

  router.patch('/settings', (request, response) => {
    const input = settingsSchema.parse(request.body);
    const current = context.database.prepare("SELECT * FROM settings WHERE id = 'default'").get() as any;
    context.database.prepare(`UPDATE settings SET theme = ?, week_starts_on = ?, default_task_duration = ?, updated_at = ? WHERE id = 'default'`)
      .run(input.theme ?? current.theme, input.weekStartsOn ?? current.week_starts_on, input.defaultTaskDuration ?? current.default_task_duration, new Date().toISOString());
    response.json({ data: settingsMap(context.database.prepare("SELECT * FROM settings WHERE id = 'default'").get()), error: null });
  });

  router.get('/status', (_request, response) => {
    const settings = context.database.prepare("SELECT * FROM settings WHERE id = 'default'").get() as any;
    const stats = context.databasePath !== ':memory:' && fs.existsSync(context.databasePath) ? fs.statSync(context.databasePath) : null;
    response.json({ data: {
      databasePath: context.databasePath,
      databaseExists: context.databasePath === ':memory:' || Boolean(stats),
      lastSavedAt: stats?.mtime.toISOString() || settings.updated_at,
      lastBackupAt: settings.last_backup_at,
      counts: dataCounts(context),
    }, error: null });
  });

  router.get('/backup', (_request, response) => {
    const createdAt = new Date().toISOString();
    context.database.prepare("UPDATE settings SET last_backup_at = ?, updated_at = ? WHERE id = 'default'").run(createdAt, createdAt);
    const backup = createBackup(context, createdAt);
    response.setHeader('Content-Disposition', `attachment; filename="personal-life-backup-${createdAt.slice(0, 10)}.json"`);
    response.json(backup);
  });

  router.post('/restore/preview', (request, response) => {
    const backup = parseBackup(request.body);
    response.json({ data: { version: backup.version, createdAt: backup.createdAt, counts: backup.counts }, error: null });
  });

  router.post('/restore/commit', async (request, response) => {
    const backup = parseBackup(request.body);
    const safetyCopyPath = await createSafetyCopy(context);
    restoreBackup(context, backup);
    response.json({ data: { restoredAt: new Date().toISOString(), safetyCopyPath, counts: dataCounts(context) }, error: null });
  });

  router.delete('/all', (request, response) => {
    if (request.body?.confirmation !== '清空全部数据') throw new HttpError(400, 'CONFIRMATION_REQUIRED', '请输入“清空全部数据”后再继续。');
    context.database.transaction(() => {
      [...TABLES].reverse().filter((table) => table !== 'settings').forEach((table) => context.database.prepare(`DELETE FROM ${table}`).run());
      context.database.prepare("UPDATE settings SET theme = 'system', week_starts_on = 1, default_task_duration = 30, last_backup_at = NULL, updated_at = ? WHERE id = 'default'").run(new Date().toISOString());
    })();
    response.json({ data: { cleared: true }, error: null });
  });

  router.post('/undo-delete', (request, response) => {
    const input = undoSchema.parse(request.body);
    const tableByEntity: Record<typeof input.entity, string> = {
      task: 'daily_tasks', memo: 'memos', 'workout-template': 'workout_templates', 'meal-entry': 'meal_entries',
      dish: 'favorite_dishes', 'shopping-item': 'shopping_items', game: 'games', 'development-project': 'development_projects', 'development-step': 'development_steps', goal: 'goals',
      milestone: 'milestones', 'goal-action': 'goal_actions',
    };
    const table = tableByEntity[input.entity];
    const deleted = context.database.prepare(`SELECT deleted_at FROM ${table} WHERE id = ? AND deleted_at IS NOT NULL`).get(input.id) as { deleted_at: string } | undefined;
    if (!deleted) throw new HttpError(404, 'NOT_FOUND', '没有找到可以撤销的删除。');
    const time = new Date().toISOString();
    context.database.transaction(() => {
      context.database.prepare(`UPDATE ${table} SET deleted_at = NULL, updated_at = ? WHERE id = ?`).run(time, input.id);
      if (input.entity === 'goal') {
        context.database.prepare('UPDATE milestones SET deleted_at = NULL, updated_at = ? WHERE goal_id = ? AND deleted_at = ?').run(time, input.id, deleted.deleted_at);
        context.database.prepare('UPDATE goal_actions SET deleted_at = NULL, updated_at = ? WHERE goal_id = ? AND deleted_at = ?').run(time, input.id, deleted.deleted_at);
      }
      if (input.entity === 'development-project') {
        context.database.prepare('UPDATE development_steps SET deleted_at = NULL, updated_at = ? WHERE project_id = ? AND deleted_at = ?').run(time, input.id, deleted.deleted_at);
      }
    })();
    response.json({ data: { id: input.id, entity: input.entity }, error: null });
  });

  return router;
}
