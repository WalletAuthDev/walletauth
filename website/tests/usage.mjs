import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const [origin, executablePath] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath });
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 844 }]) {
    const page = await browser.newPage({ viewport, javaScriptEnabled: false });
    await page.goto(origin);
    for (const selector of ['h1', '#walletauth-knowledge > p:nth-of-type(2)', '#walletauth-knowledge a[href="/get-started/skill/"]']) {
      const box = await page.locator(selector).first().boundingBox();
      assert.ok(box && box.y + box.height <= viewport.height, `${selector} must be above the fold at ${viewport.width}px`);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Horizontal overflow at ${viewport.width}px`);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Skip to content');
    assert.ok(await page.evaluate(() => document.activeElement.getBoundingClientRect().x >= 0), 'Keyboard focus must be visible');
    await page.locator('#walletauth-knowledge a[href="/get-started/skill/"]').click();
    assert.match(await page.locator('h1').innerText(), /WalletAuth Skill/);
    await page.close();
  }

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  await page.goto(origin);
  await page.locator('#walletauth-knowledge a[href="/reference/urls/"]').click();
  assert.match(await page.locator('h1').innerText(), /WalletAuth domains and URLs/);
  const guidance = await page.locator('#walletauth-knowledge').innerText();
  const markdownHome = await page.request.get(new URL('/index.md', origin).href);
  assert.ok(markdownHome.ok());
  const homeSource = await markdownHome.text();
  assert.ok(homeSource.includes('(https://walletauth.dev/get-started/skill/)'));
  for (const entry of ['cli', 'skill']) {
    const onboarding = await page.request.get(new URL(`/get-started/${entry}/index.md`, origin).href);
    assert.ok(onboarding.ok());
    assert.ok((await onboarding.text()).includes('(https://walletauth.dev/reference/urls/)'));
  }
  const markdownReference = await page.request.get(new URL('/reference/urls/index.md', origin).href);
  assert.ok(markdownReference.ok());
  const referenceSource = await markdownReference.text();
  for (const value of [
    'https://walletauth.dev',
    'https://id.walletauth.dev',
    'https://id.walletauth.dev/api/auth',
    'https://id.walletauth.dev/api/applications',
    'Hosted service availability is pending production verification.',
    'on an explicitly enabled local or test issuer',
  ]) {
    assert.ok(guidance.includes(value) && referenceSource.includes(value), `Missing guidance in HTML or Markdown for ${value}`);
  }
  await page.goto(origin);
  await page.keyboard.press('/');
  const search = page.getByRole('combobox');
  await search.fill('list applications');
  const result = page.locator('dialog a[href^="/tasks/manage"]').first();
  await result.waitFor();
  await page.keyboard.press('Escape');
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    await page.reload();
    const warning = page.locator('#walletauth-knowledge > p').nth(1);
    assert.match(await warning.innerText(), /test WalletAuth deployment/i);
    assert.equal(await page.locator('html').evaluate(node => node.classList.contains('dark')), colorScheme === 'dark');
    const contrast = await warning.evaluate(node => {
      const luminance = color => {
        const [red, green, blue] = color.match(/\d+/g).map(level => {
          const channel = Number(level) / 255;
          return channel < 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      };
      const { color, backgroundColor } = getComputedStyle(node);
      const levels = [luminance(color), luminance(backgroundColor)].sort((a, b) => b - a);
      return (levels[0] + 0.05) / (levels[1] + 0.05);
    });
    assert.ok(contrast >= 4.5, `${colorScheme} issuer warning contrast ${contrast}`);
  }
  await page.goto(`${origin}/tasks/manage/`);
  const code = page.locator('pre code').first();
  await page.getByRole('button', { name: 'Copy code' }).first().click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), (await code.textContent()).trim());
  await context.close();
  console.log('Checked responsive no-script onboarding, HTML and Markdown URL guidance, keyboard skip, local search, themes and command copying.');
} finally {
  await browser.close();
}
