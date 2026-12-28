import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const [origin, executablePath] = process.argv.slice(2);
const routes = ['/', '/get-started/', '/skills/', '/cli/', '/api/'];
const navigation = ['Home', 'Get Started', 'Skills', 'CLI', 'API'];
const capabilities = ['identity', 'authentication', 'authorization', 'application-management'];
const browser = await chromium.launch({ executablePath });
const screenshotDirectory = process.env.WALLETAUTH_WEBSITE_SCREENSHOTS;
if (screenshotDirectory) await mkdir(screenshotDirectory, { recursive: true });
try {
  for (const { width, height } of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 844 }]) {
    const context = await browser.newContext({ viewport: { width, height }, javaScriptEnabled: false });
    const page = await context.newPage();
    for (const path of routes) {
      await page.goto(origin + path);
      assert.equal(await page.locator('main h1').count(), 1);
      assert.deepEqual(await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link').allTextContents(), navigation);
      if (path === '/') {
        for (const element of [page.locator('h1'), page.locator('#walletauth-knowledge > blockquote').first(),
          page.locator('#walletauth-knowledge a[href="/get-started/"]').first()]) {
          const box = await element.boundingBox();
          assert.ok(box && box.y + box.height <= height, `Home introduction must fit at ${width}px`);
        }
      }
      if (path !== '/get-started/') {
        const headings = await page.locator('#walletauth-knowledge :is(h2,h3)').evaluateAll((nodes, ids) =>
          nodes.map(node => node.getAttribute('data-hextra-search-id')).filter(id => ids.includes(id)), capabilities);
        assert.deepEqual(headings, capabilities);
        for (const fragment of capabilities) assert.equal(await page.locator(`#${fragment}`).count(), 1);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} overflows at ${width}px`);
      const markdown = await page.request.get(origin + path + 'index.md');
      assert.ok(markdown.ok());
      assert.ok((await markdown.text()).includes(`[Preferred HTML](https://walletauth.dev${path})`));
    }
    await page.goto(origin + '/skills/');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Skip to content');
    const listLink = page.locator('#walletauth-knowledge a[href="#list-applications"]').first();
    await listLink.focus();
    await page.keyboard.press('Enter');
    assert.equal(new URL(page.url()).hash, '#list-applications');
    await page.goBack();
    assert.equal(new URL(page.url()).hash, '');
    await page.goto(origin + '/api/#get-api-applications');
    assert.match(await page.locator('h3[data-hextra-search-id="get-api-applications"]').innerText(), /GET \/api\/applications/);
    await context.close();
  }

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  for (const [query, destination] of [
    ['list applications', '/skills/#list-applications'],
    ['walletauth list', '/cli/#list-applications'],
    ['GET /api/applications', '/api/#get-api-applications'],
  ]) {
    await page.goto(origin);
    await page.keyboard.press('/');
    await page.getByRole('combobox').fill(query);
    await page.locator(`dialog a[href="${destination}"]`).first().click();
    assert.equal(page.url(), origin + destination);
  }
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    await page.goto(origin);
    const warning = page.locator('#walletauth-knowledge > blockquote').first();
    assert.match(await warning.innerText(), /local or test issuer|test WalletAuth deployment/i);
    assert.equal(await page.locator('html').evaluate(node => node.classList.contains('dark')), colorScheme === 'dark');
    const violations = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations;
    assert.deepEqual(violations.map(({ id }) => id), [], `${colorScheme} home accessibility`);
    if (screenshotDirectory) await page.screenshot({ path: join(screenshotDirectory, `home-${colorScheme}.png`) });
  }
  await page.goto(origin + '/cli/#list-applications');
  const example = page.locator('h3[data-hextra-search-id="list-applications"] + div').first();
  await example.getByRole('button', { name: 'Copy code' }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'walletauth list');
  if (screenshotDirectory) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + '/get-started/');
    await page.screenshot({ path: join(screenshotDirectory, 'get-started-mobile.png') });
  }
  await context.close();
  console.log('Checked five-page navigation, no-script articles, Markdown, keyboard and fragment history, local search, themes and copying.');
} finally {
  await browser.close();
}
