import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase, type DatabaseContext } from '../../server/database/connection';

const contexts: DatabaseContext[] = [];
afterEach(() => contexts.splice(0).forEach((context) => context.database.close()));

describe('development plans API', () => {
  it('persists a project roadmap and calculates progress', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    const created = await request(app).post('/api/development').send({
      name: '我的生活台', description: '持续完善个人生活应用', currentFocus: '开发计划模块', targetDate: '2026-09-30', status: 'active',
    }).expect(201);
    const projectId = created.body.data.id;
    const firstUpdate = await request(app).post(`/api/development/${projectId}/steps`).send({ title: '完成数据模型' }).expect(201);
    expect(firstUpdate.body.data.steps[0].title).toBe('完成数据模型');
    let updated = await request(app).post(`/api/development/${projectId}/steps`).send({ title: '完成页面交互' }).expect(201);
    expect(updated.body.data.steps.map((step: { title: string }) => step.title)).toEqual(['完成数据模型', '完成页面交互']);
    const firstStep = updated.body.data.steps[0];
    updated = await request(app).patch(`/api/development/${projectId}/steps/${firstStep.id}`).send({ isCompleted: true }).expect(200);
    expect(updated.body.data.progress).toBe(50);

    const projects = await request(app).get('/api/development').expect(200);
    expect(projects.body.data[0]).toMatchObject({ name: '我的生活台', currentFocus: '开发计划模块', progress: 50 });
    const backup = await request(app).get('/api/data/backup').expect(200);
    expect(backup.body.data.development_projects).toHaveLength(1);
    expect(backup.body.data.development_steps).toHaveLength(2);
  });

  it('restores a deleted project together with its roadmap', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    const created = await request(app).post('/api/development').send({ name: '可恢复项目', status: 'idea' }).expect(201);
    await request(app).post(`/api/development/${created.body.data.id}/steps`).send({ title: '第一个阶段' }).expect(201);
    await request(app).delete(`/api/development/${created.body.data.id}`).expect(200);
    await request(app).post('/api/data/undo-delete').send({ entity: 'development-project', id: created.body.data.id }).expect(200);
    const restored = await request(app).get('/api/development').expect(200);
    expect(restored.body.data[0].steps[0].title).toBe('第一个阶段');
  });
});
