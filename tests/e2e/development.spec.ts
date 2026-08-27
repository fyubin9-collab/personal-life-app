import { expect, test } from '@playwright/test';

test('creates and persists a development roadmap', async ({ page }) => {
  const stamp = Date.now();
  const projectName = `生活台迭代 ${stamp}`;
  await page.goto('/development');
  await expect(page.getByRole('heading', { name: '让项目沿路线前进' })).toBeVisible();
  await page.getByRole('button', { name: '创建开发项目' }).click();
  await page.getByLabel('项目名称').fill(projectName);
  await page.getByLabel('当前开发焦点').fill('完成日历视图');
  await page.getByLabel('开发项目状态').selectOption('active');
  await page.getByRole('button', { name: '保存开发项目' }).click();

  const card = page.locator('.development-card').filter({ hasText: projectName });
  await expect(card).toContainText('完成日历视图');
  await card.getByLabel(`${projectName}新开发步骤`).fill('完成数据结构');
  await card.getByRole('button', { name: '添加开发步骤' }).click();
  await card.getByLabel(`${projectName}新开发步骤`).fill('完成页面交互');
  await card.getByRole('button', { name: '添加开发步骤' }).click();
  await card.getByRole('button', { name: '完成开发步骤 完成数据结构' }).click();
  await expect(card).toContainText('50%');

  await page.reload();
  const persisted = page.locator('.development-card').filter({ hasText: projectName });
  await expect(persisted).toContainText('完成页面交互');
  await expect(persisted).toContainText('50%');
  await persisted.getByRole('button', { name: '删除项目' }).click();
  await expect(persisted).toBeHidden();
});
