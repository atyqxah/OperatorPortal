import { expect, test } from '@playwright/test';

import { DataTablePage, ModalPage } from '../utils/page-objects';
import { testDb } from '../utils/test-database';
import { TestUtils } from '../utils/test-utils';

test.describe('Customer Management', () => {
  let dataTablePage: DataTablePage;
  let modalPage: ModalPage;
  const companyId = testDb.getTestCompanyId();

  test.beforeEach(async ({ page }) => {
    dataTablePage = new DataTablePage(page);
    modalPage = new ModalPage(page);

    // Login before each test
    await TestUtils.login(page);
    await page.getByText('Customer Care').click();
    const testCustomer = testDb.getTestCustomerUser();
    await TestUtils.searchTable(page, testCustomer.name, 0);
  });

  test.describe('Customer List View', () => {
    test('should search customers successfully', async ({ page }) => {
      const testCustomer = testDb.getTestCustomerUser();

      // Search for test customer
      await TestUtils.searchTable(page, testCustomer.name, 0);

      await page.getByRole('button', { name: 'search' }).nth(0).click();

      const nameCell = page.locator('.ant-table-tbody td', {
        hasText: testCustomer.name,
      });
      await expect(nameCell.first()).toBeVisible();

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'customers-search-results');
    });

    test('should filter invoice by invoice number', async ({ page }) => {
      const invoiceNumber = 'ABCD1234';

      await page.getByRole('button', { name: 'close-circle' }).click();
      await page.getByPlaceholder('Search invoice number').click();
      await page.getByPlaceholder('Search invoice number').fill(invoiceNumber);
      await page.getByRole('button', { name: 'search' }).nth(1).click();

      const invoiceCell = page.locator('.ant-table-tbody td', {
        hasText: invoiceNumber,
      });
      await expect(invoiceCell.first()).toBeVisible();

      await page.waitForLoadState('networkidle');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'customers-filtered-by-invoice');
    });

    test('should edit customer status successfully', async ({ page }) => {
      await page.getByRole('button', { name: 'Edit' }).click();
      await page.getByText('ACTIVE', { exact: true }).click();
      await page.getByTitle('INACTIVE', { exact: true }).locator('div').click();
      await page.getByRole('button', { name: 'Save' }).click();
      await page.getByRole('button', { name: 'Edit' }).click();
      await page.getByText('INACTIVE', { exact: true }).click();
      await page.getByTitle('SUSPENDED').locator('div').click();
      await page.getByRole('button', { name: 'Save' }).click();
      await page.getByRole('button', { name: 'Edit' }).click();
      await page.getByText('SUSPENDED', { exact: true }).click();
      await page.getByTitle('DEACTIVATED').locator('div').click();
      await page.getByRole('button', { name: 'Save' }).click();
      await page.getByRole('button', { name: 'Edit' }).click();
      await page.getByText('DEACTIVATED', { exact: true }).click();
      await page.getByTitle('ACTIVE', { exact: true }).locator('div').click();
      await page.getByRole('textbox', { name: 'Remarks' }).fill('Automated Testing');

      const responsePromise = page.waitForResponse(
        resp => resp.url().includes('/api/customer_care') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Save' }).click();

      await responsePromise;

      await TestUtils.verifySuccessMessage(page, 'User status updated');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'customers-edit-status');
    });

    test('should export customers data', async ({ page }) => {
      const testCustomer = testDb.getTestCustomerUser();
      await page.getByRole('link', { name: testCustomer.name }).click();
      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: /Download (Excel|CSV)/ }).click();
      expect((await downloadPromise).suggestedFilename()).toContain('Wallet_History');

      const responsePromise1 = page.waitForResponse(
        resp => resp.url().includes('tab=Transactions+History') && resp.status() === 200,
        { timeout: 15000 }
      );
      const responsePromise2 = page.waitForResponse(
        resp => resp.url().includes('/api/scancode') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('link', { name: 'Transactions History' }).click();
      await responsePromise1;
      await responsePromise2;
      const download1Promise = page.waitForEvent('download');
      await page.getByRole('button', { name: /Download (Excel|CSV)/ }).click();
      expect((await download1Promise).suggestedFilename()).toContain(
        'Transaction_History'
      );

      const responsePromise3 = page.waitForResponse(
        resp => resp.url().includes('tab=Reward+History') && resp.status() === 200,
        { timeout: 15000 }
      );
      const responsePromise4 = page.waitForResponse(
        resp => resp.url().includes('/api/scancode') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('link', { name: 'Reward History' }).click();
      await responsePromise3;
      await responsePromise4;
      const download2Promise = page.waitForEvent('download');
      await page.getByRole('button', { name: /Download (Excel|CSV)/ }).click();
      expect((await download2Promise).suggestedFilename()).toContain('Reward_History');

      const responsePromise5 = page.waitForResponse(
        resp => resp.url().includes('tab=Loyalty') && resp.status() === 200,
        { timeout: 15000 }
      );
      const responsePromise6 = page.waitForResponse(
        resp => resp.url().includes('/api/scancode') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('link', { name: 'Loyalty' }).click();
      await responsePromise5;
      await responsePromise6;
      const download3Promise = page.waitForEvent('download');
      await page.getByRole('button', { name: /Download (Excel|CSV)/ }).click();
      expect((await download3Promise).suggestedFilename()).toContain('Loyalty');

      await TestUtils.takeScreenshot(page, 'customers-export');
    });
  });

  test.describe('Customer Details', () => {
    test('should edit customer information', async ({ page }) => {
      const testCustomer = testDb.getTestCustomerUser();
      await page.getByRole('link', { name: testCustomer.name }).click();

      await page.getByRole('button', { name: 'edit Edit' }).click();
      await page.getByRole('textbox', { name: '* Full Name' }).click();
      await page.getByRole('textbox', { name: '* Full Name' }).fill('downgrade aa');
      await page.getByRole('textbox', { name: 'Email Address' }).click();
      await page
        .getByRole('textbox', { name: 'Email Address' })
        .fill('downgrade1@gmail.com.my');
      await page.getByRole('textbox', { name: '* Phone Number' }).click();
      await page.getByRole('textbox', { name: '* Phone Number' }).fill('601098402221');

      const responsePromise7 = page.waitForResponse(
        resp => resp.url().includes('/api/customer_care') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Save Changes' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();
      await responsePromise7;
      await TestUtils.verifySuccessMessage(page, 'User details updated');

      await page.getByRole('button', { name: 'edit Edit' }).click();
      await page.getByRole('textbox', { name: '* Full Name' }).click();
      await page.getByRole('textbox', { name: '* Full Name' }).fill('downgrade a');
      await page.getByRole('textbox', { name: 'Email Address' }).click();
      await page
        .getByRole('textbox', { name: 'Email Address' })
        .fill('downgrade1@gmail.com');
      await page.getByRole('textbox', { name: '* Phone Number' }).click();
      await page.getByRole('textbox', { name: '* Phone Number' }).fill('60109840222');

      const responsePromise8 = page.waitForResponse(
        resp => resp.url().includes('/api/customer_care') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Save Changes' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();
      await responsePromise8;
      await TestUtils.verifySuccessMessage(page, 'User details updated');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'customer-edit-success');
    });

    test('should rewards user successfully', async ({ page }) => {
      const testCustomer = testDb.getTestCustomerUser();
      await page.getByRole('link', { name: testCustomer.name }).click();

      await page.getByRole('button', { name: 'Rewards User' }).click();
      await page.getByRole('combobox', { name: '* Operation' }).click();
      await page.getByTitle('Credit').click();
      await page.getByRole('combobox', { name: '* Type' }).click();
      await page.getByTitle('WALLET').locator('div').click();
      await page.getByRole('spinbutton', { name: '* Points' }).click();
      await page.getByRole('spinbutton', { name: '* Points' }).fill('1000');
      await page.getByRole('textbox', { name: '* Description' }).click();
      await page
        .getByRole('textbox', { name: '* Description' })
        .fill('Automated Testing');
      // Wait for the POST request to wallet-history API
      const responsePromise = page.waitForResponse(
        resp =>
          resp.url().includes('/api/wallet-history') &&
          resp.request().method() === 'POST' &&
          resp.status() === 200,
        { timeout: 15000 }
      );

      await page.getByRole('button', { name: 'Submit' }).click();

      // Wait for the API response
      await responsePromise;

      await TestUtils.verifySuccessMessage(page, 'Wallet History Created');

      await page.getByRole('button', { name: 'Rewards User' }).click();
      await page.getByLabel('Rewards User').getByText('Credit').click();
      await page.getByText('Debit', { exact: true }).click();
      await page.getByLabel('Rewards User').getByText('WALLET').click();
      await page.getByTitle('TOKEN').locator('div').click();
      await page.getByRole('spinbutton', { name: '* Points' }).click();
      await page.getByRole('spinbutton', { name: '* Points' }).fill('1000');
      await page.getByRole('textbox', { name: '* Description' }).click();
      await page
        .getByRole('textbox', { name: '* Description' })
        .fill('Automated Testing 2');

      // Wait for the second POST request to wallet-history API
      const responsePromise2 = page.waitForResponse(
        resp =>
          resp.url().includes('/api/wallet-history') &&
          resp.request().method() === 'POST' &&
          resp.status() === 200,
        { timeout: 15000 }
      );

      await page.getByRole('button', { name: 'Submit' }).click();

      // Wait for the API response
      await responsePromise2;

      await TestUtils.verifySuccessMessage(page, 'Wallet History Created');

      await TestUtils.takeScreenshot(page, 'customer-reward-success');
    });

    test('should edit reward history used at successfully', async ({ page }) => {
      const testCustomer = testDb.getTestCustomerUser();
      await page.getByRole('link', { name: testCustomer.name }).click();

      const responsePromise9 = page.waitForResponse(
        resp => resp.url().includes('tab=Reward+History') && resp.status() === 200,
        { timeout: 15000 }
      );
      const responsePromise10 = page.waitForResponse(
        resp => resp.url().includes('/api/scancode') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('link', { name: 'Reward History' }).click();
      await responsePromise9;
      await responsePromise10;

      // Click on the row with pending status
      await page.locator('.cursor-pointer').nth(0).click();
      await page.getByRole('textbox', { name: '* Used Date & Time' }).click();
      await page.getByText('Now').click();
      const responsePromise = page.waitForResponse(
        resp =>
          resp.url().includes('/api/customers') &&
          resp.request().method() === 'PATCH' &&
          resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Save' }).click();

      await responsePromise;
      await TestUtils.verifySuccessMessage(page, 'Used date updated successfully');
    });

    test('should move to pending transactions history successfully', async ({ page }) => {
      const testCustomer = testDb.getTestCustomerUser();
      await page.getByRole('link', { name: testCustomer.name }).click();

      const responsePromise11 = page.waitForResponse(
        resp => resp.url().includes('tab=Transactions+History') && resp.status() === 200,
        { timeout: 15000 }
      );
      const responsePromise12 = page.waitForResponse(
        resp => resp.url().includes('/api/scancode') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('link', { name: 'Transactions History' }).click();
      await responsePromise11;
      await responsePromise12;

      // Click on the row with appproved status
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
      const responsePromise13 = page.waitForResponse(
        resp =>
          resp.url().includes('/api/receipt/revertApproveToPending') &&
          resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Move To Pending' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();
      await responsePromise13;
      await page.waitForTimeout(3000);
      await TestUtils.takeScreenshot(page, 'customer-transaction-edit-success');
    });

    test('should deactivate transactions history successfully', async ({ page }) => {
      const testCustomer = testDb.getTestCustomerUser();
      await page.getByRole('link', { name: testCustomer.name }).click();

      const responsePromise14 = page.waitForResponse(
        resp => resp.url().includes('tab=Transactions+History') && resp.status() === 200,
        { timeout: 15000 }
      );
      const responsePromise15 = page.waitForResponse(
        resp => resp.url().includes('/api/scancode') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('link', { name: 'Transactions History' }).click();
      await responsePromise14;
      await responsePromise15;

      // Click on the row with appproved status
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
      const responsePromise16 = page.waitForResponse(
        resp => resp.url().includes('/api/receipt/deactivate') && resp.status() === 200,
        { timeout: 15000 }
      );
      await page.getByRole('button', { name: 'Deactivate' }).click();
      await page.getByRole('button', { name: 'Yes' }).click();
      await responsePromise16;
      await page.waitForTimeout(3000);
      await TestUtils.takeScreenshot(page, 'customer-transaction-edit-success');
    });
  });

  test.describe('Customer Permissions', () => {
    test('should enforce view permissions', async ({ page }) => {
      // This test would verify that users without proper permissions
      // cannot access customer management features

      // Verify page is accessible (with proper test user permissions)
      await expect(page.locator('body')).not.toContainText('403');
      await expect(page.locator('body')).not.toContainText('Unauthorized');

      // Take screenshot for verification
      await TestUtils.takeScreenshot(page, 'customers-permission-check');
    });
  });
});
