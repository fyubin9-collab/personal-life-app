import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase, type DatabaseContext } from '../../server/database/connection';

const contexts: DatabaseContext[] = [];
afterEach(() => contexts.splice(0).forEach((context) => context.database.close()));

function testApp() {
  const context = createDatabase(':memory:');
  contexts.push(context);
  return createApp(context);
}

describe('tasks and memos API', () => {
  it('creates, sorts, completes, deletes, restores and rolls over tasks', async () => {
    const app = testApp();
    const untimed = await request(app).post('/api/tasks').send({ title: '待安排事项', taskDate: '2026-08-27', priority: 'high' }).expect(201);
    const timed = await request(app).post('/api/tasks').send({ title: '九点事项', taskDate: '2026-08-27', startTime: '09:00', priority: 'low' }).expect(201);

    let list = await request(app).get('/api/tasks?date=2026-08-27').expect(200);
    expect(list.body.data.map((task: any) => task.title)).toEqual(['九点事项', '待安排事项']);

    await request(app).patch(`/api/tasks/${timed.body.data.id}`).send({ isCompleted: true }).expect(200);
    list = await request(app).get('/api/tasks?date=2026-08-27').expect(200);
    expect(list.body.data[1].isCompleted).toBe(true);

    await request(app).delete(`/api/tasks/${untimed.body.data.id}`).expect(200);
    await request(app).post(`/api/tasks/${untimed.body.data.id}/restore`).expect(200);
    const rolled = await request(app).post(`/api/tasks/${untimed.body.data.id}/rollover`).expect(200);
    expect(rolled.body.data.taskDate).toBe('2026-08-28');
  });

  it('auto-save target can be created and converted from memo to task once', async () => {
    const app = testApp();
    const memo = await request(app).post('/api/memos').send({ content: '整理桌面文件' }).expect(201);
    await request(app).patch(`/api/memos/${memo.body.data.id}`).send({ content: '整理电脑桌面文件' }).expect(200);
    const converted = await request(app).post(`/api/memos/${memo.body.data.id}/convert-to-task`).send({ taskDate: '2026-08-27' }).expect(201);
    expect(converted.body.data.sourceType).toBe('memo');
    expect(converted.body.data.title).toBe('整理电脑桌面文件');
    await request(app).post(`/api/memos/${memo.body.data.id}/convert-to-task`).send({ taskDate: '2026-08-27' }).expect(409);
  });

  it('rejects invalid task input without writing data', async () => {
    const app = testApp();
    await request(app).post('/api/tasks').send({ title: '', taskDate: 'bad-date' }).expect(400);
    const list = await request(app).get('/api/tasks?date=2026-08-27').expect(200);
    expect(list.body.data).toHaveLength(0);
  });
});
