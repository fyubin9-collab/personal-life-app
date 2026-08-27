import { expect, test } from '@playwright/test';

test('shows live summaries and completes a today task from the dashboard', async ({ page, request }) => {
  const stamp = Date.now();
  const title = `首页行动 ${stamp}`;
  const memo = `首页备忘 ${stamp}`;
  await page.goto('/');
  await expect.poll(async () => (await request.get('/api/health')).ok()).toBe(true);
  const date = await page.evaluate(() => {
    const value = new Date();
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  });
  const taskResponse = await request.post('/api/tasks', { data: { title, taskDate: date, startTime: '00:01', priority: 'high' } });
  const memoResponse = await request.post('/api/memos', { data: { content: memo } });
  expect(taskResponse.ok(), await taskResponse.text()).toBe(true);
  expect(memoResponse.ok(), await memoResponse.text()).toBe(true);

  await page.reload();
  await expect(page.getByRole('heading', { name: '把注意力留给下一件事。' })).toBeVisible();
  await expect(page.getByText(title)).toBeVisible();
  await expect(page.getByText(memo)).toBeVisible();
  const summaries = page.locator('.summary-grid');
  await expect(summaries.getByRole('link', { name: /健身计划/ })).toBeVisible();
  await expect(summaries.getByRole('link', { name: /饮食计划/ })).toBeVisible();
  await expect(summaries.getByRole('link', { name: /游戏娱乐/ })).toBeVisible();
  await expect(summaries.getByRole('link', { name: /开发计划/ })).toBeVisible();
  await expect(summaries.getByRole('link', { name: /未来规划/ })).toBeVisible();
  await page.getByRole('button', { name: `在首页完成 ${title}` }).click();
  await expect(page.getByText(title)).not.toBeVisible();
  await page.getByRole('link', { name: '今日计划' }).click();
  await page.getByRole('button', { name: /已完成/ }).click();
  await expect(page.getByText(title)).toBeVisible();
});

test('auto-saves a quick memo from the dashboard', async ({ page, request }) => {
  const content = `首页随手记 ${Date.now()}`;
  const renamed = `${content} 已整理`;
  await page.goto('/');
  await page.getByLabel('首页快速备忘').fill(content);
  await expect(page.getByText(content)).toBeVisible({ timeout: 4000 });
  await expect.poll(async () => {
    const response = await request.get('/api/memos');
    const body = await response.json();
    return body.data.some((memo: { content: string }) => memo.content === content);
  }).toBe(true);
  const memoCard = page.locator('.dashboard-memo-list article').filter({ hasText: content });
  await memoCard.getByRole('button', { name: '编辑' }).click();
  await page.getByRole('textbox', { name: `编辑备忘 ${content}`, exact: true }).fill(renamed);
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByText(renamed)).toBeVisible();
  await page.locator('.dashboard-memo-list article').filter({ hasText: renamed }).getByRole('button', { name: '删除' }).click();
  await page.getByRole('button', { name: '撤销删除' }).click();
  await expect(page.getByText(renamed)).toBeVisible();
});
