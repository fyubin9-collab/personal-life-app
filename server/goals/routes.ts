import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { DatabaseContext } from '../database/connection';
import { HttpError } from '../errors';
import { createTask } from '../tasks/service';

const nullableText = z.string().trim().nullable().optional().transform((value) => value || null);
const goalSchema = z.object({
  name: z.string().trim().min(1), description: nullableText,
  horizon: z.enum(['short', 'medium', 'long']),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  status: z.enum(['not_started', 'in_progress', 'completed', 'paused']).default('not_started'),
  notes: nullableText,
});
const timestamp = () => new Date().toISOString();

function getGoalRow(context: DatabaseContext, id: string) {
  const row = context.database.prepare('SELECT * FROM goals WHERE id = ? AND deleted_at IS NULL').get(id) as any;
  if (!row) throw new HttpError(404, 'NOT_FOUND', '没有找到这个目标。');
  return row;
}

function goalById(context: DatabaseContext, id: string) {
  const row = getGoalRow(context, id);
  const milestones = context.database.prepare('SELECT * FROM milestones WHERE goal_id = ? AND deleted_at IS NULL ORDER BY position, created_at').all(id) as any[];
  const actions = context.database.prepare('SELECT * FROM goal_actions WHERE goal_id = ? AND deleted_at IS NULL ORDER BY created_at').all(id) as any[];
  const total = milestones.length + actions.length;
  const complete = milestones.filter((item) => item.is_completed).length + actions.filter((item) => item.is_completed).length;
  return {
    id: row.id, name: row.name, description: row.description, horizon: row.horizon, targetDate: row.target_date,
    status: row.status, notes: row.notes, progress: total ? Math.round((complete / total) * 100) : 0,
    milestones: milestones.map((item) => ({ id: item.id, name: item.name, position: item.position, isCompleted: Boolean(item.is_completed) })),
    actions: actions.map((item) => ({ id: item.id, title: item.title, isCompleted: Boolean(item.is_completed) })),
  };
}

