import { Page, expect } from '@playwright/test';

import { testDb } from './test-database';

/**
 * Test utilities for common test operations
 */
export class TestUtils {
  /**
   * Login helper that handles the full login flow
   */
  static async login(page: Page, email?: string, password?: string): Promise<void> {
    const credentials = testDb.getTestAdminUser();
    const loginEmail = email || credentials.email;
    const loginPassword = password || credentials.password;
    const companyId = testDb.getTestCompanyId();

    console.log(
      `Logging in with email: ${loginEmail}, companyId: ${companyId}, password: ${loginPassword}`
    );

    // Navigate to login page and wait for network to be idle
    await page.goto(`/?companyId=${companyId}`, { waitUntil: 'networkidle' });

    // Wait for the login form to be present
    await page.waitForSelector('input[name="email"]', { timeout: 30000 });

    try {
      // Fill login form
      await page.locator('input[name="email"]').fill(loginEmail);
      await page.locator('input[name="password"]').fill(loginPassword);

      // Submit login
      await page.locator('button[type="submit"]', { hasText: 'Login' }).click();

      // Wait for login to complete
      await page.waitForURL(/.*login=true.*/, { timeout: 30000 });
    } catch (err) {
      // capture diagnostics to help debug why the locator failed
      await page
        .screenshot({
          path: `test-results/screenshots/login-failure-${Date.now()}.png`,
          fullPage: true,
        })
        .catch(() => {});
      const html = await page.content().catch(() => '<could not get content>');
      console.error('Login helper failed. Page HTML snapshot:\n', html);
      throw err;
    }
  }

  /**
   * Logout helper
   */
  static async logout(page: Page): Promise<void> {
    // Look for logout button or menu
    await page.getByRole('button', { name: 'Logout' }).click();

    await page.waitForResponse(
      resp => resp.url().includes('/api/operator/auth') && resp.status() === 200
    );

    // Wait for redirect to login page
    await page.waitForURL(/.*(?<!logout=true).*/, { timeout: 30000 });
  }

  /**
   * Navigate to a specific route after ensuring user is logged in
   */
  static async navigateToRoute(page: Page, route: string): Promise<void> {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
  }

  /**
   * Wait for API response with specific pattern
   */
  static async waitForAPIResponse(
    page: Page,
    urlPattern: string | RegExp
  ): Promise<void> {
    await page.waitForResponse(response => {
      const url = response.url();
      if (typeof urlPattern === 'string') {
        return url.includes(urlPattern);
      }
      return urlPattern.test(url);
    });
  }

