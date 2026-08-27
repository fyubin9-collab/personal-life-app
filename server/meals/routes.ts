import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { DatabaseContext } from '../database/connection';
import { HttpError } from '../errors';

const mealType = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);
const nullableText = z.string().trim().nullable().optional().transform((value) => value || null);
const mealSchema = z.object({
  mealDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType,
  plannedContent: nullableText,
  actualContent: nullableText,
  notes: nullableText,
});
const dishSchema = z.object({
  name: z.string().trim().min(1),
  ingredients: z.array(z.object({ name: z.string().trim().min(1), quantity: nullableText })).default([]),
});
const shoppingSchema = z.object({ name: z.string().trim().min(1), quantity: nullableText });
const timestamp = () => new Date().toISOString();
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

function mealMap(row: any) { return { id: row.id, mealDate: row.meal_date, mealType: row.meal_type, plannedContent: row.planned_content, actualContent: row.actual_content, notes: row.notes }; }
function shoppingMap(row: any) { return { id: row.id, name: row.name, quantity: row.quantity, isPurchased: Boolean(row.is_purchased) }; }

function dishById(context: DatabaseContext, id: string) {
  const row = context.database.prepare('SELECT * FROM favorite_dishes WHERE id = ? AND deleted_at IS NULL').get(id) as any;
  if (!row) throw new HttpError(404, 'NOT_FOUND', '没有找到这道常用菜品。');
  const ingredients = context.database.prepare('SELECT * FROM dish_ingredients WHERE dish_id = ? AND deleted_at IS NULL ORDER BY created_at').all(id) as any[];
  return { id: row.id, name: row.name, ingredients: ingredients.map((item) => ({ id: item.id, name: item.name, quantity: item.quantity })) };
}

