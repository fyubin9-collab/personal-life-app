import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase, type DatabaseContext } from '../../server/database/connection';

const contexts: DatabaseContext[] = [];
afterEach(() => contexts.splice(0).forEach((context) => context.database.close()));

describe('games API', () => {
  it('stores cover data, filters status and synchronizes an entertainment schedule', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    const coverBase64 = Buffer.from('cover-bytes').toString('base64');
    let game = await request(app).post('/api/games').send({ name: '测试游戏', status: 'playing', platform: 'PC', progress: '第三章', rating: 8.5, notes: '节奏不错', coverMimeType: 'image/png', coverBase64 }).expect(201);
    expect(game.body.data.coverBase64).toBe(coverBase64);
    let games = await request(app).get('/api/games?status=playing').expect(200);
    expect(games.body.data).toHaveLength(1);
    game = await request(app).put(`/api/games/${game.body.data.id}`).send({ name: '测试游戏', status: 'completed', platform: 'PC', progress: '通关', rating: 9, notes: '完成' }).expect(200);
    expect(game.body.data.status).toBe('completed');
    games = await request(app).get('/api/games?status=playing').expect(200);
    expect(games.body.data).toHaveLength(0);

    const schedule = await request(app).post('/api/games/schedules').send({ gameId: game.body.data.id, scheduledDate: '2026-08-27', startTime: '20:00', durationMinutes: 90 }).expect(201);
    const tasks = await request(app).get('/api/tasks?date=2026-08-27').expect(200);
    expect(tasks.body.data[0]).toMatchObject({ title: '游戏：测试游戏', sourceType: 'game_schedule' });
    await request(app).patch(`/api/tasks/${tasks.body.data[0].id}`).send({ isCompleted: true }).expect(200);
    const schedules = await request(app).get('/api/games/schedules/list?date=2026-08-27').expect(200);
    expect(schedules.body.data[0]).toMatchObject({ id: schedule.body.data.id, status: 'completed' });
  });
});
