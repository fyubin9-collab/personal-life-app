import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { DatabaseContext } from '../database/connection';
import { HttpError } from '../errors';

const nullableText = z.string().trim().nullable().optional().transform((value) => value || null);
const projectSchema = z.object({
  name: z.string().trim().min(1),
  description: nullableText,
  currentFocus: nullableText,
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  status: z.enum(['idea', 'active', 'blocked', 'completed']).default('idea'),
});
const timestamp = () => new Date().toISOString();

function getProjectRow(context: DatabaseContext, id: string) {
  const row = context.database.prepare('SELECT * FROM development_projects WHERE id = ? AND deleted_at IS NULL').get(id) as any;
  if (!row) throw new HttpError(404, 'NOT_FOUND', '没有找到这个开发项目。');
  return row;
}

function projectById(context: DatabaseContext, id: string) {
  const row = getProjectRow(context, id);
  const steps = context.database.prepare(`SELECT * FROM development_steps
    WHERE project_id = ? AND deleted_at IS NULL ORDER BY position, created_at`).all(id) as any[];
  const completed = steps.filter((step) => step.is_completed).length;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    currentFocus: row.current_focus,
    targetDate: row.target_date,
    status: row.status,
    progress: steps.length ? Math.round((completed / steps.length) * 100) : 0,
    steps: steps.map((step) => ({ id: step.id, title: step.title, position: step.position, isCompleted: Boolean(step.is_completed) })),
  };
}

export function createDevelopmentRouter(context: DatabaseContext) {
  const router = Router();

  router.get('/', (_request, response) => {
    const ids = context.database.prepare(`SELECT id FROM development_projects
      WHERE deleted_at IS NULL ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'blocked' THEN 1 WHEN 'idea' THEN 2 ELSE 3 END, updated_at DESC`).all() as Array<{ id: string }>;
    response.json({ data: ids.map(({ id }) => projectById(context, id)), error: null });
  });

  router.post('/', (request, response) => {
    const input = projectSchema.parse(request.body);
    const id = randomUUID();
    const time = timestamp();
    context.database.prepare(`INSERT INTO development_projects
      (id, name, description, current_focus, target_date, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(id, input.name, input.description, input.currentFocus, input.targetDate || null, input.status, time, time);
    response.status(201).json({ data: projectById(context, id), error: null });
  });

  router.put('/:id', (request, response) => {
    const input = projectSchema.parse(request.body);
    getProjectRow(context, request.params.id);
    context.database.prepare(`UPDATE development_projects
      SET name = ?, description = ?, current_focus = ?, target_date = ?, status = ?, updated_at = ? WHERE id = ?`)
      .run(input.name, input.description, input.currentFocus, input.targetDate || null, input.status, timestamp(), request.params.id);
    response.json({ data: projectById(context, request.params.id), error: null });
  });

  router.delete('/:id', (request, response) => {
    getProjectRow(context, request.params.id);
    const time = timestamp();
    context.database.transaction(() => {
      context.database.prepare('UPDATE development_projects SET deleted_at = ?, updated_at = ? WHERE id = ?').run(time, time, request.params.id);
      context.database.prepare('UPDATE development_steps SET deleted_at = ?, updated_at = ? WHERE project_id = ? AND deleted_at IS NULL').run(time, time, request.params.id);
    })();
    response.json({ data: { id: request.params.id }, error: null });
  });

  router.post('/:projectId/steps', (request, response) => {
    getProjectRow(context, request.params.projectId);
    const input = z.object({ title: z.string().trim().min(1) }).parse(request.body);
    const max = context.database.prepare(`SELECT COALESCE(MAX(position), -1) AS position FROM development_steps
      WHERE project_id = ? AND deleted_at IS NULL`).get(request.params.projectId) as { position: number };
    const id = randomUUID();
    const time = timestamp();
    context.database.prepare(`INSERT INTO development_steps (id, project_id, title, position, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)`).run(id, request.params.projectId, input.title, max.position + 1, time, time);
    response.status(201).json({ data: projectById(context, request.params.projectId), error: null });
  });

  router.patch('/:projectId/steps/:id', (request, response) => {
    const row = context.database.prepare(`SELECT * FROM development_steps
      WHERE id = ? AND project_id = ? AND deleted_at IS NULL`).get(request.params.id, request.params.projectId) as any;
    if (!row) throw new HttpError(404, 'NOT_FOUND', '没有找到这个开发步骤。');
    const input = z.object({ title: z.string().trim().min(1).optional(), isCompleted: z.boolean().optional() }).parse(request.body);
    context.database.prepare('UPDATE development_steps SET title = ?, is_completed = ?, updated_at = ? WHERE id = ?')
      .run(input.title ?? row.title, input.isCompleted === undefined ? row.is_completed : input.isCompleted ? 1 : 0, timestamp(), row.id);
    response.json({ data: projectById(context, request.params.projectId), error: null });
  });

  router.delete('/:projectId/steps/:id', (request, response) => {
    const time = timestamp();
    const result = context.database.prepare(`UPDATE development_steps SET deleted_at = ?, updated_at = ?
      WHERE id = ? AND project_id = ? AND deleted_at IS NULL`).run(time, time, request.params.id, request.params.projectId);
    if (!result.changes) throw new HttpError(404, 'NOT_FOUND', '没有找到这个开发步骤。');
    response.json({ data: projectById(context, request.params.projectId), error: null });
  });

  return router;
}
