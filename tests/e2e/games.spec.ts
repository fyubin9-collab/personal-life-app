import { expect, test } from '@playwright/test';

test('adds a playing game and schedules entertainment into today', async ({ page }) => {
  const name = `旅途游戏 ${Date.now()}`;
  await page.goto('/games');
  await page.getByRole('button', { name: '添加游戏' }).click();
  const dialog = page.getByRole('dialog', { name: '添加游戏' });
  await page.getByLabel('游戏名称').fill(name);
  await dialog.getByLabel('游戏状态').selectOption('playing');
  await page.getByLabel('游戏平台').fill('PC');
  await page.getByLabel('游戏进度').fill('第二章');
  await page.getByLabel('游戏评分').fill('8.5');
  await page.getByRole('button', { name: '保存游戏' }).click();
  const card = page.locator('.game-card').filter({ hasText: name });
  await expect(card).toContainText('第二章');
  await card.getByRole('button', { name: '安排时间' }).click();
  await page.getByRole('button', { name: '加入今日计划' }).click();
  await page.getByRole('link', { name: '今日计划' }).click();
  await expect(page.getByText(`游戏：${name}`)).toBeVisible();
});
