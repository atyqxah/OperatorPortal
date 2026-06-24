import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object Model for the login page
 */
export class LoginPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;
  readonly errorMessage: Locator;
  readonly twoFactorModal: Locator;
  readonly twoFactorInput: Locator;
  readonly twoFactorSubmitButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page.locator('input[name="email"]');
    this.passwordInput = page.locator('input[name="password"]');
    this.loginButton = page.locator('button[type="submit"]', { hasText: 'Login' });
    this.errorMessage = page.locator('.ant-message-error');
    this.twoFactorModal = page.locator('.ant-modal', { hasText: 'Two Factor Authentication' });
    this.twoFactorInput = page.locator('input[name="auth2fa"]');
    this.twoFactorSubmitButton = this.twoFactorModal.locator('button[type="submit"]');
  }

  /**
   * Navigate to login page with company ID
   */
  async goto(companyId: string): Promise<void> {
    await this.page.goto(`/?companyId=${companyId}`);
    await expect(this.page.locator('h2', { hasText: 'Operator Login' })).toBeVisible();
  }

  /**
   * Perform login with credentials
   */
  async login(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }

  /**
   * Handle two-factor authentication if modal appears
   */
  async handle2FA(code: string): Promise<void> {
    await expect(this.twoFactorModal).toBeVisible();
    await this.twoFactorInput.fill(code);
    await this.twoFactorSubmitButton.click();
  }

  /**
   * Verify successful login by checking for redirect or dashboard elements
   */
  async verifyLoginSuccess(): Promise<void> {
    // Wait for either redirect or dashboard to load
    await this.page.waitForURL(/.*login=true.*/, { timeout: 30000 });
    // Additional verification can be added based on actual dashboard elements
  }

  /**
   * Verify login error message
   */
  async verifyLoginError(): Promise<void> {
    await expect(this.errorMessage).toBeVisible();
  }
}

/**
 * Page Object Model for the dashboard/navigation
 */
export class DashboardPage {
  readonly page: Page;
  readonly logoutButton: Locator;
  readonly customersMenu: Locator;
  readonly fraudDetectionSubMenu: Locator;
  readonly campaignMenu: Locator;
  readonly receiptMenu: Locator;
  readonly orderMenu: Locator;

  constructor(page: Page) {
    this.page = page;
    this.logoutButton = page.locator('button', { hasText: 'Logout' });
    this.customersMenu = page.locator('a[href*="/customers"]');
    this.fraudDetectionSubMenu = page.locator('a[href*="/fraud"]');
    this.campaignMenu = page.locator('a[href*="/campaign"]');
    this.receiptMenu = page.locator('a[href*="/receipt"]');
    this.orderMenu = page.locator('a[href*="/order"]');
  }

  /**
   * Navigate to customers section
   */
  async goToCustomers(): Promise<void> {
    await this.customersMenu.click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Navigate to fraud detection
   */
  async goToFraudDetection(): Promise<void> {
    await this.fraudDetectionSubMenu.click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Navigate to campaigns
   */
  async goToCampaigns(): Promise<void> {
    await this.campaignMenu.click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Perform logout
   */
  async logout(): Promise<void> {
    await this.logoutButton.click();
    await this.page.waitForURL(/.*login.*/, { timeout: 30000 });
  }
}

/**
 * Page Object Model for data tables (common pattern)
 */
export class DataTablePage {
  readonly page: Page;
  readonly searchInput: Locator;
  readonly addButton: Locator;
  readonly table: Locator;
  readonly editButtons: Locator;
  readonly deleteButtons: Locator;
  readonly paginationNext: Locator;
  readonly paginationPrev: Locator;

  constructor(page: Page) {
    this.page = page;
    this.searchInput = page.locator('input[placeholder*="search"], input[placeholder*="Search"]');
    this.addButton = page.locator('button', { hasText: /Add|Create|New/ });
    this.table = page.locator('.ant-table-tbody, table tbody');
    this.editButtons = page.locator('button .anticon-edit, .cursor-pointer .anticon-edit');
    this.deleteButtons = page.locator('button .anticon-delete, .cursor-pointer .anticon-delete');
    this.paginationNext = page.locator('.ant-pagination-next');
    this.paginationPrev = page.locator('.ant-pagination-prev');
  }

  /**
   * Search for specific text in the table
   */
  async search(searchText: string): Promise<void> {
    await this.searchInput.fill(searchText);
    await this.page.keyboard.press('Enter');
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Get row count in table
   */
  async getRowCount(): Promise<number> {
    return await this.table.locator('tr').count();
  }

  /**
   * Click edit button for specific row
   */
  async editRow(rowIndex: number): Promise<void> {
    await this.editButtons.nth(rowIndex).click();
  }

  /**
   * Click delete button for specific row
   */
  async deleteRow(rowIndex: number): Promise<void> {
    await this.deleteButtons.nth(rowIndex).click();
  }
}

/**
 * Page Object Model for modal dialogs (common pattern)
 */
export class ModalPage {
  readonly page: Page;
  readonly modal: Locator;
  readonly title: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;
  readonly closeButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.modal = page.locator('.ant-modal');
    this.title = this.modal.locator('.ant-modal-title');
    this.saveButton = this.modal.locator('button', { hasText: /Save|Submit|OK/ });
    this.cancelButton = this.modal.locator('button', { hasText: /Cancel/ });
    this.closeButton = this.modal.locator('.ant-modal-close');
  }

  /**
   * Wait for modal to be visible
   */
  async waitForModal(): Promise<void> {
    await expect(this.modal).toBeVisible();
  }

  /**
   * Save and close modal
   */
  async save(): Promise<void> {
    await this.saveButton.click();
    await expect(this.modal).not.toBeVisible();
  }

  /**
   * Cancel and close modal
   */
  async cancel(): Promise<void> {
    await this.cancelButton.click();
    await expect(this.modal).not.toBeVisible();
  }

  /**
   * Fill form field in modal
   */
  async fillField(fieldName: string, value: string): Promise<void> {
    const field = this.modal.locator(`input[name="${fieldName}"], textarea[name="${fieldName}"]`);
    await field.fill(value);
  }

  /**
   * Select dropdown option in modal
   */
  async selectOption(fieldName: string, optionText: string): Promise<void> {
    const dropdown = this.modal.locator(`[name="${fieldName}"]`);
    await dropdown.click();
    await this.page.locator('.ant-select-item', { hasText: optionText }).click();
  }
}