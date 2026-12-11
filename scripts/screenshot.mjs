// Captures README screenshots from the running preview (npm run preview on :4173).
// Run: node scripts/screenshot.mjs
// Uses Playwright Chromium (npx playwright install chromium).

import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.SCREENSHOT_URL || 'http://127.0.0.1:4173/';

async function main() {
  mkdirSync('screenshots', { recursive: true });
  const browser = await chromium.launch({
    executablePath:
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  // Wait for the real data: rotation table + fact-checked note.
  await page
    .getByTestId('table-panel')
    .locator('tbody tr')
    .nth(6)
    .waitFor({ timeout: 30000 });
  await page
    .getByTestId('note-panel')
    .getByText('Fact-check passed', { timeout: 30000 })
    .waitFor();
  await page.waitForTimeout(1500); // let charts draw
  await page.screenshot({ path: 'screenshots/01-overview.png' });
  console.log('01-overview.png');

  await page.getByTestId('note-panel').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page
    .getByTestId('note-panel')
    .screenshot({ path: 'screenshots/02-weekly-note.png' });
  console.log('02-weekly-note.png');

  await page.getByTestId('table-panel').locator('tbody tr').nth(1).click();
  await page.getByTestId('sector-panel').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page
    .getByTestId('sector-panel')
    .screenshot({ path: 'screenshots/03-sector-detail.png' });
  console.log('03-sector-detail.png');

  await browser.close();
  console.log('screenshots done');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
