const { defineConfig, devices } = require('@playwright/test');

const baseURL = 'http://127.0.0.1:3100';

module.exports = defineConfig({
  testDir: 'e2e',
  use: { baseURL },
  webServer: {
    command: 'node server.js',
    env: { PORT: '3100' },
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] },
      },
    },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        launchOptions: { firefoxUserPrefs: { 'media.autoplay.default': 0, 'media.volume_scale': '0.0' } },
      },
    },
  ],
});
