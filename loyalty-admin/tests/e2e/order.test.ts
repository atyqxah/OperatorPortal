import { expect, test } from '@playwright/test';

import { DataTablePage, ModalPage } from '../utils/page-objects';
import { testDb } from '../utils/test-database';
import { TestUtils } from '../utils/test-utils';

test.describe('Order Management', () => {
  let dataTablePage: DataTablePage;
  let modalPage: ModalPage;
  const companyId = testDb.getTestCompanyId();

  test.beforeEach(async ({ page }) => {
    dataTablePage = new DataTablePage(page);
    modalPage = new ModalPage(page);

    // Login before each test
    await TestUtils.login(page);
    await page.getByText('Manual Delivery').click();
    await TestUtils.waitForTableLoad(page);
  });

  test.describe('Order List View', () => {
    // test('should display orders list correctly', async ({ page }) => {
    //   // Verify page title/heading
    //   await expect(
    //     page.locator('h4', { hasText: /Item Delivery Management/i })
    //   ).toBeVisible();

    //   // Verify common table headers
    //   const expectedHeaders = [
    //     'User Name',
    //     'Phone Number',
    //     'Shipping Phone Number',
    //     'Email',
    //     'Status',
    //     'Items',
    //     'Total',
    //     'Action',
    //     'Order Date',
    //     'Shipped',
    //     'Tracking Code',
    //     'Approved Date',
    //     'Address',
    //   ];

    //   await page.waitForSelector('table thead, .ant-table-thead');
    //   const headerTexts = (
    //     await page
    //       .locator('table thead th, .ant-table-thead th, th .ant-table-column-title')
    //       .allTextContents()
    //   ).map(t => t.replace(/\s+/g, ' ').trim().toLowerCase());

    //   for (const header of expectedHeaders) {
    //     const found = headerTexts.some(h =>
    //       h.includes(header.replace(/\s+/g, ' ').trim().toLowerCase())
    //     );
    //     expect(found).toBeTruthy();
    //   }

    //   // Take screenshot for verification
    //   await TestUtils.takeScreenshot(page, 'orders-list-view');
    // });

    test('should filter orders by status', async ({ page }) => {
      // Test filtering to PENDING status
      const statusSelect = page.locator('.ant-select.me-2.width-200');
      await statusSelect.click();

      await page.waitForSelector('.ant-select-item');
      await page.locator('.ant-select-item').filter({ hasText: 'PENDING' }).click();

      const responsePromise1 = page.waitForResponse(
        resp =>
          resp.url().includes('/item/delivery/manual.data') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Filter' }).click();
      await responsePromise1;
      await page.waitForTimeout(3000);

      // Test filtering to PROCESSING status
      await statusSelect.click();

      await page.waitForSelector('.ant-select-item');
      await page.locator('.ant-select-item').filter({ hasText: 'PROCESSING' }).click();

      const responsePromise2 = page.waitForResponse(
        resp =>
          resp.url().includes('/item/delivery/manual.data') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Filter' }).click();
      await responsePromise2;
      await page.waitForTimeout(3000);

      // Test filtering to COMPLETED/Delivered status
      await statusSelect.click();

      await page.waitForSelector('.ant-select-item');
      await page
        .locator('.ant-select-item')
        .filter({ hasText: /COMPLETED|Delivered/i })
        .click();

      const responsePromise3 = page.waitForResponse(
        resp =>
          resp.url().includes('/item/delivery/manual.data') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Filter' }).click();
      await responsePromise3;
      await page.waitForTimeout(3000);

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'orders-status-filter');
    });

    test('should search orders by customer or order ID', async ({ page }) => {
      // Search by customer name
      const testCustomer = testDb.getTestCustomerUser();
      await TestUtils.searchTable(page, testCustomer.name, 0);

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'orders-search');
    });

    test('should filter orders by date range', async ({ page }) => {
      const today = new Date();
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const datePicker = page.locator('.ant-picker-range.me-2');

      // Test Date filter
      if (await datePicker.isVisible()) {
        console.log('Setting date range...');
        await datePicker.click();

        // Wait for the date picker panel to open
        await page.waitForSelector('.ant-picker-panels', { timeout: 5000 });

        try {
          await TestUtils.selectDateRange(page, sevenDaysAgo, today);
          await page.waitForTimeout(1000); // Give time for date picker to close
        } catch (error) {
          console.log('Could not select date range, continuing with test...');
          // Click elsewhere to close the date picker
          await page.click('body');
        }
      }

      // Click Filter button to apply the date filters
      const filterButton = page.locator('button', { hasText: 'Filter' });
      if (await filterButton.isVisible()) {
        const responsePromise4 = page.waitForResponse(
          resp =>
            resp.url().includes('/item/delivery/manual.data') && resp.status() === 200,
          { timeout: 15000 }
        );
        await filterButton.click();

        // Wait for API response after clicking Filter button
        await responsePromise4;
        await TestUtils.waitForTableLoad(page);
        await page.waitForTimeout(1000);
      }

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'orders-date-filter');
    });

    test('should export item delivery data', async ({ page }) => {
      const statusSelect = page.locator('.ant-select.me-2.width-200');
      await statusSelect.click();

      await page.waitForSelector('.ant-select-item');
      await page.locator('.ant-select-item').filter({ hasText: 'PENDING' }).click();

      const responsePromise5 = page.waitForResponse(
        resp =>
          resp.url().includes('/item/delivery/manual.data') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Filter' }).click();
      await responsePromise5;

      const downloadPromise1 = page.waitForEvent('download');
      await page.getByRole('button', { name: /Download (Excel|CSV)/ }).click();
      expect((await downloadPromise1).suggestedFilename()).toContain('PENDING');
      await page.waitForTimeout(2000);

      // Second export - PROCESSING status
      // Open the status select dropdown again
      await statusSelect.click();

      // Wait for dropdown and click PROCESSING
      await page.waitForSelector('.ant-select-item');
      await page.locator('.ant-select-item').filter({ hasText: 'PROCESSING' }).click();

      const responsePromise6 = page.waitForResponse(
        resp =>
          resp.url().includes('/item/delivery/manual.data') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Filter' }).click();
      await responsePromise6;

      const downloadPromise2 = page.waitForEvent('download');
      await page.getByRole('button', { name: /Download (Excel|CSV)/ }).click();
      expect((await downloadPromise2).suggestedFilename()).toContain('PROCESSING');
      await page.waitForTimeout(2000);

      // Third export - COMPLETED status
      // Open the status select dropdown again
      await statusSelect.click();

      // Wait for dropdown and click COMPLETED (or whatever text is used for delivered)
      await page.waitForSelector('.ant-select-item');
      await page
        .locator('.ant-select-item')
        .filter({ hasText: /COMPLETED|Delivered/i })
        .click();

      const responsePromise7 = page.waitForResponse(
        resp =>
          resp.url().includes('/item/delivery/manual.data') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Filter' }).click();
      await responsePromise7;

      const downloadPromise3 = page.waitForEvent('download');
      await page.getByRole('button', { name: /Download (Excel|CSV)/ }).click();
      expect((await downloadPromise3).suggestedFilename()).toContain('COMPLETED');
      await page.waitForTimeout(1000);

      await TestUtils.takeScreenshot(page, 'item-delivery-export');
    });
  });

  test.describe('Order Status Management', () => {
    test('should update order status to PROCESSING with tracking URL', async ({
      page,
    }) => {
      // First filter to get orders with status that can be processed
      const statusSelect = page.locator('.ant-select.me-2.width-200');
      await statusSelect.click();

      await page.waitForSelector('.ant-select-item');
      await page.locator('.ant-select-item').filter({ hasText: 'PENDING' }).click();

      const responsePromise8 = page.waitForResponse(
        resp =>
          resp.url().includes('/item/delivery/manual.data') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Filter' }).click();
      await responsePromise8;
      await page.waitForTimeout(1000);

      // Click on the edit icon (cursor-pointer) to open the ItemDeliveryActionModal
      const editButton = page.locator('.cursor-pointer').first();
      if (await editButton.isVisible()) {
        await editButton.click();

        // Wait for the modal to appear - it's not a standard antd modal but a custom component
        await page.waitForSelector('.position-relative', { timeout: 5000 });

        // Update "Is Shipped" field from "No" to "Yes"
        const isShippedSelect = page
          .locator('div[class*="right-input-container"] .ant-select')
          .first();
        await isShippedSelect.click();
        await page.locator('.ant-select-item').filter({ hasText: 'Yes' }).click();

        await page.getByRole('textbox', { name: 'Tracking Code' }).click();
        await page.getByRole('textbox', { name: 'Tracking Code' }).fill('ABCD1234');

        // Update status from current status to "PROCESSING"
        const statusSelect = page
          .locator('div[class*="right-input-container"] .ant-select')
          .last();
        await statusSelect.click();
        await page.locator('.ant-select-item').filter({ hasText: 'PROCESSING' }).click();

        // Click Save button (it has a Popconfirm)
        const saveButton = page.locator('button', { hasText: 'Save' });

        const responsePromise9 = page.waitForResponse(
          resp =>
            resp.url().includes('/item/delivery/manual.data') && resp.status() === 200,
          { timeout: 15000 }
        );
        await saveButton.click();

        // Confirm the action in the popconfirm
        await page.locator('button', { hasText: 'Yes' }).click();

        // Wait for the API request to complete
        await responsePromise9;

        // Verify success message
        await TestUtils.verifySuccessMessage(page, 'Successfully updated.');
      }

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'order-processed-with-tracking');
    });

    test('should update order status to COMPLETED', async ({ page }) => {
      // Click on the edit icon (cursor-pointer) to open the ItemDeliveryActionModal
      const editButton = page.locator('.cursor-pointer').first();
      if (await editButton.isVisible()) {
        await editButton.click();

        // Wait for the modal to appear - it's not a standard antd modal but a custom component
        await page.waitForSelector('.position-relative', { timeout: 5000 });

        // Update "Is Shipped" field from "No" to "Yes"
        const isShippedSelect = page
          .locator('div[class*="right-input-container"] .ant-select')
          .first();
        await isShippedSelect.click();
        await page.locator('.ant-select-item').filter({ hasText: 'Yes' }).click();

        await page.getByRole('textbox', { name: 'Tracking Code' }).click();
        await page.getByRole('textbox', { name: 'Tracking Code' }).fill('ABCD1234');

        // Update status from current status to "PROCESSING"
        const statusSelect = page
          .locator('div[class*="right-input-container"] .ant-select')
          .last();
        await statusSelect.click();
        await page.locator('.ant-select-item').filter({ hasText: 'COMPLETED' }).click();

        // Click Save button (it has a Popconfirm)
        const saveButton = page.locator('button', { hasText: 'Save' });

        const responsePromise10 = page.waitForResponse(
          resp =>
            resp.url().includes('/item/delivery/manual.data') && resp.status() === 200,
          { timeout: 15000 }
        );
        await saveButton.click();

        // Confirm the action in the popconfirm
        await page.locator('button', { hasText: 'Yes' }).click();

        // Wait for the API request to complete
        await responsePromise10;

        // Verify success message
        await TestUtils.verifySuccessMessage(page, 'Successfully updated.');
      }

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'order-processed-with-tracking');
    });
  });

  test.describe('Order Validation and Error Handling', () => {
    test('should handle order update failures gracefully', async ({ page }) => {
      // Simulate API error
      await page.route('**/item/delivery/manual.data', route => {
        route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            message: 'Server error while updating order',
          }),
        });
      });

      // Click on the edit icon (cursor-pointer) to open the ItemDeliveryActionModal
      const editButton = page.locator('.cursor-pointer').first();
      if (await editButton.isVisible()) {
        await editButton.click();

        // Wait for the modal to appear - it's not a standard antd modal but a custom component
        await page.waitForSelector('.position-relative', { timeout: 5000 });

        // Update "Is Shipped" field from "No" to "Yes"
        const isShippedSelect = page
          .locator('div[class*="right-input-container"] .ant-select')
          .first();
        await isShippedSelect.click();
        await page.locator('.ant-select-item').filter({ hasText: 'Yes' }).click();

        await page.getByRole('textbox', { name: 'Tracking Code' }).click();
        await page.getByRole('textbox', { name: 'Tracking Code' }).fill('ABCD1234');

        // Update status from current status to "PROCESSING"
        const statusSelect = page
          .locator('div[class*="right-input-container"] .ant-select')
          .last();
        await statusSelect.click();
        await page.locator('.ant-select-item').filter({ hasText: 'PROCESSING' }).click();

        // Click Save button (it has a Popconfirm)
        const saveButton = page.locator('button', { hasText: 'Save' });
        await saveButton.click();

        // Confirm the action in the popconfirm
        await page.locator('button', { hasText: 'Yes' }).click();
        // Should show error message
        await TestUtils.verifyErrorMessage(
          page,
          'API error: 500 - Server error while updating order'
        );

        // Take screenshot for verification
        await TestUtils.takeScreenshot(page, 'order-update-error');
      }
    });
  });

  test.describe('Order Permissions', () => {
    test('should enforce order management permissions', async ({ page }) => {
      // Verify user can access order management
      await expect(page.locator('body')).not.toContainText('403');
      await expect(page.locator('body')).not.toContainText('Unauthorized');

      // Check available actions based on permissions
      const statusButtons = page.locator('button', { hasText: /Status|Update/i });
      const viewButtons = page.locator('a', { hasText: /View|Details/i });

      const statusCount = await statusButtons.count();
      const viewCount = await viewButtons.count();

      console.log(
        `Status update permissions: ${statusCount > 0}, View permissions: ${viewCount > 0}`
      );

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'order-permissions-check');
    });
  });
});
