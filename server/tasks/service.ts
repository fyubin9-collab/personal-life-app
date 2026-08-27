import { randomUUID } from 'node:crypto';
import { addDays, format } from 'date-fns';
import type Database from 'better-sqlite3';
import { HttpError } from '../errors';

export type TaskInput = {
  title: string;
  taskDate: string;
  startTime?: string | null;
  durationMinutes?: number | null;
  priority?: 'low' | 'medium' | 'high';
  sourceType?: 'manual' | 'memo' | 'workout_schedule' | 'game_schedule' | 'goal_action';
  sourceId?: string | null;
  notes?: string | null;
};

type TaskRow = Record<string, unknown> & { id: string; is_completed: number };

function mapTask(row: TaskRow) {
  return {
    id: row.id,
    title: row.title,
    taskDate: row.task_date,
    startTime: row.start_time,
    durationMinutes: row.duration_minutes,
    priority: row.priority,
    sourceType: row.source_type,
    sourceId: row.source_id,
    isCompleted: Boolean(row.is_completed),
    completedAt: row.completed_at,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getTaskRow(database: Database.Database, id: string) {
  const row = database.prepare('SELECT * FROM daily_tasks WHERE id = ? AND deleted_at IS NULL').get(id) as TaskRow | undefined;
  if (!row) throw new HttpError(404, 'NOT_FOUND', '没有找到这条事项。');
  return row;
}

export function listTasks(database: Database.Database, date: string) {
  const rows = database.prepare(`
    SELECT * FROM daily_tasks
    WHERE task_date = ? AND deleted_at IS NULL
    ORDER BY is_completed ASC,
      CASE WHEN start_time IS NULL THEN 1 ELSE 0 END ASC,
      start_time ASC,
      CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END ASC,
      created_at ASC
  `).all(date) as TaskRow[];
  return rows.map(mapTask);
}

export function createTask(database: Database.Database, input: TaskInput) {
  const id = randomUUID();
  const now = new Date().toISOString();
  database.prepare(`
    INSERT INTO daily_tasks (
      id, title, task_date, start_time, duration_minutes, priority,
      source_type, source_id, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, input.title, input.taskDate, input.startTime || null, input.durationMinutes || null,
    input.priority || 'medium', input.sourceType || 'manual', input.sourceId || null,
    input.notes || null, now, now,
  );
  return mapTask(getTaskRow(database, id));
}

export function updateTask(database: Database.Database, id: string, patch: Partial<TaskInput> & { isCompleted?: boolean }) {
  const current = mapTask(getTaskRow(database, id)) as any;
  const merged = { ...current, ...patch };
  const now = new Date().toISOString();
  database.transaction(() => {
    database.prepare(`
      UPDATE daily_tasks SET title = ?, task_date = ?, start_time = ?, duration_minutes = ?,
        priority = ?, notes = ?, is_completed = ?, completed_at = ?, updated_at = ? WHERE id = ?
    `).run(
      merged.title, merged.taskDate, merged.startTime || null, merged.durationMinutes || null,
      merged.priority, merged.notes || null, merged.isCompleted ? 1 : 0,
      merged.isCompleted ? (current.completedAt || now) : null, now, id,
    );
    if (current.sourceType === 'goal_action' && current.sourceId && patch.isCompleted !== undefined) {
      database.prepare('UPDATE goal_actions SET is_completed = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(patch.isCompleted ? 1 : 0, now, current.sourceId);
    }
    if (current.sourceType === 'game_schedule' && current.sourceId && patch.isCompleted !== undefined) {
      database.prepare("UPDATE game_schedules SET status = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL")
        .run(patch.isCompleted ? 'completed' : 'planned', now, current.sourceId);
    }
    if (current.sourceType === 'workout_schedule' && current.sourceId && patch.isCompleted !== undefined) {
      database.prepare("UPDATE workout_schedules SET status = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL")
        .run(patch.isCompleted ? 'completed' : 'planned', now, current.sourceId);
    }
  })();
  return mapTask(getTaskRow(database, id));
}

export function softDeleteTask(database: Database.Database, id: string) {
  getTaskRow(database, id);
  database.prepare('UPDATE daily_tasks SET deleted_at = ?, updated_at = ? WHERE id = ?')
    .run(new Date().toISOString(), new Date().toISOString(), id);
}

export function restoreTask(database: Database.Database, id: string) {
  const result = database.prepare('UPDATE daily_tasks SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at IS NOT NULL')
    .run(new Date().toISOString(), id);
  if (!result.changes) throw new HttpError(404, 'NOT_FOUND', '没有可恢复的事项。');
  return mapTask(getTaskRow(database, id));
}

export function rolloverTask(database: Database.Database, id: string) {
  const current = mapTask(getTaskRow(database, id)) as any;
  const nextDate = format(addDays(new Date(`${current.taskDate}T12:00:00`), 1), 'yyyy-MM-dd');
  return updateTask(database, id, { taskDate: nextDate, isCompleted: false });
}
