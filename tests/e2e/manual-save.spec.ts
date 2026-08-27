import { expect, test } from '@playwright/test';

test('manually saves a pending memo before the auto-save delay', async ({ page }) => {
  const content = `立即保存备忘 ${Date.now()}`;
  await page.goto('/today');
  await page.getByLabel('快速备忘').fill(content);
  await page.getByRole('button', { name: '保存到本机' }).click();
  await expect(page.getByRole('button', { name: '已保存' })).toBeVisible();
  await page.reload();
  await expect(page.getByText(content)).toBeVisible();
});

test('manually saves the focused meal form', async ({ page }) => {
  const breakfast = `手动保存早餐 ${Date.now()}`;
  await page.goto('/meals');
  await page.getByLabel('早餐计划').fill(breakfast);
  await page.getByRole('button', { name: '保存到本机' }).click();
  await expect(page.getByRole('button', { name: '已保存' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('早餐计划')).toHaveValue(breakfast);
});
