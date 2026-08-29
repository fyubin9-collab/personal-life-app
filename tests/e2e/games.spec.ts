import { expect, test } from '@playwright/test';

test('shows the compact empty state, adds a playing game and schedules entertainment into today', async ({ page, request }) => {
  const name = `旅途游戏 ${Date.now()}`;
  for (const status of ['wishlist', 'playing', 'completed', 'paused']) {
    const games = await request.get(`/api/games?status=${status}`);
    const body = await games.json() as { data: Array<{ id: string }> };
    for (const game of body.data) await request.delete(`/api/games/${game.id}`);
  }
  await page.goto('/games');
  await expect(page.getByText('这里还没有游戏')).toBeVisible();
  await page.getByRole('button', { name: '添加第一款游戏' }).click();
  const dialog = page.getByRole('dialog', { name: '添加游戏' });
  await page.getByLabel('游戏名称').fill(name);
  await dialog.getByLabel('游戏状态').selectOption('playing');
  await page.getByLabel('游戏平台').fill('PC');
  await page.getByLabel('游戏进度').fill('第二章');
  await page.getByLabel('游戏评分').fill('8.5');
  await page.getByLabel('最近游玩').fill('2026-08-28');
  await page.getByLabel('个人笔记').fill('值得慢慢探索的旅程。');
  await page.getByRole('button', { name: '保存游戏' }).click();
  let card = page.locator('.game-card').filter({ hasText: name });
  await expect(card).toContainText('第二章');
  await expect(card).toContainText('值得慢慢探索的旅程。');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: 'artifacts/games-with-test-data-1440x900.png' });

  await page.getByRole('tab', { name: '想玩' }).click();
  await expect(page.getByText('“想玩”里还没有游戏')).toBeVisible();
  await expect(page.getByRole('button', { name: '添加第一款游戏' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '添加游戏' })).toBeVisible();
  await page.getByRole('tab', { name: '正在玩' }).click();
  card = page.locator('.game-card').filter({ hasText: name });
  await card.getByRole('button', { name: '编辑' }).click();
  await page.getByLabel('游戏进度').fill('终章');
  await page.getByRole('button', { name: '保存游戏' }).click();
  await expect(card).toContainText('终章');
  await card.getByRole('button', { name: '安排时间' }).click();
  await page.getByRole('button', { name: '加入今日计划' }).click();
  await card.getByRole('button', { name: '删除' }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole('link', { name: '今日计划' }).click();
  await expect(page.getByText(`游戏：${name}`)).toBeVisible();
});
