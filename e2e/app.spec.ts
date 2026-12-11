import { expect, test } from '@playwright/test';

test('dashboard loads real CoinGecko data', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Solana Narrative Rotation Tracker' }),
  ).toBeVisible();
  // Snapshot timestamp is shown (real data, not mock)
  await expect(page.locator('.meta-bar')).toContainText('Data snapshot:');
  // Share chart renders (Lightweight Charts canvas)
  await expect(page.getByTestId('share-chart')).toBeVisible();
  await expect(
    page.getByTestId('share-chart').locator('canvas').first(),
  ).toBeVisible();
  // Rotation table has 7 sectors
  await expect(page.getByTestId('table-panel').locator('tbody tr')).toHaveCount(
    7,
  );
  // Weekly note renders with a passed fact-check
  await expect(page.getByTestId('note-panel')).toContainText(
    'Fact-check passed',
    { timeout: 15000 },
  );
  // Sector detail + onchain panels render
  await expect(page.getByTestId('sector-panel')).toBeVisible();
  await expect(page.getByTestId('pools-panel')).toBeVisible();
  // Attribution is present
  await expect(page.locator('footer')).toContainText('Data by CoinGecko');
});

test('clicking a sector row switches the detail panel', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('table-panel').locator('tbody tr')).toHaveCount(
    7,
  );
  await page.getByTestId('table-panel').locator('tbody tr').nth(3).click();
  await expect(page.getByTestId('sector-panel')).toBeVisible();
});
