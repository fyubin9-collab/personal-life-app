import { expect, test } from '@playwright/test';

test('creates a workout plan and records a completed workout', async ({ page }) => {
  const name = `腿部训练 ${Date.now()}`;
  await page.goto('/fitness');
  await expect(page.locator('.month-calendar')).toBeVisible();
  await page.getByRole('button', { name: '新建训练方案' }).click();
  await page.getByLabel('方案名称').fill(name);
  await page.getByRole('textbox', { name: '动作 1', exact: true }).fill('深蹲');
  await page.getByLabel('组数 1').fill('2');
  await page.getByLabel('次数 1').fill('8');
  await page.getByLabel('重量 1').fill('50');
  await page.getByRole('button', { name: '保存方案' }).click();

  const templateCard = page.locator('.template-card').filter({ hasText: name });
  await expect(templateCard).toBeVisible();
  await templateCard.getByRole('button', { name: '安排到所选日期' }).click();
  await expect(page.locator('.month-calendar-day.selected')).toContainText(name);
  const scheduleCard = page.locator('.schedule-card').filter({ hasText: name });
  await expect(scheduleCard).toBeVisible();
  await scheduleCard.getByRole('button', { name: '开始训练' }).click();
  await expect(page.getByText('逐组记录')).toBeVisible();
  await page.getByLabel('深蹲 第1组重量').fill('52.5');
  await page.getByLabel('深蹲 第1组重量').blur();
  await page.getByRole('button', { name: '完成 深蹲 第1组' }).click();
  await page.getByRole('button', { name: '结束训练' }).click();
  await expect(page.getByText('逐组记录')).toBeHidden();
  await expect(page.locator('.history-strip article').first()).toContainText('组完成');
});

test('moves the fitness calendar to another month and selects a day', async ({ page }) => {
  await page.goto('/fitness');
  const currentMonth = await page.locator('.month-calendar-title').textContent();
  await page.getByRole('button', { name: '下个月' }).click();
  await expect(page.locator('.month-calendar-title')).not.toHaveText(currentMonth || '');
  const day = page.locator('.month-calendar-day.in-month').nth(10);
  await day.click();
  await expect(day).toHaveAttribute('aria-pressed', 'true');
});
