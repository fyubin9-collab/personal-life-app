import { expect, test } from '@playwright/test';

test('quick create uses a different native record for each module', async ({ page }) => {
  const stamp = Date.now();
  const cases = [
    { path: '/fitness', value: `快捷训练 ${stamp}`, result: '.template-card' },
    { path: '/meals', value: `快捷食材 ${stamp}`, result: '.shopping-list' },
    { path: '/games', value: `快捷游戏 ${stamp}`, result: '.game-library' },
    { path: '/future', value: `快捷目标 ${stamp}`, result: '.goal-list' },
  ];
  for (const item of cases) {
    await page.goto(item.path);
    await page.getByRole('button', { name: /快速新增/ }).click();
    await page.getByLabel('内容').fill(item.value);
    await page.getByRole('button', { name: '保存' }).click();
    await expect(page.locator(item.result).getByText(item.value)).toBeVisible();
  }
});
