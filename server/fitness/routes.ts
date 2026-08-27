import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { DatabaseContext } from '../database/connection';
import { HttpError } from '../errors';
import { createTask, updateTask } from '../tasks/service';

const exerciseSchema = z.object({
  name: z.string().trim().min(1),
  plannedSets: z.number().int().positive(),
  plannedReps: z.number().int().positive().nullable().optional(),
  plannedWeight: z.number().nonnegative().nullable().optional(),
});
const templateSchema = z.object({
  name: z.string().trim().min(1),
  notes: z.string().trim().nullable().optional(),
  exercises: z.array(exerciseSchema).min(1, '至少添加一个训练动作。'),
});
const scheduleSchema = z.object({ templateId: z.string().min(1), scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

function now() { return new Date().toISOString(); }

function templateById(context: DatabaseContext, id: string) {
  const template = context.database.prepare('SELECT * FROM workout_templates WHERE id = ? AND deleted_at IS NULL').get(id) as any;
  if (!template) throw new HttpError(404, 'NOT_FOUND', '没有找到这套训练方案。');
  const exercises = context.database.prepare('SELECT * FROM workout_template_exercises WHERE template_id = ? AND deleted_at IS NULL ORDER BY position').all(id) as any[];
  return {
    id: template.id,
    name: template.name,
    notes: template.notes,
    exercises: exercises.map((item) => ({ id: item.id, name: item.name, plannedSets: item.planned_sets, plannedReps: item.planned_reps, plannedWeight: item.planned_weight })),
  };
}

function sessionById(context: DatabaseContext, id: string) {
  const session = context.database.prepare('SELECT * FROM workout_sessions WHERE id = ? AND deleted_at IS NULL').get(id) as any;
  if (!session) throw new HttpError(404, 'NOT_FOUND', '没有找到这次训练。');
  const sets = context.database.prepare('SELECT * FROM workout_session_sets WHERE session_id = ? AND deleted_at IS NULL ORDER BY exercise_position, set_number').all(id) as any[];
  return {
    id: session.id, scheduleId: session.schedule_id, templateId: session.template_id,
    startedAt: session.started_at, endedAt: session.ended_at, status: session.status, notes: session.notes,
    sets: sets.map((set) => ({ id: set.id, exerciseName: set.exercise_name, exercisePosition: set.exercise_position, setNumber: set.set_number, weight: set.weight, reps: set.reps, isCompleted: Boolean(set.is_completed) })),
  };
}

export function createFitnessRouter(context: DatabaseContext) {
  const router = Router();
  router.get('/templates', (_request, response) => {
    const ids = context.database.prepare('SELECT id FROM workout_templates WHERE deleted_at IS NULL ORDER BY updated_at DESC').all() as Array<{ id: string }>;
    response.json({ data: ids.map(({ id }) => templateById(context, id)), error: null });
  });
  router.post('/templates', (request, response) => {
    const input = templateSchema.parse(request.body);
    const id = randomUUID();
    const timestamp = now();
    context.database.transaction(() => {
      context.database.prepare('INSERT INTO workout_templates (id, name, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(id, input.name, input.notes || null, timestamp, timestamp);
      const insert = context.database.prepare(`INSERT INTO workout_template_exercises
        (id, template_id, name, position, planned_sets, planned_reps, planned_weight, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      input.exercises.forEach((exercise, position) => insert.run(randomUUID(), id, exercise.name, position, exercise.plannedSets, exercise.plannedReps || null, exercise.plannedWeight ?? null, timestamp, timestamp));
    })();
    response.status(201).json({ data: templateById(context, id), error: null });
  });
  router.put('/templates/:id', (request, response) => {
    const input = templateSchema.parse(request.body);
    templateById(context, request.params.id);
    const timestamp = now();
    context.database.transaction(() => {
      context.database.prepare('UPDATE workout_templates SET name = ?, notes = ?, updated_at = ? WHERE id = ?').run(input.name, input.notes || null, timestamp, request.params.id);
      context.database.prepare('UPDATE workout_template_exercises SET deleted_at = ?, updated_at = ? WHERE template_id = ? AND deleted_at IS NULL').run(timestamp, timestamp, request.params.id);
      const insert = context.database.prepare(`INSERT INTO workout_template_exercises
        (id, template_id, name, position, planned_sets, planned_reps, planned_weight, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      input.exercises.forEach((exercise, position) => insert.run(randomUUID(), request.params.id, exercise.name, position, exercise.plannedSets, exercise.plannedReps || null, exercise.plannedWeight ?? null, timestamp, timestamp));
    })();
    response.json({ data: templateById(context, request.params.id), error: null });
  });
  router.delete('/templates/:id', (request, response) => {
    templateById(context, request.params.id);
    context.database.prepare('UPDATE workout_templates SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now(), now(), request.params.id);
    response.json({ data: { id: request.params.id }, error: null });
  });
  router.get('/schedules', (request, response) => {
    const from = request.query.from ? dateSchema.parse(request.query.from) : null;
    const to = request.query.to ? dateSchema.parse(request.query.to) : null;
    const date = !from && !to ? dateSchema.parse(request.query.date) : null;
    if (Boolean(from) !== Boolean(to)) throw new HttpError(400, 'INVALID_DATE_RANGE', '请同时提供开始和结束日期。');
    const query = `SELECT ws.*, wt.name AS template_name FROM workout_schedules ws
      JOIN workout_templates wt ON wt.id = ws.template_id WHERE ${from ? 'ws.scheduled_date BETWEEN ? AND ?' : 'ws.scheduled_date = ?'}
      AND ws.deleted_at IS NULL ORDER BY ws.scheduled_date, ws.created_at`;
    const rows = (from
      ? context.database.prepare(query).all(from, to)
      : context.database.prepare(query).all(date)) as any[];
    response.json({ data: rows.map((row) => ({ id: row.id, templateId: row.template_id, templateName: row.template_name, scheduledDate: row.scheduled_date, status: row.status })), error: null });
  });
  router.post('/schedules', (request, response) => {
    const input = scheduleSchema.parse(request.body);
    const template = templateById(context, input.templateId);
    const id = randomUUID();
    const timestamp = now();
    context.database.transaction(() => {
      context.database.prepare('INSERT INTO workout_schedules (id, template_id, scheduled_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(id, input.templateId, input.scheduledDate, timestamp, timestamp);
      createTask(context.database, { title: `训练：${template.name}`, taskDate: input.scheduledDate, sourceType: 'workout_schedule', sourceId: id, durationMinutes: 60 });
    })();
    response.status(201).json({ data: { id, templateId: input.templateId, templateName: template.name, scheduledDate: input.scheduledDate, status: 'planned' }, error: null });
  });
  router.post('/sessions', (request, response) => {
    const scheduleId = z.string().min(1).parse(request.body.scheduleId);
    const schedule = context.database.prepare('SELECT * FROM workout_schedules WHERE id = ? AND deleted_at IS NULL').get(scheduleId) as any;
    if (!schedule) throw new HttpError(404, 'NOT_FOUND', '没有找到训练安排。');
    const template = templateById(context, schedule.template_id);
    const id = randomUUID();
    const timestamp = now();
    context.database.transaction(() => {
      context.database.prepare('INSERT INTO workout_sessions (id, schedule_id, template_id, started_at, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, scheduleId, schedule.template_id, timestamp, 'active', timestamp, timestamp);
      const insert = context.database.prepare(`INSERT INTO workout_session_sets
        (id, session_id, exercise_name, exercise_position, set_number, weight, reps, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      template.exercises.forEach((exercise: any, exercisePosition: number) => {
        for (let setNumber = 1; setNumber <= exercise.plannedSets; setNumber += 1) {
          insert.run(randomUUID(), id, exercise.name, exercisePosition, setNumber, exercise.plannedWeight, exercise.plannedReps, timestamp, timestamp);
        }
      });
    })();
    response.status(201).json({ data: sessionById(context, id), error: null });
  });
  router.patch('/sessions/:sessionId/sets/:setId', (request, response) => {
    const input = z.object({ weight: z.number().nonnegative().nullable().optional(), reps: z.number().int().nonnegative().nullable().optional(), isCompleted: z.boolean().optional() }).parse(request.body);
    const set = context.database.prepare('SELECT * FROM workout_session_sets WHERE id = ? AND session_id = ? AND deleted_at IS NULL').get(request.params.setId, request.params.sessionId) as any;
    if (!set) throw new HttpError(404, 'NOT_FOUND', '没有找到这组记录。');
    context.database.prepare('UPDATE workout_session_sets SET weight = ?, reps = ?, is_completed = ?, updated_at = ? WHERE id = ?')
      .run(input.weight ?? set.weight, input.reps ?? set.reps, input.isCompleted === undefined ? set.is_completed : input.isCompleted ? 1 : 0, now(), set.id);
    response.json({ data: sessionById(context, request.params.sessionId), error: null });
  });
  router.post('/sessions/:sessionId/sets', (request, response) => {
    const session = sessionById(context, request.params.sessionId);
    const input = z.object({ exerciseName: z.string().min(1) }).parse(request.body);
    const related = session.sets.filter((set: any) => set.exerciseName === input.exerciseName);
    const source = related.at(-1);
    if (!source) throw new HttpError(404, 'NOT_FOUND', '没有找到对应动作。');
    const timestamp = now();
    context.database.prepare(`INSERT INTO workout_session_sets
      (id, session_id, exercise_name, exercise_position, set_number, weight, reps, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(randomUUID(), session.id, input.exerciseName, source.exercisePosition, related.length + 1, source.weight, source.reps, timestamp, timestamp);
    response.status(201).json({ data: sessionById(context, session.id), error: null });
  });
  router.post('/sessions/:id/finish', (request, response) => {
    const session = sessionById(context, request.params.id);
    if (session.status !== 'active') throw new HttpError(409, 'NOT_ACTIVE', '这次训练已经结束。');
    const timestamp = now();
    context.database.transaction(() => {
      context.database.prepare("UPDATE workout_sessions SET status = 'completed', ended_at = ?, updated_at = ? WHERE id = ?").run(timestamp, timestamp, session.id);
      if (session.scheduleId) {
        context.database.prepare("UPDATE workout_schedules SET status = 'completed', updated_at = ? WHERE id = ?").run(timestamp, session.scheduleId);
        const task = context.database.prepare("SELECT id FROM daily_tasks WHERE source_type = 'workout_schedule' AND source_id = ? AND deleted_at IS NULL").get(session.scheduleId) as { id: string } | undefined;
        if (task) updateTask(context.database, task.id, { isCompleted: true });
      }
    })();
    response.json({ data: sessionById(context, session.id), error: null });
  });
  router.get('/sessions', (_request, response) => {
    const ids = context.database.prepare("SELECT id FROM workout_sessions WHERE status = 'completed' AND deleted_at IS NULL ORDER BY ended_at DESC LIMIT 30").all() as Array<{ id: string }>;
    response.json({ data: ids.map(({ id }) => sessionById(context, id)), error: null });
  });
  return router;
}
