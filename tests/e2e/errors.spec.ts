import { expect, test } from '@playwright/test';

test('shows a clear error when an automatic local save fails', async ({ page }) => {
  await page.route('**/api/memos', async (route) => {
    if (route.request().method() === 'POST') await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ data: null, error: { code: 'WRITE_FAILED', message: '本地数据写入失败，请重试。' } }) });
    else await route.continue();
  });
  await page.goto('/today');
  await page.getByLabel('快速备忘').fill(`失败测试 ${Date.now()}`);
  await expect(page.getByRole('alert')).toContainText('本地数据写入失败，请重试。');
  await expect(page.getByText('已保存到本机')).not.toBeVisible();
});
