import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { DatabaseContext } from '../database/connection';
import { HttpError } from '../errors';
import { createTask } from '../tasks/service';

const memoSchema = z.object({ content: z.string().trim().min(1, '请输入备忘内容。').max(2000) });

function mapMemo(row: any) {
  return { id: row.id, content: row.content, createdAt: row.created_at, updatedAt: row.updated_at };
}

function getMemo(context: DatabaseContext, id: string) {
  const row = context.database.prepare('SELECT * FROM memos WHERE id = ? AND deleted_at IS NULL').get(id);
  if (!row) throw new HttpError(404, 'NOT_FOUND', '没有找到这条备忘。');
  return row;
}

export function createMemoRouter(context: DatabaseContext) {
  const router = Router();
  router.get('/', (_request, response) => {
    const rows = context.database.prepare('SELECT * FROM memos WHERE deleted_at IS NULL ORDER BY updated_at DESC').all();
    response.json({ data: rows.map(mapMemo), error: null });
  });
  router.post('/', (request, response) => {
    const input = memoSchema.parse(request.body);
    const id = randomUUID();
    const now = new Date().toISOString();
    context.database.prepare('INSERT INTO memos (id, content, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .run(id, input.content, now, now);
    response.status(201).json({ data: mapMemo(getMemo(context, id)), error: null });
  });
  router.patch('/:id', (request, response) => {
    const input = memoSchema.parse(request.body);
    getMemo(context, request.params.id);
    context.database.prepare('UPDATE memos SET content = ?, updated_at = ? WHERE id = ?')
      .run(input.content, new Date().toISOString(), request.params.id);
    response.json({ data: mapMemo(getMemo(context, request.params.id)), error: null });
  });
  router.delete('/:id', (request, response) => {
    getMemo(context, request.params.id);
    const now = new Date().toISOString();
    context.database.prepare('UPDATE memos SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, request.params.id);
    response.json({ data: { id: request.params.id }, error: null });
  });
  router.post('/:id/restore', (request, response) => {
    const result = context.database.prepare('UPDATE memos SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at IS NOT NULL')
      .run(new Date().toISOString(), request.params.id);
    if (!result.changes) throw new HttpError(404, 'NOT_FOUND', '没有可恢复的备忘。');
    response.json({ data: mapMemo(getMemo(context, request.params.id)), error: null });
  });
  router.post('/:id/convert-to-task', (request, response) => {
    const memo = getMemo(context, request.params.id) as any;
    const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(request.body.taskDate);
    const existing = context.database.prepare("SELECT id FROM daily_tasks WHERE source_type = 'memo' AND source_id = ? AND deleted_at IS NULL").get(memo.id);
    if (existing) throw new HttpError(409, 'ALREADY_CONVERTED', '这条备忘已经转为事项。');
    const task = createTask(context.database, {
      title: memo.content.slice(0, 160),
      taskDate: date,
      sourceType: 'memo',
      sourceId: memo.id,
    });
    response.status(201).json({ data: task, error: null });
  });
  return router;
}
