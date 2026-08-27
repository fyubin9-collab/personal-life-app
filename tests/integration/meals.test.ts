import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase, type DatabaseContext } from '../../server/database/connection';

const contexts: DatabaseContext[] = [];
afterEach(() => contexts.splice(0).forEach((context) => context.database.close()));

describe('meals API', () => {
  it('keeps planned and actual meals separate and manages dishes and shopping', async () => {
    const context = createDatabase(':memory:'); contexts.push(context); const app = createApp(context);
    let meal = await request(app).put('/api/meals/entries').send({ mealDate: '2026-08-27', mealType: 'breakfast', plannedContent: '燕麦', actualContent: '鸡蛋', notes: '起晚了' }).expect(200);
    expect(meal.body.data).toMatchObject({ plannedContent: '燕麦', actualContent: '鸡蛋' });
    meal = await request(app).put('/api/meals/entries').send({ mealDate: '2026-08-27', mealType: 'breakfast', plannedContent: '燕麦和牛奶', actualContent: '鸡蛋', notes: null }).expect(200);
    expect(meal.body.data.plannedContent).toBe('燕麦和牛奶');
    await request(app).put('/api/meals/entries').send({ mealDate: '2026-08-30', mealType: 'dinner', plannedContent: '杂粮饭', actualContent: null, notes: null }).expect(200);
    const monthMeals = await request(app).get('/api/meals/entries?from=2026-08-01&to=2026-08-31').expect(200);
    expect(monthMeals.body.data.map((item: { mealDate: string }) => item.mealDate)).toEqual(['2026-08-27', '2026-08-30']);

    const dish = await request(app).post('/api/meals/dishes').send({ name: '番茄炒蛋', ingredients: [{ name: '番茄', quantity: '2个' }, { name: '鸡蛋', quantity: '3个' }] }).expect(201);
    expect(dish.body.data.ingredients).toHaveLength(2);
    await request(app).post(`/api/meals/dishes/${dish.body.data.id}/add-to-shopping`).expect(201);
    let shopping = await request(app).get('/api/meals/shopping').expect(200);
    expect(shopping.body.data).toHaveLength(2);
    await request(app).patch(`/api/meals/shopping/${shopping.body.data[0].id}`).send({ isPurchased: true }).expect(200);
    await request(app).delete('/api/meals/shopping/completed').expect(200);
    shopping = await request(app).get('/api/meals/shopping').expect(200);
    expect(shopping.body.data).toHaveLength(1);

    const tasks = await request(app).get('/api/tasks?date=2026-08-27').expect(200);
    expect(tasks.body.data).toHaveLength(0);
  });
});
