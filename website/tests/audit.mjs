import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';

const [origin, chromePath] = process.argv.slice(2);
const chrome = await launch({ chromePath, chromeFlags: ['--headless', '--no-sandbox', '--disable-dev-shm-usage'] });
try {
  for (const path of ['/', '/get-started/', '/skills/', '/cli/', '/api/']) {
    const result = await lighthouse(origin + path, {
      port: chrome.port, logLevel: 'error', onlyCategories: ['seo', 'performance'],
    });
    const { seo, performance } = result.lhr.categories;
    const seoScore = Math.round(seo.score * 100);
    const performanceScore = Math.round(performance.score * 100);
    console.log(`${path} SEO ${seoScore}, performance ${performanceScore}`);
    if (seoScore < 95 || performanceScore < 90) {
      throw new Error(`Audit thresholds failed for ${path}`);
    }
  }
} finally {
  await chrome.kill();
}
