import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase, type DatabaseContext } from '../../server/database/connection';

const contexts: DatabaseContext[] = [];
afterEach(() => contexts.splice(0).forEach((context) => context.database.close()));

describe('local settings, backup and restore', () => {
  it('confirms a manual save with the current database path and timestamp', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    const saved = await request(app).post('/api/data/save').expect(200);
    expect(saved.body.data.databasePath).toBe(':memory:');
    expect(Number.isNaN(Date.parse(saved.body.data.savedAt))).toBe(false);
    const status = await request(app).get('/api/data/status').expect(200);
    expect(status.body.data.lastSavedAt).toBe(saved.body.data.savedAt);
  });

  it('persists settings and restores every exported value including binary covers', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    await request(app).patch('/api/data/settings').send({ theme: 'dark', weekStartsOn: 0, defaultTaskDuration: 45 }).expect(200);
    const task = await request(app).post('/api/tasks').send({ title: '备份前事项', taskDate: '2026-08-27', priority: 'high' }).expect(201);
    const coverBase64 = Buffer.from('binary-cover-data').toString('base64');
    await request(app).post('/api/games').send({ name: '备份游戏', status: 'playing', coverMimeType: 'image/png', coverBase64 }).expect(201);

    const exported = await request(app).get('/api/data/backup').expect(200);
    expect(exported.headers['content-disposition']).toContain('attachment');
    expect(exported.body).toMatchObject({ format: 'personal-life-app-backup', version: 1 });
    expect(exported.body.data.games[0].cover_data).toMatchObject({ __type: 'base64' });
    const preview = await request(app).post('/api/data/restore/preview').send(exported.body).expect(200);
    expect(preview.body.data.counts.daily_tasks).toBe(1);

    await request(app).patch(`/api/tasks/${task.body.data.id}`).send({ title: '备份后改名' }).expect(200);
    await request(app).post('/api/memos').send({ content: '不应保留' }).expect(201);
    await request(app).post('/api/data/restore/commit').send(exported.body).expect(200);
    const tasks = await request(app).get('/api/tasks?date=2026-08-27').expect(200);
    const games = await request(app).get('/api/games').expect(200);
    const memos = await request(app).get('/api/memos').expect(200);
    const settings = await request(app).get('/api/data/settings').expect(200);
    expect(tasks.body.data[0].title).toBe('备份前事项');
    expect(games.body.data[0].coverBase64).toBe(coverBase64);
    expect(memos.body.data).toHaveLength(0);
    expect(settings.body.data).toMatchObject({ theme: 'dark', weekStartsOn: 0, defaultTaskDuration: 45 });
  });

  it('rejects damaged backups without partially replacing current data', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    await request(app).post('/api/tasks').send({ title: '必须保留', taskDate: '2026-08-27' }).expect(201);
    const exported = await request(app).get('/api/data/backup').expect(200);
    exported.body.data.settings = [];
    await request(app).post('/api/data/restore/preview').send(exported.body).expect(400);
    await request(app).post('/api/data/restore/commit').send(exported.body).expect(400);
    const tasks = await request(app).get('/api/tasks?date=2026-08-27').expect(200);
    expect(tasks.body.data.map((task: { title: string }) => task.title)).toContain('必须保留');
  });

  it('requires the exact phrase before clearing all data', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    await request(app).post('/api/memos').send({ content: '待清空' }).expect(201);
    await request(app).delete('/api/data/all').send({ confirmation: '确定' }).expect(400);
    await request(app).delete('/api/data/all').send({ confirmation: '清空全部数据' }).expect(200);
    const memos = await request(app).get('/api/memos').expect(200);
    expect(memos.body.data).toHaveLength(0);
  });

  it('restores a deleted goal together with children removed in the same operation', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    const goal = await request(app).post('/api/goals').send({ name: '可撤销目标', horizon: 'short', status: 'in_progress' }).expect(201);
    const withAction = await request(app).post(`/api/goals/${goal.body.data.id}/actions`).send({ title: '可撤销行动' }).expect(201);
    await request(app).delete(`/api/goals/${goal.body.data.id}`).expect(200);
    await request(app).post('/api/data/undo-delete').send({ entity: 'goal', id: goal.body.data.id }).expect(200);
    const restored = await request(app).get('/api/goals?horizon=short').expect(200);
    expect(restored.body.data[0].id).toBe(goal.body.data.id);
    expect(restored.body.data[0].actions[0].id).toBe(withAction.body.data.actions[0].id);
  });
});
