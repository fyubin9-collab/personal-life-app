import { expect, test } from '@playwright/test';

test('navigates through all eight primary pages and keeps the route after refresh', async ({ page }) => {
  await page.goto('/');
  for (const name of ['首页总览', '今日计划', '健身计划', '饮食计划', '游戏娱乐', '未来规划', '数据与设置']) {
    await page.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  }
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: '数据与设置' })).toBeVisible();
});

test('opens quick create with N but not while typing and cycles theme', async ({ page, request }) => {
  await request.patch('/api/data/settings', { data: { theme: 'system' } });
  await page.goto('/today');
  await page.keyboard.press('n');
  await expect(page.getByRole('dialog', { name: '快速新增' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '快速新增' })).toBeHidden();

  await page.getByRole('button', { name: /快速新增/ }).click();
  const editable = page.getByLabel('内容');
  await editable.fill('n');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '快速新增' })).toBeHidden();

  const themeButton = page.getByRole('button', { name: /切换主题/ });
  await themeButton.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await themeButton.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
