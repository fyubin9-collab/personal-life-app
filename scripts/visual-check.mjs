import { chromium } from '@playwright/test';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const baseUrl = globalThis.process.env.LIFE_APP_URL || 'http://127.0.0.1:5173';
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

try {
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  const bodyText = (await page.locator('body').innerText()).trim();
  if (!bodyText.includes('把注意力留给下一件事。')) throw new Error('首页关键内容没有渲染。');
  if (await page.locator('.vite-error-overlay, #webpack-dev-server-client-overlay').count()) throw new Error('检测到开发错误覆盖层。');
  const overflow = await page.evaluate(() => globalThis.document.documentElement.scrollWidth > globalThis.document.documentElement.clientWidth);
  if (overflow) throw new Error('首页存在横向溢出。');
  await page.screenshot({ path: 'artifacts/dashboard.png', fullPage: true });

  await page.goto(`${baseUrl}/settings`, { waitUntil: 'networkidle' });
  if (!(await page.locator('body').innerText()).includes('主数据文件')) throw new Error('设置页关键内容没有渲染。');
  await page.screenshot({ path: 'artifacts/settings.png', fullPage: true });

  if (errors.length) throw new Error(`浏览器控制台错误：${errors.join(' | ')}`);
  globalThis.console.log(JSON.stringify({ status: 'passed', pages: ['dashboard', 'settings'], consoleErrors: 0, horizontalOverflow: false }));
} finally {
  await browser.close();
}
