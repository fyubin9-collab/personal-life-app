import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase, type DatabaseContext } from '../../server/database/connection';

const contexts: DatabaseContext[] = [];
afterEach(() => contexts.splice(0).forEach((context) => context.database.close()));

describe('goals API', () => {
  it('tracks milestones and synchronizes a next action through today tasks', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    const goal = await request(app).post('/api/goals').send({ name: '完成个人作品集', description: '整理三个项目', horizon: 'short', status: 'in_progress' }).expect(201);
    let updated = await request(app).post(`/api/goals/${goal.body.data.id}/milestones`).send({ name: '完成首页' }).expect(201);
    const milestone = updated.body.data.milestones[0];
    updated = await request(app).patch(`/api/goals/${goal.body.data.id}/milestones/${milestone.id}`).send({ isCompleted: true }).expect(200);
    expect(updated.body.data.progress).toBe(100);
    updated = await request(app).post(`/api/goals/${goal.body.data.id}/actions`).send({ title: '整理项目截图' }).expect(201);
    const action = updated.body.data.actions[0];
    await request(app).post(`/api/goals/${goal.body.data.id}/actions/${action.id}/send-to-task`).send({ taskDate: '2026-08-27' }).expect(201);
    await request(app).post(`/api/goals/${goal.body.data.id}/actions/${action.id}/send-to-task`).send({ taskDate: '2026-08-27' }).expect(409);
    const tasks = await request(app).get('/api/tasks?date=2026-08-27').expect(200);
    expect(tasks.body.data[0].sourceType).toBe('goal_action');
    await request(app).patch(`/api/tasks/${tasks.body.data[0].id}`).send({ isCompleted: true }).expect(200);
    const goals = await request(app).get('/api/goals?horizon=short').expect(200);
    expect(goals.body.data[0].actions[0].isCompleted).toBe(true);
    await request(app).patch(`/api/tasks/${tasks.body.data[0].id}`).send({ isCompleted: false }).expect(200);
    const restored = await request(app).get('/api/goals?horizon=short').expect(200);
    expect(restored.body.data[0].actions[0].isCompleted).toBe(false);
  });
});
