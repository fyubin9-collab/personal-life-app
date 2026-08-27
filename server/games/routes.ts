import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { DatabaseContext } from '../database/connection';
import { HttpError } from '../errors';
import { createTask } from '../tasks/service';

const nullableText = z.string().trim().nullable().optional().transform((value) => value || null);
const gameSchema = z.object({
  name: z.string().trim().min(1),
  status: z.enum(['wishlist', 'playing', 'completed', 'paused']).default('wishlist'),
  platform: nullableText,
  progress: nullableText,
  rating: z.number().min(0).max(10).nullable().optional(),
  notes: nullableText,
  lastPlayedAt: nullableText,
  coverMimeType: nullableText,
  coverBase64: nullableText,
});
const scheduleSchema = z.object({
  gameId: z.string().min(1),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  durationMinutes: z.number().int().positive().nullable().optional(),
});
const timestamp = () => new Date().toISOString();

function mapGame(row: any) {
  return {
    id: row.id, name: row.name, status: row.status, platform: row.platform, progress: row.progress,
    rating: row.rating, notes: row.notes, lastPlayedAt: row.last_played_at,
    coverMimeType: row.cover_mime_type,
    coverBase64: row.cover_data ? Buffer.from(row.cover_data).toString('base64') : null,
  };
}

function getGame(context: DatabaseContext, id: string) {
  const row = context.database.prepare('SELECT * FROM games WHERE id = ? AND deleted_at IS NULL').get(id) as any;
  if (!row) throw new HttpError(404, 'NOT_FOUND', '没有找到这款游戏。');
  return row;
}

export function createGameRouter(context: DatabaseContext) {
  const router = Router();
  router.get('/', (request, response) => {
    const status = request.query.status ? z.enum(['wishlist', 'playing', 'completed', 'paused']).parse(request.query.status) : null;
    const rows = status
      ? context.database.prepare('SELECT * FROM games WHERE status = ? AND deleted_at IS NULL ORDER BY updated_at DESC').all(status)
      : context.database.prepare('SELECT * FROM games WHERE deleted_at IS NULL ORDER BY updated_at DESC').all();
    response.json({ data: (rows as any[]).map(mapGame), error: null });
  });
  router.post('/', (request, response) => {
    const input = gameSchema.parse(request.body); const id = randomUUID(); const time = timestamp();
    context.database.prepare(`INSERT INTO games
      (id, name, status, platform, progress, rating, notes, last_played_at, cover_mime_type, cover_data, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, input.name, input.status, input.platform, input.progress, input.rating ?? null, input.notes, input.lastPlayedAt, input.coverMimeType, input.coverBase64 ? Buffer.from(input.coverBase64, 'base64') : null, time, time);
    response.status(201).json({ data: mapGame(getGame(context, id)), error: null });
  });
  router.put('/:id', (request, response) => {
    const input = gameSchema.parse(request.body); const current = getGame(context, request.params.id); const time = timestamp();
    const coverData = input.coverBase64 ? Buffer.from(input.coverBase64, 'base64') : current.cover_data;
    const coverMimeType = input.coverMimeType || current.cover_mime_type;
    context.database.prepare(`UPDATE games SET name = ?, status = ?, platform = ?, progress = ?, rating = ?, notes = ?,
      last_played_at = ?, cover_mime_type = ?, cover_data = ?, updated_at = ? WHERE id = ?`)
      .run(input.name, input.status, input.platform, input.progress, input.rating ?? null, input.notes, input.lastPlayedAt, coverMimeType, coverData, time, request.params.id);
    response.json({ data: mapGame(getGame(context, request.params.id)), error: null });
  });
  router.delete('/:id', (request, response) => {
    getGame(context, request.params.id);
    context.database.prepare('UPDATE games SET deleted_at = ?, updated_at = ? WHERE id = ?').run(timestamp(), timestamp(), request.params.id);
    response.json({ data: { id: request.params.id }, error: null });
  });
  router.get('/schedules/list', (request, response) => {
    const rows = context.database.prepare(`SELECT gs.*, g.name AS game_name FROM game_schedules gs JOIN games g ON g.id = gs.game_id
      WHERE gs.scheduled_date = ? AND gs.deleted_at IS NULL ORDER BY gs.start_time`).all(String(request.query.date || '')) as any[];
    response.json({ data: rows.map((row) => ({ id: row.id, gameId: row.game_id, gameName: row.game_name, scheduledDate: row.scheduled_date, startTime: row.start_time, durationMinutes: row.duration_minutes, status: row.status })), error: null });
  });
  router.post('/schedules', (request, response) => {
    const input = scheduleSchema.parse(request.body); const game = getGame(context, input.gameId); const id = randomUUID(); const time = timestamp();
    context.database.transaction(() => {
      context.database.prepare(`INSERT INTO game_schedules (id, game_id, scheduled_date, start_time, duration_minutes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).run(id, input.gameId, input.scheduledDate, input.startTime || null, input.durationMinutes || null, time, time);
      createTask(context.database, { title: `游戏：${game.name}`, taskDate: input.scheduledDate, startTime: input.startTime, durationMinutes: input.durationMinutes, sourceType: 'game_schedule', sourceId: id });
    })();
    response.status(201).json({ data: { id, gameId: game.id, gameName: game.name, scheduledDate: input.scheduledDate, startTime: input.startTime || null, durationMinutes: input.durationMinutes || null, status: 'planned' }, error: null });
  });
  return router;
}
