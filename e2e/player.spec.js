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

const ready = (page) => page.waitForFunction(() => Number.isFinite(document.querySelector('#audio').duration));
const nearEnd = (page) => page.evaluate(() => {
  const a = document.querySelector('#audio');
  a.currentTime = a.duration - 0.3;
});
const song = (page, name) => page.locator('.song', { hasText: name });
const album = (page, name) => page.locator('.album', { hasText: name });

test('highlights the open album and the playing song', async ({ page }) => {
  await expect(album(page, 'Chopin Waltzes')).toHaveClass(/active/);
  await expect(page.locator('.song.playing')).toHaveCount(0);

  await song(page, '01 - Waltz').click();
  await expect(song(page, '01 - Waltz')).toHaveClass(/playing/);
  await expect(song(page, '01 - Waltz')).toHaveAttribute('aria-current', '');
  await expect(page.locator('.song.playing')).toHaveCount(1);

  await page.locator('#a_next').click();
  await expect(song(page, '02 - Waltz')).toHaveClass(/playing/);
  await expect(song(page, '01 - Waltz')).not.toHaveClass(/playing/);

  await album(page, 'Goldberg Variations').click();
  await expect(album(page, 'Goldberg Variations')).toHaveClass(/active/);
  await expect(album(page, 'Chopin Waltzes')).not.toHaveClass(/active/);
  await expect(page.locator('.song.playing')).toHaveCount(0);

  await album(page, 'Chopin Waltzes').click();
  await expect(song(page, '02 - Waltz')).toHaveClass(/playing/);
});

test('shows elapsed and total time', async ({ page }) => {
  await expect(page.locator('#time')).toHaveText('00:00 / 00:00');
  await song(page, '01 - Waltz').click();
  await expect(page.locator('#time')).toHaveText(/^00:0\d \/ 02:10$/);
  await ready(page);
  await page.evaluate(() => { document.querySelector('#audio').currentTime = 65; });
  await expect(page.locator('#time')).toHaveText(/^01:0[5-9] \/ 02:10$/);
});

test('advances to the next track when one ends', async ({ page }) => {
  await song(page, '01 - Waltz').click();
  await ready(page);
  await nearEnd(page);
  await expect(page.locator('#now-playing')).toHaveText('Chopin Waltzes — 02 - Waltz Op. 34 No. 3');
  await expect.poll(() => audio(page, 'paused')).toBe(false);
});

test('stops after the last track ends', async ({ page }) => {
  await song(page, '02 - Waltz').click();
  await ready(page);
  await nearEnd(page);
  await expect.poll(() => audio(page, 'ended')).toBe(true);
  await expect(page.locator('#now-playing')).toHaveText('Chopin Waltzes — 02 - Waltz Op. 34 No. 3');
  await expect(page.locator('#a_play')).toBeVisible();
});

test('keyboard: space toggles, arrows seek, shift+arrows skip', async ({ page }) => {
  await page.keyboard.press('Space');
  await expect(page.locator('#now-playing')).toHaveText('Chopin Waltzes — 01 - Waltz in A minor, B 150');
  await expect.poll(() => audio(page, 'paused')).toBe(false);
  await ready(page);

  await page.keyboard.press('Space');
  await expect.poll(() => audio(page, 'paused')).toBe(true);

  const t = await audio(page, 'currentTime');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => audio(page, 'currentTime')).toBeGreaterThanOrEqual(t + 4.9);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => audio(page, 'currentTime')).toBeLessThan(t + 1);

  await page.keyboard.press('Shift+ArrowRight');
  await expect(page.locator('#now-playing')).toHaveText('Chopin Waltzes — 02 - Waltz Op. 34 No. 3');
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(page.locator('#now-playing')).toHaveText('Chopin Waltzes — 01 - Waltz in A minor, B 150');
});

test('space on a focused button toggles only once', async ({ page }) => {
  await song(page, '01 - Waltz').click();
  await expect.poll(() => audio(page, 'paused')).toBe(false);
  await page.locator('#a_pause').focus();
  await page.keyboard.press('Space');
  await expect.poll(() => audio(page, 'paused')).toBe(true);
  await expect(page.locator('#a_play')).toBeVisible();
});

test('media session: metadata and action handlers', async ({ page }) => {
  await page.addInitScript(() => {
    window.__handlers = {};
    const orig = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = (action, fn) => {
      window.__handlers[action] = fn;
      orig(action, fn);
    };
  });
  await page.reload();
  await expect(page.locator('.album')).toHaveCount(3);
  const act = (action, details = {}) => page.evaluate(([a, d]) => window.__handlers[a]({ action: a, ...d }), [action, details]);
  const meta = () => page.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    return m && { title: m.title, album: m.album };
  });

  await act('play');
  await expect.poll(meta).toEqual({ title: '01 - Waltz in A minor, B 150', album: 'Chopin Waltzes' });
  await ready(page);

  await act('pause');
  await expect.poll(() => audio(page, 'paused')).toBe(true);
  await act('seekto', { seekTime: 30 });
  await expect.poll(() => audio(page, 'currentTime')).toBeCloseTo(30, 0);

  await act('nexttrack');
  await expect.poll(meta).toEqual({ title: '02 - Waltz Op. 34 No. 3', album: 'Chopin Waltzes' });
  await act('previoustrack');
  await expect(page.locator('#now-playing')).toHaveText('Chopin Waltzes — 01 - Waltz in A minor, B 150');
});

test('header shows app title as M3 small top app bar', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PlayerJS');
  expect((await page.locator('#header').boundingBox()).height).toBe(64);
});

test('visualiser draws while playing and clears on pause', async ({ page }) => {
  const painted = () => page.evaluate(() => {
    const c = document.querySelector('#visualiser');
    if (!c.width || !c.height) return false;
    return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v);
  });
  await page.locator('.song').first().click();
  await expect.poll(painted).toBe(true);
  await page.locator('#a_pause').click();
  await expect.poll(painted).toBe(false);
});
