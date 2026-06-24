import { expect, test } from '@playwright/test';

// List of main frontend routes to test
const routes = [
  '/',
  '/login',
  '/customers',
  '/customers/fraud-detection',
  // '/customers/fraud-detection/1',
  '/rewards/transfer',
  '/settings/brands',
  '/settings/pointshop',
  '/settings/rewards',
  '/settings/code/generator',
  '/retailer',
  '/retailer/add',
  '/retailer/edit',
  '/pointshop/add',
  '/pointshop/edit',
  '/reward/instance.add',
  '/reward/edit',
  '/reward/add',
  '/item.delivery/management',
  '/item.delivery/manual',
  '/brands/addbrand',
  '/brands/format.add',
  '/token.management',
  '/403',
];

test.describe('Frontend Pages', () => {
  for (const route of routes) {
    test(`Page loads: ${route}`, async ({ page }) => {
      await page.goto(`http://localhost:3002${route}`);
      // Check for a main heading, table, or form as a basic smoke test
      const hasHeading = await page.locator('h1, h2').count();
      const hasTable = await page.locator('table').count();
      const hasForm = await page.locator('form').count();
      expect(hasHeading + hasTable + hasForm).toBeGreaterThan(0);
    });
  }
});
