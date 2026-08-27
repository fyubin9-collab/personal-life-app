import { expect, test } from '@playwright/test';

test('creates, persists, completes and restores a daily task', async ({ page }) => {
  const title = `阶段四事项 ${Date.now()}`;
  await page.goto('/today');
  await page.getByRole('button', { name: '添加事项' }).click();
  await page.getByLabel('事项标题').fill(title);
  await page.getByLabel('开始时间').fill('09:30');
  await page.getByRole('button', { name: '保存事项' }).click();
  await expect(page.getByText(title)).toBeVisible();
  await page.reload();
  await expect(page.getByText(title)).toBeVisible();

  await page.getByRole('button', { name: `完成 ${title}` }).click();
  await page.getByRole('button', { name: /已完成/ }).click();
  await expect(page.getByText(title)).toBeVisible();
  await page.getByRole('button', { name: `恢复 ${title}` }).click();
  await expect(page.getByRole('button', { name: `完成 ${title}` })).toBeVisible();

  await page.getByRole('button', { name: `删除 ${title}` }).click();
  await expect(page.getByText(title)).toBeHidden();
  await page.getByRole('button', { name: '撤销删除' }).click();
  await expect(page.getByText(title)).toBeVisible();
});

test('auto-saves a memo and converts it to a task', async ({ page }) => {
  const memo = `自动保存备忘 ${Date.now()}`;
  const renamed = `${memo} 已编辑`;
  await page.goto('/today');
  await page.getByLabel('快速备忘').fill(memo);
  await expect(page.locator('.memo-list').getByText(memo)).toBeVisible({ timeout: 5_000 });
  let memoCard = page.locator('.memo-list article').filter({ hasText: memo });
  await memoCard.getByRole('button', { name: '编辑' }).click();
  await page.getByRole('textbox', { name: `编辑备忘 ${memo}`, exact: true }).fill(renamed);
  await page.getByRole('button', { name: '保存', exact: true }).click();
  memoCard = page.locator('.memo-list article').filter({ hasText: renamed });
  await expect(memoCard).toBeVisible();
  await memoCard.getByRole('button', { name: '转为事项' }).click();
  await expect(page.locator('.task-list').getByText(renamed)).toBeVisible();
});
