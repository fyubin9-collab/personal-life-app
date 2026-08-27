import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase, type DatabaseContext } from '../../server/database/connection';

const contexts: DatabaseContext[] = [];
afterEach(() => contexts.splice(0).forEach((context) => context.database.close()));

describe('fitness API', () => {
  it('runs the template, schedule, set recording and history workflow', async () => {
    const context = createDatabase(':memory:');
    contexts.push(context);
    const app = createApp(context);
    const template = await request(app).post('/api/fitness/templates').send({
      name: '腿部力量',
      exercises: [{ name: '深蹲', plannedSets: 2, plannedReps: 8, plannedWeight: 60 }],
    }).expect(201);
    expect(template.body.data.exercises).toHaveLength(1);

    const schedule = await request(app).post('/api/fitness/schedules').send({ templateId: template.body.data.id, scheduledDate: '2026-08-27' }).expect(201);
    await request(app).post('/api/fitness/schedules').send({ templateId: template.body.data.id, scheduledDate: '2026-08-30' }).expect(201);
    const monthSchedules = await request(app).get('/api/fitness/schedules?from=2026-08-01&to=2026-08-31').expect(200);
    expect(monthSchedules.body.data.map((item: { scheduledDate: string }) => item.scheduledDate)).toEqual(['2026-08-27', '2026-08-30']);
    const tasks = await request(app).get('/api/tasks?date=2026-08-27').expect(200);
    expect(tasks.body.data[0]).toMatchObject({ title: '训练：腿部力量', sourceType: 'workout_schedule' });

    let session = await request(app).post('/api/fitness/sessions').send({ scheduleId: schedule.body.data.id }).expect(201);
    expect(session.body.data.sets).toHaveLength(2);
    const firstSet = session.body.data.sets[0];
    session = await request(app).patch(`/api/fitness/sessions/${session.body.data.id}/sets/${firstSet.id}`).send({ weight: 62.5, reps: 8, isCompleted: true }).expect(200);
    expect(session.body.data.sets[0]).toMatchObject({ weight: 62.5, reps: 8, isCompleted: true });
    session = await request(app).post(`/api/fitness/sessions/${session.body.data.id}/sets`).send({ exerciseName: '深蹲' }).expect(201);
    expect(session.body.data.sets).toHaveLength(3);
    await request(app).post(`/api/fitness/sessions/${session.body.data.id}/finish`).expect(200);

    const history = await request(app).get('/api/fitness/sessions').expect(200);
    expect(history.body.data).toHaveLength(1);
    const updatedTasks = await request(app).get('/api/tasks?date=2026-08-27').expect(200);
    expect(updatedTasks.body.data[0].isCompleted).toBe(true);
  });
});
