import { expect, test } from '@playwright/test';

test('persists preferences and validates a selected backup before restore', async ({ page, request }) => {
  await request.patch('/api/data/settings', { data: { theme: 'system', weekStartsOn: 1, defaultTaskDuration: 30 } });
  const backupResponse = await request.get('/api/data/backup');
  const backup = await backupResponse.json();
  await page.goto('/settings');
  await page.getByLabel('主题设置').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByLabel('一周开始日').selectOption('0');
  await page.getByLabel('默认计划时长').selectOption('45');
  await page.reload();
  await expect(page.getByLabel('主题设置')).toHaveValue('dark');
  await expect(page.getByLabel('一周开始日')).toHaveValue('0');
  await expect(page.getByLabel('默认计划时长')).toHaveValue('45');
  await page.getByLabel('选择备份文件').setInputFiles({ name: 'life-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByText('备份可恢复')).toBeVisible();
  await expect(page.getByRole('button', { name: '确认覆盖并恢复' })).toBeDisabled();
  await page.getByLabel('恢复确认').fill('覆盖当前数据');
  await expect(page.getByRole('button', { name: '确认覆盖并恢复' })).toBeEnabled();
});

test('requires exact confirmation before enabling clear all', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: '清空数据' }).click();
  const clear = page.getByRole('button', { name: '永久清空' });
  await expect(clear).toBeDisabled();
  await page.getByLabel('请输入“清空全部数据”').fill('清空全部数据');
  await expect(clear).toBeEnabled();
  await page.getByRole('button', { name: '取消' }).click();
});
