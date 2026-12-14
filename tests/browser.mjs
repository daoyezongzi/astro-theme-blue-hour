import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright';

const browser = await chromium.launch();
const server = await preview({ server: { host: '127.0.0.1', port: 4361 } });
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      baseURL: 'http://127.0.0.1:' + server.port,
      viewport: { width, height: width === 390 ? 844 : 900 },
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6000);
    await page.goto('/');
    await page.waitForSelector('.frame-switch');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: '.work/home-' + width + '.png', animations: 'disabled' });
    const title = await page.locator('.frame-notes a:visible span').first().innerText();
    await page.click('[data-step="1"]');
    assert.equal(await page.getAttribute('.blue-hour', 'data-scene'), '1');
    const mode = await page.getAttribute('html', 'data-atmosphere');
    await page.click('[data-atmosphere-toggle]');
    assert.notEqual(await page.getAttribute('html', 'data-atmosphere'), mode);
    await page.click('.search-trigger');
    await page.fill('#search-input', title.replace('↗', '').trim());
    await page.waitForSelector('#search-dialog li a');
    await page.keyboard.press('Escape');
    const quote = await page.innerText('[data-letter-quote]');
    await page.click('[data-letter-next]');
    await page.waitForFunction(previous => document.querySelector('[data-letter-quote]').innerText !== previous, quote);
    await page.goto('/photos/');
    await page.waitForSelector('#canvas button');
    await page.locator('#canvas button').evaluateAll(cards => {
      const card = cards.find(item => {
        const box = item.getBoundingClientRect();
        return box.right > 0 && box.left < innerWidth && box.top < innerHeight && box.bottom > 0;
      });
      if (!(card instanceof HTMLButtonElement)) throw new Error('视口中没有照片按钮');
      card.click();
    });
    await page.waitForSelector('#viewer[open]');
    await page.locator('#viewer-image').evaluate(image => image.decode());
    await page.keyboard.press('Escape');
    await page.waitForSelector('#viewer', { state: 'hidden' });
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width + 'px 验证通过');
  }
} finally {
  await browser.close();
  await server.stop();
}