export function createMealRouter(context: DatabaseContext) {
  const router = Router();
  router.get('/entries', (request, response) => {
    const from = request.query.from ? dateSchema.parse(request.query.from) : null;
    const to = request.query.to ? dateSchema.parse(request.query.to) : null;
    const date = !from && !to ? dateSchema.parse(request.query.date) : null;
    if (Boolean(from) !== Boolean(to)) throw new HttpError(400, 'INVALID_DATE_RANGE', '请同时提供开始和结束日期。');
    const query = `SELECT * FROM meal_entries WHERE ${from ? 'meal_date BETWEEN ? AND ?' : 'meal_date = ?'}
      AND deleted_at IS NULL ORDER BY meal_date, created_at`;
    const rows = (from
      ? context.database.prepare(query).all(from, to)
      : context.database.prepare(query).all(date)) as any[];
    response.json({ data: rows.map(mealMap), error: null });
  });
  router.put('/entries', (request, response) => {
    const input = mealSchema.parse(request.body);
    const existing = context.database.prepare('SELECT * FROM meal_entries WHERE meal_date = ? AND meal_type = ? AND deleted_at IS NULL').get(input.mealDate, input.mealType) as any;
    const time = timestamp();
    const id = existing?.id || randomUUID();
    if (existing) context.database.prepare('UPDATE meal_entries SET planned_content = ?, actual_content = ?, notes = ?, updated_at = ? WHERE id = ?').run(input.plannedContent, input.actualContent, input.notes, time, id);
    else context.database.prepare('INSERT INTO meal_entries (id, meal_date, meal_type, planned_content, actual_content, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, input.mealDate, input.mealType, input.plannedContent, input.actualContent, input.notes, time, time);
    const row = context.database.prepare('SELECT * FROM meal_entries WHERE id = ?').get(id);
    response.json({ data: mealMap(row), error: null });
  });
  router.delete('/entries/:id', (request, response) => {
    const result = context.database.prepare('UPDATE meal_entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL').run(timestamp(), timestamp(), request.params.id);
    if (!result.changes) throw new HttpError(404, 'NOT_FOUND', '没有找到这条饮食记录。');
    response.json({ data: { id: request.params.id }, error: null });
  });

  router.get('/dishes', (_request, response) => {
    const ids = context.database.prepare('SELECT id FROM favorite_dishes WHERE deleted_at IS NULL ORDER BY updated_at DESC').all() as Array<{ id: string }>;
    response.json({ data: ids.map(({ id }) => dishById(context, id)), error: null });
  });
  router.post('/dishes', (request, response) => {
    const input = dishSchema.parse(request.body);
    const id = randomUUID(); const time = timestamp();
    context.database.transaction(() => {
      context.database.prepare('INSERT INTO favorite_dishes (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').run(id, input.name, time, time);
      const insert = context.database.prepare('INSERT INTO dish_ingredients (id, dish_id, name, quantity, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
      input.ingredients.forEach((ingredient) => insert.run(randomUUID(), id, ingredient.name, ingredient.quantity, time, time));
    })();
    response.status(201).json({ data: dishById(context, id), error: null });
  });
  router.put('/dishes/:id', (request, response) => {
    const input = dishSchema.parse(request.body); dishById(context, request.params.id); const time = timestamp();
    context.database.transaction(() => {
      context.database.prepare('UPDATE favorite_dishes SET name = ?, updated_at = ? WHERE id = ?').run(input.name, time, request.params.id);
      context.database.prepare('UPDATE dish_ingredients SET deleted_at = ?, updated_at = ? WHERE dish_id = ? AND deleted_at IS NULL').run(time, time, request.params.id);
      const insert = context.database.prepare('INSERT INTO dish_ingredients (id, dish_id, name, quantity, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
      input.ingredients.forEach((ingredient) => insert.run(randomUUID(), request.params.id, ingredient.name, ingredient.quantity, time, time));
    })();
    response.json({ data: dishById(context, request.params.id), error: null });
  });
  router.delete('/dishes/:id', (request, response) => {
    dishById(context, request.params.id);
    context.database.prepare('UPDATE favorite_dishes SET deleted_at = ?, updated_at = ? WHERE id = ?').run(timestamp(), timestamp(), request.params.id);
    response.json({ data: { id: request.params.id }, error: null });
  });
  router.post('/dishes/:id/add-to-shopping', (request, response) => {
    const dish = dishById(context, request.params.id); const time = timestamp();
    const insert = context.database.prepare('INSERT INTO shopping_items (id, name, quantity, created_at, updated_at) VALUES (?, ?, ?, ?, ?)');
    context.database.transaction(() => dish.ingredients.forEach((ingredient: any) => insert.run(randomUUID(), ingredient.name, ingredient.quantity, time, time)))();
    response.status(201).json({ data: { added: dish.ingredients.length }, error: null });
  });

  router.get('/shopping', (_request, response) => {
    const rows = context.database.prepare('SELECT * FROM shopping_items WHERE deleted_at IS NULL ORDER BY is_purchased, created_at DESC').all() as any[];
    response.json({ data: rows.map(shoppingMap), error: null });
  });
  router.post('/shopping', (request, response) => {
    const input = shoppingSchema.parse(request.body); const id = randomUUID(); const time = timestamp();
    context.database.prepare('INSERT INTO shopping_items (id, name, quantity, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(id, input.name, input.quantity, time, time);
    response.status(201).json({ data: shoppingMap(context.database.prepare('SELECT * FROM shopping_items WHERE id = ?').get(id)), error: null });
  });
  router.delete('/shopping/completed', (_request, response) => {
    const time = timestamp();
    const result = context.database.prepare('UPDATE shopping_items SET deleted_at = ?, updated_at = ? WHERE is_purchased = 1 AND deleted_at IS NULL').run(time, time);
    response.json({ data: { removed: result.changes }, error: null });
  });
  router.patch('/shopping/:id', (request, response) => {
    const input = shoppingSchema.partial().extend({ isPurchased: z.boolean().optional() }).parse(request.body);
    const row = context.database.prepare('SELECT * FROM shopping_items WHERE id = ? AND deleted_at IS NULL').get(request.params.id) as any;
    if (!row) throw new HttpError(404, 'NOT_FOUND', '没有找到购物项。');
    context.database.prepare('UPDATE shopping_items SET name = ?, quantity = ?, is_purchased = ?, updated_at = ? WHERE id = ?')
      .run(input.name ?? row.name, input.quantity === undefined ? row.quantity : input.quantity, input.isPurchased === undefined ? row.is_purchased : input.isPurchased ? 1 : 0, timestamp(), row.id);
    response.json({ data: shoppingMap(context.database.prepare('SELECT * FROM shopping_items WHERE id = ?').get(row.id)), error: null });
  });
  router.delete('/shopping/:id', (request, response) => {
    const result = context.database.prepare('UPDATE shopping_items SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL').run(timestamp(), timestamp(), request.params.id);
    if (!result.changes) throw new HttpError(404, 'NOT_FOUND', '没有找到购物项。');
    response.json({ data: { id: request.params.id }, error: null });
  });
  return router;
}
