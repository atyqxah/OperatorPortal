import { defineConfig } from '@playwright/test';

/**
 * Configuration for local development testing
 * This overrides the main config for faster local development
 */
export default defineConfig({
  testDir: './tests/e2e',

  /* Run tests in files in parallel */
  fullyParallel: false,

  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: false,

  /* No retries for local development */
  retries: 0,

  /* Run tests sequentially for easier debugging */
  workers: 1,

  /* Reporter to use. */
  reporter: [['list'], ['html', { open: 'never' }]],

  /* Shared settings for all the projects below. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: 'http://localhost:3000',

    // /* Collect trace when retrying the failed test. */
    // trace: 'on-first-retry',

    // /* Take screenshot on failure */
    // screenshot: 'only-on-failure',

    // /* Record video on failure */
    // video: 'retain-on-failure',

    video: 'on', // record video for all tests (including passed)
    trace: 'on', // record trace for all tests (shows steps & network)
    screenshot: 'on', // capture screenshots for all tests

    /* Global timeout for each action */
    actionTimeout: 10000,

    /* Global timeout for navigation */
    navigationTimeout: 30000,

    /* Run tests in headed mode for debugging */
    headless: false,
  },

  /* Configure projects for major browsers - only Chromium for local dev */
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 1280, height: 720 },
      },
    },
  ],

  /* Run your local dev server before starting the tests */
  webServer: {
    command: 'yarn dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120 * 1000,
  },

  /* Test timeout - longer for local debugging */
  timeout: 120 * 1000,

  /* Expect timeout */
  expect: {
    timeout: 15 * 1000,
  },

  /* Output directory */
  outputDir: 'test-results/',
});
