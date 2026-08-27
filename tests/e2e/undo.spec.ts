import { expect, test } from '@playwright/test';

test('undoes a normal deletion outside the task module', async ({ page }) => {
  const gameName = `撤销删除游戏 ${Date.now()}`;
  await page.goto('/games');
  await page.getByRole('button', { name: '添加游戏' }).click();
  await page.getByLabel('游戏名称').fill(gameName);
  await page.getByRole('dialog', { name: '添加游戏' }).getByLabel('游戏状态').selectOption('playing');
  await page.getByRole('button', { name: '保存游戏' }).click();
  const card = page.locator('.game-card').filter({ hasText: gameName });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: '删除' }).click();
  await expect(card).toBeHidden();
  await page.getByRole('button', { name: '撤销删除' }).click();
  await expect(page.locator('.game-card').filter({ hasText: gameName })).toBeVisible();
});
