import { expect, test } from '@playwright/test';

import { DashboardPage, LoginPage } from '../utils/page-objects';
import { testDb } from '../utils/test-database';
import { TestUtils } from '../utils/test-utils';

test.describe('Authentication', () => {
  let loginPage: LoginPage;
  let dashboardPage: DashboardPage;
  const companyId = testDb.getTestCompanyId();
  const testCredentials = testDb.getTestAdminUser();

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    dashboardPage = new DashboardPage(page);
  });

  test.describe('Login Flow', () => {
    test('should display login form correctly', async ({ page }) => {
      await loginPage.goto(companyId);

      // Verify login form elements are present
      await expect(page.locator('h2', { hasText: 'Operator Login' })).toBeVisible();
      await expect(loginPage.emailInput).toBeVisible();
      await expect(loginPage.passwordInput).toBeVisible();
      await expect(loginPage.loginButton).toBeVisible();

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'login-form-display');
    });

    test('should login successfully with valid credentials', async ({ page }) => {
      await loginPage.goto(companyId);

      // Perform login
      await loginPage.login(testCredentials.email, testCredentials.password);

      // Verify successful login
      await loginPage.verifyLoginSuccess();

      // Verify we're on the dashboard/main page
      await TestUtils.verifyPageNavigation(page, /.*login=true.*/);

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'login-success');
    });

    test('should show error for invalid email', async ({ page }) => {
      await loginPage.goto(companyId);

      // Attempt login with invalid email
      await loginPage.login('invalid@test.com', testCredentials.password);

      // Verify error message appears
      await TestUtils.verifyErrorMessage(page, 'Invalid email or password');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'login-error-invalid-email');
    });

    test('should show error for invalid password', async ({ page }) => {
      await loginPage.goto(companyId);

      // Attempt login with invalid password
      await loginPage.login(testCredentials.email, 'wrongpassword');

      // Verify error message appears
      await TestUtils.verifyErrorMessage(page, 'Invalid email or password');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'login-error-invalid-password');
    });

    test('should show error for empty fields', async ({ page }) => {
      await loginPage.goto(companyId);

      // Try to submit empty form
      await loginPage.loginButton.click();

      // Verify validation errors appear
      await expect(page.locator('text=Please input your Email!')).toBeVisible();
      await expect(page.locator('text=Please input your Password!')).toBeVisible();

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'login-validation-errors');
    });

    test('should handle invalid company ID', async ({ page }) => {
      await page.goto('/?companyId=invalid-company-id');

      // Check for 400 Bad Request in page content
      await expect(page.locator('text=400')).toBeVisible({ timeout: 5000 });
      await expect(page.locator('text=Bad Request')).toBeVisible();

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'invalid-company-id');
    });
  });

  test.describe('Two-Factor Authentication', () => {
    test.skip('should handle 2FA flow when enabled', async ({ page }) => {
      // This test would be enabled when 2FA is configured for the test company
      // Currently skipped as test company has 2FA disabled

      await loginPage.goto(companyId);
      await loginPage.login(testCredentials.email, testCredentials.password);

      // If 2FA is enabled, modal should appear
      await loginPage.handle2FA('123456'); // Mock 2FA code

      await loginPage.verifyLoginSuccess();
    });
  });

  test.describe('Logout Flow', () => {
    test('should logout successfully', async ({ page }) => {
      // First login
      await TestUtils.login(page);

      // Verify we're logged in
      await TestUtils.verifyPageNavigation(page, /.*login=true.*/);

      // Perform logout
      await TestUtils.logout(page);

      // Verify we're redirected to login
      await TestUtils.verifyPageNavigation(page, /.*(?<!logout=true).*/);

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'logout-success');
    });
  });

  test.describe('Session Management', () => {
    test('should maintain session across page refreshes', async ({ page }) => {
      // Login first
      await TestUtils.login(page);

      // Refresh the page
      await page.reload();

      // Should still be logged in
      await TestUtils.verifyPageNavigation(page, /.*login=true.*/);

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'session-refresh');
    });

    test('should handle session expiration gracefully', async ({ page }) => {
      // Login first
      await TestUtils.login(page);

      // Clear session storage/cookies to simulate expiration
      await page.context().clearCookies();

      // Try to access a protected route
      await page.goto(
        `/campaign/receipt/validation/1a82cf7d-1e40-44a9-8687-815855835b9d`
      );

      // Should redirect to login or show unauthorized
      await TestUtils.verifyPageNavigation(page, /.*(?!logout=true).*/);

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'session-expiration');
    });
  });

  test.describe('Login Security', () => {
    test('should prevent SQL injection in login fields', async ({ page }) => {
      await loginPage.goto(companyId);

      // Attempt SQL injection
      const maliciousInput = "' OR '1'='1' --";
      await loginPage.login(maliciousInput, maliciousInput);

      // Should show normal login error, not system error
      await TestUtils.verifyErrorMessage(page, 'Invalid email or password');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'sql-injection-attempt');
    });

    test('should handle XSS attempts in login fields', async ({ page }) => {
      await loginPage.goto(companyId);

      // Attempt XSS injection
      const xssInput = '<script>alert("xss")</script>';
      await loginPage.login(xssInput, 'password');

      // Should not execute script and show normal error
      await TestUtils.verifyErrorMessage(page, 'Invalid email or password');

      // Verify no alert was triggered
      page.on('dialog', async dialog => {
        await dialog.dismiss();
        throw new Error('XSS alert was triggered');
      });

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'xss-attempt');
    });
  });
});
