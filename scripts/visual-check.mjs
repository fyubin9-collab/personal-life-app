import { chromium } from '@playwright/test';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const baseUrl = globalThis.process.env.LIFE_APP_URL || 'http://127.0.0.1:5173';
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

try {
  const checks = [
    { name: 'dashboard-1920x1080', path: '/', width: 1920, height: 1080, expected: '把注意力留给下一件事。' },
    { name: 'games-1440x900', path: '/games', width: 1440, height: 900, expected: '下一段好时间' },
    { name: 'fitness-1440x900', path: '/fitness', width: 1440, height: 900, expected: '本周训练' },
    { name: 'games-narrow-768x900', path: '/games', width: 768, height: 900, expected: '下一段好时间' },
  ];

  for (const check of checks) {
    await page.setViewportSize({ width: check.width, height: check.height });
    await page.goto(`${baseUrl}${check.path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    const bodyText = (await page.locator('body').innerText()).trim();
    if (!bodyText.includes(check.expected)) throw new Error(`${check.name} 关键内容没有渲染。`);
    if (await page.locator('.vite-error-overlay, #webpack-dev-server-client-overlay').count()) throw new Error(`${check.name} 检测到开发错误覆盖层。`);
    const overflow = await page.evaluate(() => globalThis.document.documentElement.scrollWidth > globalThis.document.documentElement.clientWidth);
    if (overflow) throw new Error(`${check.name} 存在横向溢出。`);
    await page.screenshot({ path: `artifacts/${check.name}.png` });
  }

  if (errors.length) throw new Error(`浏览器控制台错误：${errors.join(' | ')}`);
  globalThis.console.log(JSON.stringify({ status: 'passed', screenshots: checks.map((check) => check.name), consoleErrors: 0, horizontalOverflow: false }));
} finally {
  await browser.close();
}
