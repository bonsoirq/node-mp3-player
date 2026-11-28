const { test, expect } = require('@playwright/test');

const audio = (page, prop) => page.evaluate((p) => document.querySelector('#audio')[p], prop);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.album')).toHaveCount(3);
});

test('lists albums and shows first album', async ({ page }) => {
  await expect(page.locator('.album')).toHaveText(['Chopin Waltzes', 'Goldberg Variations', 'Orchestral Suite No 2']);
  await expect(page.locator('.song')).toHaveText(['01 - Waltz in A minor, B 150', '02 - Waltz Op. 34 No. 3']);
});

test('switches album', async ({ page }) => {
  await page.locator('.album', { hasText: 'Goldberg Variations' }).click();
  await expect(page.locator('.song')).toHaveCount(3);
  await expect(page.locator('.song').first()).toHaveText('01 - Variation 4');
});

test('plays and pauses a song', async ({ page }) => {
  await page.locator('.song').first().click();
  await expect(page.locator('#now-playing')).toHaveText('Chopin Waltzes — 01 - Waltz in A minor, B 150');
  await expect(page.locator('#a_pause')).toBeVisible();
  await expect(page.locator('#a_play')).toBeHidden();
  expect(await audio(page, 'src')).toMatch(/\/mp3\/Chopin%20Waltzes\/01%20-%20Waltz%20in%20A%20minor%2C%20B%20150\.mp3$/);

  await page.locator('#a_pause').click();
  await expect(page.locator('#a_play')).toBeVisible();
  expect(await audio(page, 'paused')).toBe(true);
});

test('skips with prev/next', async ({ page }) => {
  await page.locator('.song').first().click();
  await expect(page.locator('#a_prev')).toBeDisabled();
  await expect(page.locator('#a_next')).toBeEnabled();
  await expect(page.locator('#a_next')).toHaveAttribute('data-tip', 'Next: 02 - Waltz Op. 34 No. 3');

  await page.locator('#a_next').click();
  await expect(page.locator('#now-playing')).toHaveText('Chopin Waltzes — 02 - Waltz Op. 34 No. 3');
  await expect(page.locator('#a_prev')).toBeEnabled();
  await expect(page.locator('#a_next')).toBeDisabled();
});

test('browsing another album keeps the queue', async ({ page }) => {
  await page.locator('.song').first().click();
  await page.locator('.album', { hasText: 'Goldberg Variations' }).click();
  await expect(page.locator('.song').first()).toHaveText('01 - Variation 4');
  await expect(page.locator('#now-playing')).toHaveText('Chopin Waltzes — 01 - Waltz in A minor, B 150');

  await page.locator('#a_next').click();
  await expect(page.locator('#now-playing')).toHaveText('Chopin Waltzes — 02 - Waltz Op. 34 No. 3');
});

test('seeks by clicking the progress bar', async ({ page }) => {
  await page.locator('.song').first().click();
  await page.waitForFunction(() => Number.isFinite(document.querySelector('#audio').duration));
  const bar = page.locator('#playtime_bg');
  const box = await bar.boundingBox();
  await bar.click({ position: { x: box.width / 2, y: box.height / 2 } });

  const duration = await audio(page, 'duration');
  await expect.poll(() => audio(page, 'currentTime')).toBeGreaterThan(duration * 0.45);
  expect(await audio(page, 'currentTime')).toBeLessThan(duration * 0.6);
});

test('loads without console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  page.on('pageerror', (err) => errors.push(err.message));
  await page.reload();
  await expect(page.locator('.album')).toHaveCount(3);
  expect(errors).toEqual([]);
});
