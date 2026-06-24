import { expect, test } from '@playwright/test';

import { DataTablePage, ModalPage } from '../utils/page-objects';
import { testDb } from '../utils/test-database';
import { TestUtils, getTodayDate } from '../utils/test-utils';

test.describe('Receipt Management', () => {
  let dataTablePage: DataTablePage;
  let modalPage: ModalPage;
  const companyId = testDb.getTestCompanyId();
  const campaignId = testDb.getTestCampaignId();
  const campaignName = testDb.getTestCampaignName();

  test.beforeEach(async ({ page }) => {
    dataTablePage = new DataTablePage(page);
    modalPage = new ModalPage(page);

    // Login before each test
    await TestUtils.login(page);
    await TestUtils.navigateToRoute(page, `/campaign/select?type=RECEIPT`);

    const responsePromise = page.waitForResponse(
      resp => resp.url().includes('/api/receipt') && resp.status() === 200,
      { timeout: 20000 }
    );

    const targetCard = page
      .locator('.campaign-card')
      .filter({ hasText: 'Haleon Rewards-MY Unlimited Receipt Uploads' });
    await targetCard.locator('.ant-btn').click();

    await responsePromise;
  });

  test.describe('Receipt List View', () => {
    test('should display receipts list correctly', async ({ page }) => {
      const responsePromise1 = page.waitForResponse(
        resp => resp.url().includes('/api/receipt') && resp.status() === 200,
        { timeout: 15000 }
      );
      await responsePromise1;

      await page.waitForLoadState('networkidle');

      // Verify page loaded
      await TestUtils.waitForTableLoad(page);

      // Verify page title/heading
      await expect(page.locator('h1, h2, h3', { hasText: campaignName })).toBeVisible();

      // Verify common table headers
      const expectedHeaders = [
        'Name',
        'Phone Number',
        'Store Channel',
        'Store Type',
        'Store Code',
        'Store Name',
        'State',
        'Status',
        'Action',
        'Receipt Date',
        'Upload Date',
        'Approved Date',
        'Receipt Number',
        'Total Purchase Amount (RM)',
        'Total Purchased Units',
        'Rejected reason',
        'Voucher Type',
        'Voucher Amount',
        'Voucher Code',
        'Open AI Remark',
      ];

      // Wait and collect header texts
      await page.waitForSelector('table thead, .ant-table-thead');
      const headerTexts = (
        await page
          .locator('table thead th, .ant-table-thead th, th .ant-table-column-title')
          .allTextContents()
      ).map(t => t.replace(/\s+/g, ' ').trim().toLowerCase());

      for (const header of expectedHeaders) {
        const found = headerTexts.some(h =>
          h.includes(header.replace(/\s+/g, ' ').trim().toLowerCase())
        );
        expect(found).toBeTruthy();
      }

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipts-list-view');
    });

    test('should filter receipts by status', async ({ page }) => {
      await TestUtils.selectFilterStatus(page, 'APPROVED', '/api/receipt');
      await TestUtils.takeScreenshot(page, 'receipts-status-approved');
      await TestUtils.selectFilterStatus(page, 'REJECTED', '/api/receipt');
      await TestUtils.takeScreenshot(page, 'receipts-status-rejected');
      await TestUtils.selectFilterStatus(page, 'ISSUE', '/api/receipt');
      await TestUtils.takeScreenshot(page, 'receipts-status-issue');
      await TestUtils.selectFilterStatus(page, 'PENDING', '/api/receipt');
      await TestUtils.takeScreenshot(page, 'receipts-status-pending');
    });

    test('should filter receipts by date range', async ({ page }) => {
      // Open filter panel if present
      const filterToggle = page.locator('button', { hasText: /Filter|Filters/i }).first();
      if ((await filterToggle.count()) && (await filterToggle.isVisible())) {
        await filterToggle.click();
        await page.waitForLoadState('networkidle');
      }

      // Interact with date range UI and wait for the API call that refreshes the table
      const dateFilter = page.locator('.ant-picker-range, input[type="date"]').first();
      if (await dateFilter.isVisible()) {
        await dateFilter.click();
        // Fallback: choose two dates then click Apply (if an Apply button exists)
        const today = new Date();
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

        // use TestUtils to select via calendar UI instead of filling readonly inputs
        await TestUtils.selectDateRange(page, sevenDaysAgo, today);

        const filterButton = page.locator('button', { hasText: 'Filter' });
        if (await filterButton.isVisible()) {
          const responsePromise2 = page.waitForResponse(
            resp => resp.url().includes('/api/receipt') && resp.status() === 200,
            { timeout: 15000 }
          );
          await filterButton.click();

          // Wait for API response after clicking Filter button
          await responsePromise2;
          await TestUtils.waitForTableLoad(page);
          await page.waitForTimeout(500);
        }
      }

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipts-date-filter');
    });

    test('should filter receipts by date range (APPROVED RECEIPT)', async ({ page }) => {
      await TestUtils.selectFilterStatus(page, 'APPROVED', '/api/receipt');

      // Open filter panel if present
      const filterToggle = page.locator('button', { hasText: /Filter|Filters/i }).first();
      if ((await filterToggle.count()) && (await filterToggle.isVisible())) {
        await filterToggle.click();
        await page.waitForLoadState('networkidle');
      }

      // Handle multiple date range filters (Upload Date and Approved Date)
      const today = new Date();
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      // Find Upload Date picker by looking for the container with "Upload Date" text
      const uploadDateContainer = page
        .locator('.date-filter-container')
        .filter({ hasText: 'Upload Date' });
      const uploadDatePicker = uploadDateContainer.locator('.ant-picker-range');

      // Find Approved Date picker by looking for the container with "Approved Date" text
      const approvedDateContainer = page
        .locator('.date-filter-container')
        .filter({ hasText: 'Approved Date' });
      const approvedDatePicker = approvedDateContainer.locator('.ant-picker-range');

      // Test Upload Date filter first (always visible)
      if (await uploadDatePicker.isVisible()) {
        console.log('Setting Upload Date range...');
        await uploadDatePicker.click();
        await TestUtils.selectDateRange(page, sevenDaysAgo, today);
        await page.waitForTimeout(1000); // Give time for date picker to close
      }

      // Test Approved Date filter (only visible when status is COMPLETED/APPROVED)
      if (await approvedDatePicker.isVisible()) {
        console.log('Setting Approved Date range...');
        await approvedDatePicker.click();
        await TestUtils.selectDateRange(page, sevenDaysAgo, today);
        await page.waitForTimeout(1000); // Give time for date picker to close
      }

      // Click Filter button to apply the date filters
      const filterButton = page.locator('button', { hasText: 'Filter' });
      if (await filterButton.isVisible()) {
        const responsePromise3 = page.waitForResponse(
          resp => resp.url().includes('/api/receipt') && resp.status() === 200,
          { timeout: 15000 }
        );
        await filterButton.click();

        // Wait for API response after clicking Filter button
        await responsePromise3;
        await TestUtils.waitForTableLoad(page);
        await page.waitForTimeout(500);
      }

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipts-date-filter-approved-with-dates');
    });

    test('should search receipts by receipt ID or customer', async ({ page }) => {
      // Search by customer name
      const testCustomer = testDb.getTestCustomerUser();
      await TestUtils.searchTable(page, testCustomer.name, 0);

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipts-search');
    });
  });

  test.describe('Receipt Validation', () => {
    test('should APPROVE receipt successfully', async ({ page }) => {
      const randomInvoice = `INV-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

      await page
        .locator('.ant-table-tbody tr')
        .filter({ hasText: 'PENDING' })
        .locator('.cursor-pointer')
        .first()
        .click();

      // Wait for modal to fully load
      await page.waitForSelector('.position-relative', { timeout: 10000 });

      await page.getByRole('combobox', { name: '* Retailer' }).click();
      await page.keyboard.press('ArrowDown'); // Navigate to first option
      await page.keyboard.press('Enter');
      await page.getByRole('textbox', { name: '* Invoice No' }).click();
      await page.getByRole('textbox', { name: '* Invoice No' }).fill(randomInvoice);
      await page.getByRole('textbox', { name: '* Receipt Date' }).fill(getTodayDate());

      // Clear any existing SKUs first (in case OpenAI auto-filled)
      const existingDeleteButtons = await page
        .getByRole('img', { name: 'minus-circle' })
        .locator('svg');
      const deleteCount = await existingDeleteButtons.count();

      if (deleteCount > 0) {
        console.log(`Found ${deleteCount} existing SKUs, clearing them...`);
        for (let i = deleteCount - 1; i >= 0; i--) {
          await existingDeleteButtons.nth(i).click();
          await page.waitForTimeout(500);
        }
      }

      // Now add a fresh SKU
      await page.getByRole('button', { name: 'plus Add SKU' }).click();
      await page.waitForTimeout(1000);

      // Find the last/newest Product combobox (should be empty)
      const productComboboxes = page.getByRole('combobox', { name: '* Product' });
      const productCount = await productComboboxes.count();
      const lastProductCombobox = productComboboxes.nth(productCount - 1);

      await lastProductCombobox.click();

      await page.keyboard.press('ArrowDown'); // Navigate to first option
      await page.keyboard.press('Enter');

      // Find the corresponding quantity and price fields for the last row
      const quantityInputs = page.getByRole('spinbutton', { name: '* Quantity' });
      const quantityCount = await quantityInputs.count();
      const lastQuantityInput = quantityInputs.nth(quantityCount - 1);

      const priceInputs = page.getByRole('textbox', { name: '* Price' });
      const priceCount = await priceInputs.count();
      const lastPriceInput = priceInputs.nth(priceCount - 1);

      await lastQuantityInput.click();
      await lastQuantityInput.fill('1');
      await lastPriceInput.click();
      await lastPriceInput.fill('50');

      const responsePromise4 = page.waitForResponse(
        resp => resp.url().includes('/api/receipt/validate') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'check-circle Approve' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();

      await responsePromise4;

      // Verify success message
      await TestUtils.verifySuccessMessage(page, 'REWARDED successfully');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-approval-success');
    });

    test('should REJECT receipt with reason', async ({ page }) => {
      await page
        .locator('.ant-table-tbody tr')
        .filter({ hasText: 'PENDING' })
        .locator('.cursor-pointer')
        .first()
        .click();
      await page.getByRole('combobox', { name: 'Reasons  question-circle' }).click();
      await page.keyboard.press('ArrowDown'); // Navigate to first option
      await page.keyboard.press('Enter');
      const responsePromise5 = page.waitForResponse(
        resp => resp.url().includes('/api/receipt/validate') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'stop Reject' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();

      await responsePromise5;

      // Verify success message
      await TestUtils.verifySuccessMessage(page, 'Successfully rejected entry');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-rejection-success');
    });

    //please run this 2 times so that there will be an existing invoice to test duplicate
    test('should BYPASS receipt validation successfully', async ({ page }) => {
      const existedInvoice = `ABCD1234`;

      await page
        .locator('.ant-table-tbody tr')
        .filter({ hasText: 'PENDING' })
        .locator('.cursor-pointer')
        .first()
        .click();
      await page.getByRole('combobox', { name: '* Retailer' }).click();
      await page.keyboard.press('ArrowDown'); // Navigate to first option
      await page.keyboard.press('Enter');
      await page.getByRole('textbox', { name: '* Invoice No' }).click();
      await page.getByRole('textbox', { name: '* Invoice No' }).fill(existedInvoice);
      await page.getByRole('textbox', { name: '* Receipt Date' }).fill(getTodayDate());

      // Clear any existing SKUs first (in case OpenAI auto-filled)
      const existingDeleteButtons = await page
        .getByRole('img', { name: 'minus-circle' })
        .locator('svg');
      const deleteCount = await existingDeleteButtons.count();

      if (deleteCount > 0) {
        console.log(`Found ${deleteCount} existing SKUs, clearing them...`);
        for (let i = deleteCount - 1; i >= 0; i--) {
          await existingDeleteButtons.nth(i).click();
          await page.waitForTimeout(500);
        }
      }

      // Now add a fresh SKU
      await page.getByRole('button', { name: 'plus Add SKU' }).click();
      await page.waitForTimeout(1000);

      // Find the last/newest Product combobox (should be empty)
      const productComboboxes = page.getByRole('combobox', { name: '* Product' });
      const productCount = await productComboboxes.count();
      const lastProductCombobox = productComboboxes.nth(productCount - 1);

      await lastProductCombobox.click();
      await page.keyboard.press('ArrowDown'); // Navigate to first option
      await page.keyboard.press('Enter');

      // Find the corresponding quantity and price fields for the last row
      const quantityInputs = page.getByRole('spinbutton', { name: '* Quantity' });
      const quantityCount = await quantityInputs.count();
      const lastQuantityInput = quantityInputs.nth(quantityCount - 1);

      const priceInputs = page.getByRole('textbox', { name: '* Price' });
      const priceCount = await priceInputs.count();
      const lastPriceInput = priceInputs.nth(priceCount - 1);

      await lastQuantityInput.click();
      await lastQuantityInput.fill('1');
      await lastPriceInput.click();
      await lastPriceInput.fill('50');
      await page.getByRole('button', { name: 'check-circle Approve' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();

      await TestUtils.verifySuccessMessage(page, 'Duplicate detected receipt');

      const responsePromise6 = page.waitForResponse(
        resp => resp.url().includes('/api/receipt/validate') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Bypass' }).click();
      await responsePromise6;
      await page.waitForTimeout(2000);

      await TestUtils.verifySuccessMessage(page, 'REWARDED successfully');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-bypass-success');
    });

    test('should ISSUE receipt validation successfully', async ({ page }) => {
      await page
        .locator('.ant-table-tbody tr')
        .filter({ hasText: 'PENDING' })
        .locator('.cursor-pointer')
        .first()
        .click();
      await page.getByRole('combobox', { name: 'Reasons  question-circle' }).click();
      await page.keyboard.press('ArrowDown'); // Navigate to first option
      await page.keyboard.press('Enter');
      const responsePromise7 = page.waitForResponse(
        resp => resp.url().includes('/api/receipt/validate') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'info-circle Issue' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();

      await responsePromise7;

      // Verify success message
      await TestUtils.verifySuccessMessage(page, 'Receipt was IN_REVIEW successfully');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-issue-success');
    });

    test('should redirect to EDIT CUSTOMER INFO', async ({ page }) => {
      await page
        .locator('.ant-table-tbody tr')
        .filter({ hasText: 'PENDING' })
        .locator('.cursor-pointer')
        .first()
        .click();
      await page.getByRole('button', { name: 'Edit' }).click();
      await page.waitForTimeout(3000);
      await page.locator('h1', { hasText: 'Customer' }).first().waitFor({ timeout: 10000 });

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-edit-customer');
    });

    test('should DEACTIVATE receipt successfully', async ({ page }) => {
      //Deactivate approved receipt
      await TestUtils.selectFilterStatus(page, 'APPROVED', '/api/receipt');
      await page
        .locator('.ant-table-tbody tr')
        .filter({ hasText: 'APPROVED' })
        .locator('.cursor-pointer')
        .first()
        .click();
      await page.getByRole('textbox', { name: 'Remarks  question-circle' }).click();
      await page
        .getByRole('textbox', { name: 'Remarks  question-circle' })
        .fill('Automated Testing');
      const responsePromise8 = page.waitForResponse(
        resp => resp.url().includes('/api/receipt/deactivate') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Deactivate' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();

      await responsePromise8;
      await TestUtils.verifySuccessMessage(page, 'Receipt deactivated successfully');

      //Deactivate rejected receipt
      await TestUtils.selectFilterStatus(page, 'REJECTED', '/api/receipt');
      await page.locator('.cursor-pointer').nth(0).click();
      await page.getByRole('textbox', { name: 'Remarks  question-circle' }).click();
      await page
        .getByRole('textbox', { name: 'Remarks  question-circle' })
        .fill('Automated Testing');
      const responsePromise9 = page.waitForResponse(
        resp => resp.url().includes('/api/receipt/deactivate') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Deactivate' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();

      await responsePromise9;
      await TestUtils.verifySuccessMessage(page, 'Receipt deactivated successfully');

      await TestUtils.takeScreenshot(page, 'receipt-deactivate-success');
    });

    test('should ADD RETAILER successfully', async ({ page }) => {
      const randomStoreCode = `Automated Testing-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

      await page.locator('.cursor-pointer').nth(0).click();
      await page.getByRole('button', { name: 'Add Retailer' }).click();
      await page.getByRole('textbox', { name: '* Retailer Name' }).click();
      await page
        .getByRole('textbox', { name: '* Retailer Name' })
        .fill('Automated Testing');
      await page.getByRole('textbox', { name: 'Store Code' }).click();
      await page.getByRole('textbox', { name: 'Store Code' }).fill(randomStoreCode);
      await page.getByRole('textbox', { name: 'Channel', exact: true }).click();
      await page
        .getByRole('textbox', { name: 'Channel', exact: true })
        .fill('Automated Testing');
      await page.getByRole('textbox', { name: 'Store Type' }).click();
      await page.getByRole('textbox', { name: 'Store Type' }).fill('Automated Testing');
      await page.getByRole('textbox', { name: 'Region' }).click();
      await page.getByRole('textbox', { name: 'Region' }).fill('Automated Testing');
      await page.getByRole('textbox', { name: 'Address', exact: true }).click();
      await page
        .getByRole('textbox', { name: 'Address', exact: true })
        .fill('Automated Testing');
      await page.getByRole('textbox', { name: 'State' }).click();
      await page.getByRole('textbox', { name: 'State' }).fill('Automated Testing');
      await page.getByRole('textbox', { name: 'Postcode' }).click();
      await page.getByRole('textbox', { name: 'Postcode' }).fill('Automated Testing');
      await page.getByRole('button', { name: 'Submit' }).click();

      await TestUtils.verifySuccessMessage(page, 'Successfully, added a new retailer!');

      await TestUtils.takeScreenshot(page, 'receipt-deactivate-success');
    });
  });

  test.describe('Receipt Revert Operations', () => {
    test('should revert approved receipt to pending', async ({ page }) => {
      // Filter by approved receipts first
      await TestUtils.selectFilterStatus(page, 'APPROVED', '/api/receipt');

      await page
        .locator('.ant-table-tbody tr')
        .filter({ hasText: 'APPROVED' })
        .locator('.cursor-pointer')
        .first()
        .click();
      await page.getByRole('textbox', { name: 'Remarks  question-circle' }).click();
      await page
        .getByRole('textbox', { name: 'Remarks  question-circle' })
        .fill('Automated Testing');
      await page.getByRole('button', { name: 'Move To Pending' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();

      await TestUtils.verifySuccessMessage(page, 'Receipt reverted successfully');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-revert-success');
    });

    test('should revert rejected receipt to pending', async ({ page }) => {
      // Filter by rejected receipts first
      await TestUtils.selectFilterStatus(page, 'REJECTED', '/api/receipt');

      await page
        .locator('.ant-table-tbody tr')
        .filter({ hasText: 'REJECTED' })
        .locator('.cursor-pointer')
        .first()
        .click();
      await page.getByRole('textbox', { name: 'Remarks  question-circle' }).click();
      await page
        .getByRole('textbox', { name: 'Remarks  question-circle' })
        .fill('Automated Testing');
      await page.getByRole('button', { name: 'Move To Pending' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();

      await TestUtils.verifySuccessMessage(page, 'Receipt reverted successfully');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-revert-success');
    });

    test('should validate tier changes during revert', async ({ page }) => {
      //WIP

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-revert-tier-validation');
    });
  });

  test.describe('Receipt Error Handling', () => {
    test('should handle invalid receipt data gracefully', async ({ page }) => {
      // Simulate API error for receipt validation
      await page.route('**/api/receipt/validate', route => {
        route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            message: 'Invalid receipt data',
          }),
        });
      });

      const randomInvoice = `INV-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

      await page
        .locator('.ant-table-tbody tr')
        .filter({ hasText: 'PENDING' })
        .locator('.cursor-pointer')
        .first()
        .click();

      // Wait for modal to fully load
      await page.waitForSelector('.position-relative', { timeout: 10000 });

      await page.getByRole('combobox', { name: '* Retailer' }).click();
      await page.keyboard.press('ArrowDown'); // Navigate to first option
      await page.keyboard.press('Enter');
      await page.getByRole('textbox', { name: '* Invoice No' }).click();
      await page.getByRole('textbox', { name: '* Invoice No' }).fill(randomInvoice);
      await page.getByRole('textbox', { name: '* Receipt Date' }).fill(getTodayDate());

      // Clear any existing SKUs first (in case OpenAI auto-filled)
      const existingDeleteButtons = await page
        .getByRole('img', { name: 'minus-circle' })
        .locator('svg');
      const deleteCount = await existingDeleteButtons.count();

      if (deleteCount > 0) {
        console.log(`Found ${deleteCount} existing SKUs, clearing them...`);
        for (let i = deleteCount - 1; i >= 0; i--) {
          await existingDeleteButtons.nth(i).click();
          await page.waitForTimeout(500);
        }
      }

      // Now add a fresh SKU
      await page.getByRole('button', { name: 'plus Add SKU' }).click();
      await page.waitForTimeout(1000);

      // Find the last/newest Product combobox (should be empty)
      const productComboboxes = page.getByRole('combobox', { name: '* Product' });
      const productCount = await productComboboxes.count();
      const lastProductCombobox = productComboboxes.nth(productCount - 1);

      await lastProductCombobox.click();

      await page.keyboard.press('ArrowDown'); // Navigate to first option
      await page.keyboard.press('Enter');

      // Find the corresponding quantity and price fields for the last row
      const quantityInputs = page.getByRole('spinbutton', { name: '* Quantity' });
      const quantityCount = await quantityInputs.count();
      const lastQuantityInput = quantityInputs.nth(quantityCount - 1);

      const priceInputs = page.getByRole('textbox', { name: '* Price' });
      const priceCount = await priceInputs.count();
      const lastPriceInput = priceInputs.nth(priceCount - 1);

      await lastQuantityInput.click();
      await lastQuantityInput.fill('1');
      await lastPriceInput.click();
      await lastPriceInput.fill('50');

      await page.getByRole('button', { name: 'check-circle Approve' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();

      await TestUtils.verifyErrorMessage(page, 'API error: 400 - Invalid receipt data');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-validation-error');
    });

    test('should handle network failures during receipt operations', async ({ page }) => {
      // Simulate network failure
      await page.route('**/api/receipt/**', route => {
        route.abort();
      });

      const randomInvoice = `INV-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

      await page
        .locator('.ant-table-tbody tr')
        .filter({ hasText: 'PENDING' })
        .locator('.cursor-pointer')
        .first()
        .click();
      await page.getByRole('combobox', { name: '* Retailer' }).click();
      await page.keyboard.press('ArrowDown'); // Navigate to first option
      await page.keyboard.press('Enter');
      await page.getByRole('textbox', { name: '* Invoice No' }).click();
      await page.getByRole('textbox', { name: '* Invoice No' }).fill(randomInvoice);
      await page.getByRole('textbox', { name: '* Receipt Date' }).fill(getTodayDate());
      await page.getByRole('button', { name: 'plus Add SKU' }).click();
      await page.getByRole('combobox', { name: '* Product' }).click();
      await page.keyboard.press('ArrowDown'); // Navigate to first option
      await page.keyboard.press('Enter');
      await page.getByRole('spinbutton', { name: '* Quantity' }).click();
      await page.getByRole('spinbutton', { name: '* Quantity' }).fill('1');
      await page.getByRole('textbox', { name: '* Price' }).click();
      await page.getByRole('textbox', { name: '* Price' }).fill('50');
      await page.getByRole('button', { name: 'check-circle Approve' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();

      // Should handle network error gracefully
      await TestUtils.verifyErrorMessage(page, 'Failed to fetch');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-network-error');
    });
  });

  test.describe('Receipt Permissions', () => {
    test('should enforce receipt validation permissions', async ({ page }) => {
      // Verify user can access receipt management
      await expect(page.locator('body')).not.toContainText('403');
      await expect(page.locator('body')).not.toContainText('Unauthorized');

      await page.locator('.cursor-pointer').nth(0).click();

      // Check available actions based on permissions
      const approveButtons = page.locator('button', { hasText: /Approve/i });
      const rejectButtons = page.locator('button', { hasText: /Reject/i });

      const approveCount = await approveButtons.count();
      const rejectCount = await rejectButtons.count();

      console.log(
        `Approve permissions: ${approveCount > 0}, Reject permissions: ${rejectCount > 0}`
      );

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'receipt-permissions-check');
    });
  });
});
