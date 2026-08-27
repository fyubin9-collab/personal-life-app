import { Router } from 'express';
import type { DatabaseContext } from '../database/connection';
import { taskInputSchema, taskUpdateSchema } from './schemas';
import { createTask, listTasks, restoreTask, rolloverTask, softDeleteTask, updateTask } from './service';

export function createTaskRouter(context: DatabaseContext) {
  const router = Router();
  router.get('/', (request, response) => {
    const date = String(request.query.date || '');
    response.json({ data: listTasks(context.database, date), error: null });
  });
  router.post('/', (request, response) => {
    response.status(201).json({ data: createTask(context.database, taskInputSchema.parse(request.body)), error: null });
  });
  router.patch('/:id', (request, response) => {
    response.json({ data: updateTask(context.database, request.params.id, taskUpdateSchema.parse(request.body)), error: null });
  });
  router.delete('/:id', (request, response) => {
    softDeleteTask(context.database, request.params.id);
    response.json({ data: { id: request.params.id }, error: null });
  });
  router.post('/:id/restore', (request, response) => {
    response.json({ data: restoreTask(context.database, request.params.id), error: null });
  });
  router.post('/:id/rollover', (request, response) => {
    response.json({ data: rolloverTask(context.database, request.params.id), error: null });
  });
  return router;
}
