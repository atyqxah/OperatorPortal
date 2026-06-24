import { test } from '@playwright/test';

test('test', async ({ page }) => {
  await page.goto(
    'http://localhost:3000/?companyId=395e0359-89a1-46d4-a7e5-3c0ee40b567f'
  );
  await page.getByRole('textbox', { name: '* Email' }).click();
  await page.getByRole('textbox', { name: '* Email' }).click();
  await page.getByRole('textbox', { name: '* Email' }).fill('yuga@thedgroup.com.my');
  await page.getByRole('textbox', { name: '* Email' }).press('Tab');
  await page.getByRole('textbox', { name: '* Password' }).fill('123123');
  await page.getByRole('textbox', { name: '* Password' }).press('Enter');
  await page.getByRole('button', { name: 'Login' }).click();
  await page.getByText('Campaigns', { exact: true }).click();
  await page
    .getByText(
      'Oral Care Mydin Redemption Program RECEIPT Start:7/4/2025End: 8/4/2025Receipt'
    )
    .click();
  await page.getByText('Customer Care').click();
  await page
    .getByRole('cell', { name: 'No data No data' })
    .locator('div')
    .first()
    .click();
  await page.getByText('Poslaju Delivery').click();
  await page.getByText('Manual Delivery').click();
  await page.getByText('Processing', { exact: true }).click();
  await page.getByText('Rewards Transfer').click();
  await page.getByText('RECEIPT', { exact: true }).click();
  await page.getByText('OTP Page').click();
  await page
    .getByRole('cell', { name: 'No data No data' })
    .locator('div')
    .first()
    .click();
  await page.getByText('Retailer').click();
  await page.locator('.ant-table-container').click();
  await page.getByText('Settings').click();
  await page.getByText('Brands').click();
  await page.getByText('Point Shop').click();
  await page.getByText('Point Shop').click();
});
