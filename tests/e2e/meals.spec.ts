import { expect, test } from '@playwright/test';

test('records meals separately and reuses a dish through the shopping list', async ({ page }) => {
  const dishName = `番茄炒蛋 ${Date.now()}`;
  const ingredientName = `番茄${Date.now()}`;
  await page.goto('/meals');
  await expect(page.locator('.month-calendar')).toBeVisible();
  await page.getByLabel('早餐计划').fill('燕麦和牛奶');
  await page.getByLabel('早餐实际').fill('鸡蛋和咖啡');
  await Promise.all([
    page.waitForResponse((response) => response.url().includes('/api/meals/entries') && response.request().method() === 'PUT'),
    page.locator('.selected-day-heading h3').click(),
  ]);
  await page.reload();
  await expect(page.getByLabel('早餐计划')).toHaveValue('燕麦和牛奶');
  await expect(page.getByLabel('早餐实际')).toHaveValue('鸡蛋和咖啡');
  await expect(page.locator('.month-calendar-day.selected')).toContainText(/计划 [1-4]\/4/);

  await page.getByRole('button', { name: '常用菜品' }).click();
  await page.getByLabel('菜品名称').fill(dishName);
  await page.getByLabel('默认食材').fill(`${ingredientName}|2个\n鸡蛋|3个`);
  await page.getByRole('button', { name: '保存菜品' }).click();
  const dish = page.locator('.dish-grid article').filter({ hasText: dishName });
  await expect(dish).toBeVisible();
  const renamedDish = `${dishName} 家常版`;
  await dish.getByRole('button', { name: `编辑菜品 ${dishName}` }).click();
  await page.getByLabel('菜品名称').fill(renamedDish);
  await page.getByRole('button', { name: '保存菜品' }).click();
  const editedDish = page.locator('.dish-grid article').filter({ hasText: renamedDish });
  await expect(editedDish).toBeVisible();
  await editedDish.getByLabel(`选择 ${renamedDish} 的餐次`).selectOption('lunch');
  await editedDish.getByRole('button', { name: '用于当天' }).click();
  await expect(page.getByLabel('午餐计划')).toHaveValue(renamedDish);
  await editedDish.getByRole('button', { name: '加入购物清单' }).click();
  const newestTomato = page.locator('.shopping-list article').filter({ hasText: ingredientName });
  await expect(newestTomato).toBeVisible();
  const renamedIngredient = `${ingredientName}熟成`;
  await newestTomato.getByRole('button', { name: `编辑购物项按钮 ${ingredientName}` }).click();
  await page.getByRole('textbox', { name: `编辑购物项 ${ingredientName}`, exact: true }).fill(renamedIngredient);
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const editedIngredient = page.locator('.shopping-list article').filter({ hasText: renamedIngredient });
  await editedIngredient.getByRole('button', { name: `已购买 ${renamedIngredient}` }).click();
  await expect(page.getByRole('button', { name: `取消购买 ${renamedIngredient}` })).toBeVisible();
  await page.getByRole('button', { name: '清空本餐' }).first().click();
  await expect(page.getByLabel('早餐计划')).toHaveValue('');
  const anotherDay = page.locator('.month-calendar-day.in-month:not(.selected)').first();
  const anotherDayLabel = await anotherDay.getAttribute('aria-label');
  await anotherDay.click();
  await expect(page.getByRole('button', { name: anotherDayLabel || '' })).toHaveAttribute('aria-pressed', 'true');
});
