import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase, type DatabaseContext } from '../../server/database/connection';

const contexts: DatabaseContext[] = [];
afterEach(() => contexts.splice(0).forEach((context) => context.database.close()));

describe('dashboard API', () => {
  it('aggregates live module data without creating a second copy', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    const date = '2026-08-27';
    await request(app).post('/api/tasks').send({ title: '首页测试事项', taskDate: date, priority: 'high' }).expect(201);
    await request(app).post('/api/memos').send({ content: '首页测试备忘' }).expect(201);
    const template = await request(app).post('/api/fitness/templates').send({ name: '上肢训练', exercises: [{ name: '俯卧撑', plannedSets: 3, plannedReps: 12 }] }).expect(201);
    await request(app).post('/api/fitness/schedules').send({ templateId: template.body.data.id, scheduledDate: date }).expect(201);
    await request(app).put('/api/meals/entries').send({ mealDate: date, mealType: 'breakfast', plannedContent: '燕麦', actualContent: '燕麦和鸡蛋' }).expect(200);
    await request(app).post('/api/meals/shopping').send({ name: '牛奶', quantity: '1 盒' }).expect(201);
    const game = await request(app).post('/api/games').send({ name: '星际拓荒', status: 'playing' }).expect(201);
    await request(app).post('/api/games/schedules').send({ gameId: game.body.data.id, scheduledDate: date, startTime: '20:00', durationMinutes: 60 }).expect(201);
    await request(app).post('/api/development').send({ name: '我的生活台', currentFocus: '完善日历', status: 'active' }).expect(201);
    const goal = await request(app).post('/api/goals').send({ name: '完成作品集', horizon: 'short', status: 'in_progress' }).expect(201);
    await request(app).post(`/api/goals/${goal.body.data.id}/actions`).send({ title: '整理首页截图' }).expect(201);

    const result = await request(app).get(`/api/dashboard?date=${date}`).expect(200);
    expect(result.body.data.taskSummary).toEqual({ total: 3, completed: 0 });
    expect(result.body.data.memos[0].content).toBe('首页测试备忘');
    expect(result.body.data.fitness.today.name).toBe('上肢训练');
    expect(result.body.data.meals).toEqual({ plannedCount: 1, actualCount: 1, shoppingCount: 1 });
    expect(result.body.data.games).toMatchObject({ playingCount: 1, nextSchedule: { name: '星际拓荒' } });
    expect(result.body.data.development).toEqual({ activeCount: 1, current: { name: '我的生活台', focus: '完善日历' } });
    expect(result.body.data.goals).toEqual({ activeCount: 1, nextAction: { goalName: '完成作品集', title: '整理首页截图' } });
  });

  it('rejects an invalid dashboard date', async () => {
    const context = createDatabase(':memory:'); contexts.push(context);
    await request(createApp(context)).get('/api/dashboard?date=today').expect(400);
  });
});