export function createGoalRouter(context: DatabaseContext) {
  const router = Router();
  router.get('/', (request, response) => {
    const horizon = request.query.horizon ? z.enum(['short', 'medium', 'long']).parse(request.query.horizon) : null;
    const ids = horizon
      ? context.database.prepare('SELECT id FROM goals WHERE horizon = ? AND deleted_at IS NULL ORDER BY updated_at DESC').all(horizon)
      : context.database.prepare('SELECT id FROM goals WHERE deleted_at IS NULL ORDER BY updated_at DESC').all();
    response.json({ data: (ids as Array<{ id: string }>).map(({ id }) => goalById(context, id)), error: null });
  });
  router.post('/', (request, response) => {
    const input = goalSchema.parse(request.body); const id = randomUUID(); const time = timestamp();
    context.database.prepare(`INSERT INTO goals (id, name, description, horizon, target_date, status, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, input.name, input.description, input.horizon, input.targetDate || null, input.status, input.notes, time, time);
    response.status(201).json({ data: goalById(context, id), error: null });
  });
  router.put('/:id', (request, response) => {
    const input = goalSchema.parse(request.body); getGoalRow(context, request.params.id);
    context.database.prepare('UPDATE goals SET name = ?, description = ?, horizon = ?, target_date = ?, status = ?, notes = ?, updated_at = ? WHERE id = ?')
      .run(input.name, input.description, input.horizon, input.targetDate || null, input.status, input.notes, timestamp(), request.params.id);
    response.json({ data: goalById(context, request.params.id), error: null });
  });
  router.delete('/:id', (request, response) => {
    getGoalRow(context, request.params.id); const time = timestamp();
    context.database.transaction(() => {
      context.database.prepare('UPDATE goals SET deleted_at = ?, updated_at = ? WHERE id = ?').run(time, time, request.params.id);
      context.database.prepare('UPDATE milestones SET deleted_at = ?, updated_at = ? WHERE goal_id = ? AND deleted_at IS NULL').run(time, time, request.params.id);
      context.database.prepare('UPDATE goal_actions SET deleted_at = ?, updated_at = ? WHERE goal_id = ? AND deleted_at IS NULL').run(time, time, request.params.id);
    })();
    response.json({ data: { id: request.params.id }, error: null });
  });
  router.post('/:goalId/milestones', (request, response) => {
    getGoalRow(context, request.params.goalId); const input = z.object({ name: z.string().trim().min(1) }).parse(request.body); const id = randomUUID(); const time = timestamp();
    const max = context.database.prepare('SELECT COALESCE(MAX(position), -1) AS position FROM milestones WHERE goal_id = ? AND deleted_at IS NULL').get(request.params.goalId) as { position: number };
    context.database.prepare('INSERT INTO milestones (id, goal_id, name, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, request.params.goalId, input.name, max.position + 1, time, time);
    response.status(201).json({ data: goalById(context, request.params.goalId), error: null });
  });
  router.patch('/:goalId/milestones/:id', (request, response) => {
    const row = context.database.prepare('SELECT * FROM milestones WHERE id = ? AND goal_id = ? AND deleted_at IS NULL').get(request.params.id, request.params.goalId) as any;
    if (!row) throw new HttpError(404, 'NOT_FOUND', '没有找到这个里程碑。');
    const input = z.object({ name: z.string().trim().min(1).optional(), isCompleted: z.boolean().optional() }).parse(request.body);
    context.database.prepare('UPDATE milestones SET name = ?, is_completed = ?, updated_at = ? WHERE id = ?').run(input.name ?? row.name, input.isCompleted === undefined ? row.is_completed : input.isCompleted ? 1 : 0, timestamp(), row.id);
    response.json({ data: goalById(context, request.params.goalId), error: null });
  });
  router.delete('/:goalId/milestones/:id', (request, response) => {
    const result = context.database.prepare('UPDATE milestones SET deleted_at = ?, updated_at = ? WHERE id = ? AND goal_id = ? AND deleted_at IS NULL').run(timestamp(), timestamp(), request.params.id, request.params.goalId);
    if (!result.changes) throw new HttpError(404, 'NOT_FOUND', '没有找到这个里程碑。');
    response.json({ data: goalById(context, request.params.goalId), error: null });
  });
  router.post('/:goalId/actions', (request, response) => {
    getGoalRow(context, request.params.goalId); const input = z.object({ title: z.string().trim().min(1) }).parse(request.body); const id = randomUUID(); const time = timestamp();
    context.database.prepare('INSERT INTO goal_actions (id, goal_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(id, request.params.goalId, input.title, time, time);
    response.status(201).json({ data: goalById(context, request.params.goalId), error: null });
  });
  router.patch('/:goalId/actions/:id', (request, response) => {
    const row = context.database.prepare('SELECT * FROM goal_actions WHERE id = ? AND goal_id = ? AND deleted_at IS NULL').get(request.params.id, request.params.goalId) as any;
    if (!row) throw new HttpError(404, 'NOT_FOUND', '没有找到这个下一步行动。');
    const input = z.object({ title: z.string().trim().min(1).optional(), isCompleted: z.boolean().optional() }).parse(request.body);
    context.database.prepare('UPDATE goal_actions SET title = ?, is_completed = ?, updated_at = ? WHERE id = ?').run(input.title ?? row.title, input.isCompleted === undefined ? row.is_completed : input.isCompleted ? 1 : 0, timestamp(), row.id);
    response.json({ data: goalById(context, request.params.goalId), error: null });
  });
  router.delete('/:goalId/actions/:id', (request, response) => {
    const result = context.database.prepare('UPDATE goal_actions SET deleted_at = ?, updated_at = ? WHERE id = ? AND goal_id = ? AND deleted_at IS NULL').run(timestamp(), timestamp(), request.params.id, request.params.goalId);
    if (!result.changes) throw new HttpError(404, 'NOT_FOUND', '没有找到这个下一步行动。');
    response.json({ data: goalById(context, request.params.goalId), error: null });
  });
  router.post('/:goalId/actions/:id/send-to-task', (request, response) => {
    const goal = getGoalRow(context, request.params.goalId);
    const action = context.database.prepare('SELECT * FROM goal_actions WHERE id = ? AND goal_id = ? AND deleted_at IS NULL').get(request.params.id, request.params.goalId) as any;
    if (!action) throw new HttpError(404, 'NOT_FOUND', '没有找到这个下一步行动。');
    const taskDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(request.body.taskDate);
    const existing = context.database.prepare("SELECT id FROM daily_tasks WHERE source_type = 'goal_action' AND source_id = ? AND deleted_at IS NULL").get(action.id);
    if (existing) throw new HttpError(409, 'ALREADY_SENT', '这个行动已经加入今日计划。');
    const task = createTask(context.database, { title: `${goal.name}：${action.title}`, taskDate, sourceType: 'goal_action', sourceId: action.id });
    response.status(201).json({ data: task, error: null });
  });
  return router;
}