  /**
   * Take screenshot with timestamp
   */
  static async takeScreenshot(page: Page, name: string): Promise<void> {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = `test-results/screenshots/${name}-${timestamp}.png`;

      // Ensure directory exists
      const fs = require('fs');
      const path = require('path');
      const dir = path.dirname(screenshotPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      await page.screenshot({
        path: screenshotPath,
        fullPage: true,
      });
    } catch (error) {
      console.warn(
        `Failed to take screenshot: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Fill form and wait for network to be idle
   */
  static async fillFormAndSubmit(
    page: Page,
    formData: Record<string, string>,
    submitButtonSelector?: string
  ): Promise<void> {
    // Fill all form fields
    for (const [fieldName, value] of Object.entries(formData)) {
      const field = page.locator(
        `input[name="${fieldName}"], textarea[name="${fieldName}"], select[name="${fieldName}"]`
      );
      await field.fill(value);
    }

    // Submit form
    const submitButton = submitButtonSelector
      ? page.locator(submitButtonSelector)
      : page.locator('button[type="submit"]');

    await submitButton.click();
    await page.waitForLoadState('networkidle');
  }

  /**
   * Wait for table to load and return row count
   */
  static async waitForTableLoad(
    page: Page,
    tableSelector = '.ant-table-tbody'
  ): Promise<number> {
    await page.waitForSelector(tableSelector);
    await page.waitForLoadState('networkidle');
    return await page.locator(`${tableSelector} tr`).count();
  }

  /**
   * Search in table and verify results
   */
  static async searchTable(
    page: Page,
    searchTerm: string,
    expectedMinResults = 0,
    inputSelector?: string
  ): Promise<void> {
    const selector =
      inputSelector ?? 'input[placeholder*="search"], input[placeholder*="Search"]';
    const inputs = page.locator(selector);

    // Wait for at least one matching input to appear
    await inputs.first().waitFor({ timeout: 10000 });

    // Choose the best candidate: first visible & enabled input
    const count = await inputs.count();
    let field = inputs.first();
    if (count > 1) {
      for (let i = 0; i < count; i++) {
        const candidate = inputs.nth(i);
        if ((await candidate.isVisible()) && (await candidate.isEnabled())) {
          field = candidate;
          break;
        }
      }
    }

    // Ensure interactable, then fill and submit using the specific element
    await expect(field).toBeVisible({ timeout: 5000 });
    await expect(field).toBeEnabled({ timeout: 5000 });

    await field.fill(searchTerm);
    await field.press('Enter');

    await page.waitForLoadState('networkidle');

    const rowCount = await this.waitForTableLoad(page);
    expect(rowCount).toBeGreaterThanOrEqual(expectedMinResults);
  }

  /**
   * Handle modal operations
   */
  static async handleModal(
    page: Page,
    operation: 'save' | 'cancel' | 'close'
  ): Promise<void> {
    const modal = page.locator('.ant-modal');
    await expect(modal).toBeVisible();

    switch (operation) {
      case 'save':
        await modal.locator('button', { hasText: /Save|Submit|OK/ }).click();
        break;
      case 'cancel':
        await modal.locator('button', { hasText: /Cancel/ }).click();
        break;
      case 'close':
        await modal.locator('.ant-modal-close').click();
        break;
    }

    await expect(modal).not.toBeVisible();
  }

  /**
   * Verify success message appears
   */
  static async verifySuccessMessage(page: Page, expectedMessage?: string): Promise<void> {
    const sel =
      '.ant-message-notice, .ant-message-success, .ant-message .ant-message-notice, .ant-notification-notice, .ant-notification-notice-success';
    await page.waitForSelector(sel, { timeout: 5000 });

    const messages = page.locator(sel);
    await expect(messages.first()).toBeVisible({ timeout: 5000 });

    // collect all message texts for robust matching
    const allTexts = await messages.allTextContents().catch(() => []);
    console.log('AntD messages found:', allTexts);

    if (expectedMessage) {
      // string: check if any message starts with the expected string (trimmed, case-insensitive)
      const expectedTrim = expectedMessage.trim().toLowerCase();
      const anyStarts = allTexts.some(t =>
        t.trim().toLowerCase().startsWith(expectedTrim)
      );

      console.log(
        `Looking for message starting with "${expectedTrim}", found:`,
        anyStarts
      );
      expect(anyStarts).toBeTruthy();
    }
  }

  /**
   * Verify error message appears
   */
  static async verifyErrorMessage(page: Page, expectedMessage?: string): Promise<void> {
    const errorMessage = page.locator(
      '.ant-message-error, .ant-notification-notice-error'
    );
    await expect(errorMessage).toBeVisible();

    if (expectedMessage) {
      await expect(errorMessage).toContainText(expectedMessage);
    }
  }

  /**
   * Generate random test data
   */
  static generateTestData(): {
    email: string;
    phone: string;
    name: string;
    storeCode: string;
    description: string;
  } {
    const timestamp = Date.now();
    return {
      email: `test.user.${timestamp}@test.com`,
      phone: `+601234${timestamp.toString().slice(-5)}`,
      name: `Test User ${timestamp}`,
      storeCode: `TEST${timestamp.toString().slice(-6)}`,
      description: `Test description created at ${new Date().toISOString()}`,
    };
  }

  /**
   * Wait for specific text to appear on page
   */
  static async waitForText(page: Page, text: string, timeout = 10000): Promise<void> {
    await expect(page.locator(`text=${text}`)).toBeVisible({ timeout });
  }

  /**
   * Verify page title and URL
   */
  static async verifyPageNavigation(
    page: Page,
    expectedUrl: string | RegExp,
    expectedTitle?: string
  ): Promise<void> {
    if (typeof expectedUrl === 'string') {
      await expect(page).toHaveURL(
        new RegExp(expectedUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      );
    } else {
      await expect(page).toHaveURL(expectedUrl);
    }

    if (expectedTitle) {
      await expect(page).toHaveTitle(new RegExp(expectedTitle));
    }
  }

  /**
   * Clean up test data for specific entity
   */
  static async cleanupTestEntity(entityType: string, identifier: string): Promise<void> {
    // This would be used to clean up specific test data
    // Implementation would depend on the specific entity type
    console.log(`Cleaning up ${entityType} with identifier: ${identifier}`);
  }

  /**
   * Select a date range in Ant Design RangePicker by clicking calendar cells.
   * More robust: tries to click day cells in left/right panels and navigates months if needed.
   */
  static async selectDateRange(page: Page, start: Date, end: Date): Promise<void> {
    const startDay = String(start.getDate());
    const endDay = String(end.getDate());

    try {
      // Open the range picker by clicking the input
      const pickerInput = page.locator('.ant-picker-range input').first();
      await pickerInput.waitFor({ state: 'visible', timeout: 5000 });
      await pickerInput.click();

      // helper: try to click a day in specified panel index (0 = left, 1 = right)
      const clickDayInPanel = async (panelIndex: number, day: string) => {
        const panel = page
          .locator('.ant-picker-panels .ant-picker-panel')
          .nth(panelIndex);
        // wait for panel to be visible
        await panel.waitFor({ state: 'visible', timeout: 3000 });
        const cell = panel
          .locator('.ant-picker-cell-inner', { hasText: day })
          .filter({
            hasNot: page.locator('.ant-picker-cell-disabled'),
          })
          .first();
        if ((await cell.count()) > 0) {
          await cell.click();
          return true;
        }
        return false;
      };

      // Try several attempts: panels may show months that require navigation
      let picked = false;
      for (let attempt = 0; attempt < 6 && !picked; attempt++) {
        // try find & click start in left panel and end in right panel
        const startClicked = await clickDayInPanel(0, startDay).catch(() => false);
        const endClicked = await clickDayInPanel(1, endDay).catch(() => false);

        if (startClicked && endClicked) {
          picked = true;
          break;
        }

        // If not found, try the other combination (maybe both days in same panel)
        if (!picked) {
          const altStart = await clickDayInPanel(0, startDay).catch(() => false);
          const altEnd = await clickDayInPanel(0, endDay).catch(() => false);
          if (altStart && altEnd) {
            picked = true;
            break;
          }
        }

        // navigate calendar one month back to look for earlier dates
        const prevBtn = page.locator('.ant-picker-header .ant-picker-prev-btn').first();
        if ((await prevBtn.count()) && (await prevBtn.isVisible())) {
          await prevBtn.click().catch(() => {});
        } else {
          // fallback: click super-prev if available
          const superPrev = page
            .locator('.ant-picker-header .ant-picker-super-prev-btn')
            .first();
          if ((await superPrev.count()) && (await superPrev.isVisible())) {
            await superPrev.click().catch(() => {});
          } else {
            // nothing to click: break early
            break;
          }
        }
        // small wait for UI to update
        await page.waitForTimeout(250);
      }

      if (!picked) {
        // if not picked yet, try clicking any matching cells anywhere
        const anyStart = page
          .locator('.ant-picker-cell-inner', { hasText: startDay })
          .filter({
            hasNot: page.locator('.ant-picker-cell-disabled'),
          })
          .first();
        const anyEnd = page
          .locator('.ant-picker-cell-inner', { hasText: endDay })
          .filter({
            hasNot: page.locator('.ant-picker-cell-disabled'),
          })
          .nth(1); // try to pick a second occurrence
        if ((await anyStart.count()) > 0) await anyStart.click().catch(() => {});
        if ((await anyEnd.count()) > 0) await anyEnd.click().catch(() => {});
      }
    } catch (err) {
      await page
        .screenshot({
          path: `test-results/screenshots/select-date-range-failure-${Date.now()}.png`,
          fullPage: true,
        })
        .catch(() => {});
      const html = await page.content().catch(() => '<could not get content>');
      console.error('selectDateRange failed. URL:', await page.url());
      console.error(html);
      throw new Error(`selectDateRange failed: ${(err as Error).message}`);
    }
  }

  static async selectFilterStatus(
    page: Page,
    status: string,
    api: string
  ): Promise<void> {
    // If there's a top-level Filter button/panel, open it first
    const filterToggle = page.locator('button', { hasText: /Filter|Filters/i }).first();
    if ((await filterToggle.count()) && (await filterToggle.isVisible())) {
      await filterToggle.click();
      await page.waitForLoadState('networkidle');
    }

    // Open status dropdown and select the option, waiting for the API call to complete
    const statusFilter = page.locator('select[name="status"], .ant-select').first();
    if (await statusFilter.isVisible()) {
      // trigger selection and wait for the response that refreshes the table
      const waitFor = page.waitForResponse(
        resp =>
          /\/api\/.*receipt|\/api\/receipts|\/api\/campaign/i.test(resp.url()) &&
          resp.status() < 400
      );
      await statusFilter.click();
      const statusOption = page.locator('.ant-select-item', { hasText: status });
      await statusOption.waitFor({ state: 'visible', timeout: 5000 });
      await statusOption.click();

      const filterButton = page.locator('button', { hasText: /Filter/i }).first();
      if (await filterButton.isVisible()) {
        await filterButton.click();
      }
      await waitFor; // wait for server response
      await page.waitForResponse(
        resp => resp.url().includes(api) && resp.status() === 200
      );
      await page.waitForLoadState('networkidle');
    }
  }
}

export const getTodayDate = () => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};
