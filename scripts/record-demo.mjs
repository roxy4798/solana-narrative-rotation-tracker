// Records the demo video footage: REAL screen capture of the running app.
// One Playwright video per narration segment (durations from video/timings.json),
// 1920x1080, so the footage matches the voiceover beat-for-beat.
// Run after `npm run preview` is serving on :4173:  node scripts/record-demo.mjs
// Also captures the 3 README screenshots.

import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.SCREENSHOT_URL || 'http://127.0.0.1:4173/';
const timings = JSON.parse(readFileSync('video/timings.json', 'utf-8'));
const dur = (name) =>
  timings.segments.find((s) => s.name === name)?.duration ?? 10;

async function segment(browser, name, actions) {
  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: 'video/clips', size: { width: 1920, height: 1080 } },
  });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page
    .getByTestId('table-panel')
    .locator('tbody tr')
    .nth(6)
    .waitFor({ timeout: 30000 });
  await page
    .getByTestId('note-panel')
    .getByText('Fact-check passed', { timeout: 30000 })
    .waitFor();
  await page.waitForTimeout(800);
  await actions(page);
  await ctx.close(); // flushes the video file
  console.log('recorded', name);
}

async function main() {
  mkdirSync('video/clips', { recursive: true });
  mkdirSync('screenshots', { recursive: true });
  const browser = await chromium.launch({
    executablePath:
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });

  // Seg 1 — intro: header + SOL card
  await segment(browser, 'intro', async (page) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(dur('intro') * 1000);
  });

  // Seg 2 — product: share chart
  await segment(browser, 'product', async (page) => {
    await page.getByTestId('share-panel').scrollIntoViewIfNeeded();
    await page.waitForTimeout(2000);
    await page.locator('.legend-item').nth(1).hover();
    await page.waitForTimeout((dur('product') - 2) * 1000);
  });

  // Seg 3 — live data: refresh SOL price
  await segment(browser, 'live', async (page) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: /Refresh live SOL price/ }).click();
    await page.waitForTimeout(dur('live') * 1000);
  });

  // Seg 4 — rotation: chart + table, click RWA row (2nd row by share)
  await segment(browser, 'rotation', async (page) => {
    await page.getByTestId('share-panel').scrollIntoViewIfNeeded();
    await page.waitForTimeout(dur('rotation') * 0.4 * 1000);
    await page.getByTestId('table-panel').scrollIntoViewIfNeeded();
    await page.getByTestId('table-panel').locator('tbody tr').nth(1).click();
    await page.waitForTimeout(dur('rotation') * 0.6 * 1000);
    // README screenshot 1: full overview
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'screenshots/01-overview.png' });
  });

  // Seg 5 — weekly note
  await segment(browser, 'note', async (page) => {
    await page.getByTestId('note-panel').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    await page
      .getByTestId('note-panel')
      .screenshot({ path: 'screenshots/02-weekly-note.png' });
    await page.waitForTimeout((dur('note') - 1) * 1000);
  });

  // Seg 6 — detail + onchain
  await segment(browser, 'detail', async (page) => {
    await page.getByTestId('table-panel').locator('tbody tr').nth(1).click();
    await page.getByTestId('sector-panel').scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await page
      .getByTestId('sector-panel')
      .screenshot({ path: 'screenshots/03-sector-detail.png' });
    await page.waitForTimeout((dur('detail') - 1) * 0.4 * 1000);
    await page.getByTestId('pools-panel').scrollIntoViewIfNeeded();
    await page.waitForTimeout((dur('detail') - 1) * 0.6 * 1000);
  });

  // Seg 7 — close: footer
  await segment(browser, 'close', async (page) => {
    await page.locator('footer').scrollIntoViewIfNeeded();
    await page.waitForTimeout(dur('close') * 1000);
  });

  await browser.close();
  console.log('recording done — clips in video/clips/');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
