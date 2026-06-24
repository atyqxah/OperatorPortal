# Playwright E2E Testing Documentation

## Overview

This document provides comprehensive guidance for setting up, running, and maintaining the Playwright end-to-end testing suite for the Loyalty Admin application.

## Table of Contents

1. [Setup Instructions](#setup-instructions)
2. [Test Configuration](#test-configuration)
3. [Running Tests](#running-tests)
4. [Test Structure](#test-structure)
5. [Environment Configuration](#environment-configuration)
6. [CI/CD Integration](#cicd-integration)
7. [Best Practices](#best-practices)
8. [Troubleshooting](#troubleshooting)

## Setup Instructions

### Prerequisites

- Node.js >= 18.19.0
- npm or yarn package manager
- Database access for test data setup
- Environment variables configured

### Installation

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Install Playwright Browsers**
   ```bash
   npm run test:e2e:install
   ```

3. **Set Up Environment Variables**
   Create a `.env.test` file with the following variables:
   ```env
   # Test Database Configuration
   DATABASE_URL="your-test-database-url"
   TEST_COMPANY_ID="test-company-id"
   TEST_BASE_URL="http://localhost:3000"
   
   # Session Configuration
   SESSION_SECRET="your-test-session-secret"
   
   # API Keys (if needed)
   DRIVE_API_KEY="your-test-api-key"
   ```

4. **Database Setup**
   Ensure your test database is properly configured and accessible:
   ```bash
   npm run gprisma:db
   ```

## Test Configuration

The test suite is configured via `playwright.config.ts` with the following key settings:

- **Multi-browser Support**: Tests run on Chromium, Firefox, WebKit, and mobile browsers
- **Test Timeout**: 60 seconds per test
- **Retry Logic**: 2 retries on CI, 0 locally
- **Parallel Execution**: Full parallelism enabled
- **Reporting**: HTML, JSON, and JUnit reports generated

### Configuration Options

```typescript
// Key configuration options
{
  testDir: './tests/e2e',
  timeout: 60 * 1000,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  use: {
    baseURL: process.env.TEST_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  }
}
```

## Running Tests

### Local Development

1. **Start the Development Server**
   ```bash
   npm run dev
   ```

2. **Run All Tests**
   ```bash
   npm run test:e2e
   ```

3. **Run Tests with Browser UI**
   ```bash
   npm run test:e2e:headed
   ```

4. **Debug Tests**
   ```bash
   npm run test:e2e:debug
   ```

5. **Interactive Test Runner**
   ```bash
   npm run test:e2e:ui
   ```

### Specific Test Suites

Run individual test suites:

```bash
# Authentication tests
npm run test:e2e:auth

# Customer management tests
npm run test:e2e:customers

# Fraud detection tests
npm run test:e2e:fraud

# Receipt validation tests
npm run test:e2e:receipts

# Order management tests
npm run test:e2e:orders
```

### Test Reports

View test reports:
```bash
npm run test:e2e:report
```

## Test Structure

### Directory Structure

```
tests/
├── e2e/                     # End-to-end test files
│   ├── auth.test.ts         # Authentication flow tests
│   ├── customers.test.ts    # Customer management tests
│   ├── fraud-detection.test.ts # Fraud detection tests
│   ├── receipt.test.ts      # Receipt validation tests
│   └── order.test.ts        # Order management tests
└── utils/                   # Test utilities and helpers
    ├── global-setup.ts      # Global test setup
    ├── global-teardown.ts   # Global test cleanup
    ├── test-database.ts     # Database utilities
    ├── test-utils.ts        # Common test helpers
    └── page-objects.ts      # Page object models
```

### Page Object Models

The test suite uses page object models for maintainable and reusable test code:

- **LoginPage**: Handles login form interactions
- **DashboardPage**: Navigation and common dashboard elements
- **DataTablePage**: Generic table operations (search, filter, pagination)
- **ModalPage**: Modal dialog interactions

### Test Utilities

Common utilities available:

- **TestUtils.login()**: Automated login helper
- **TestUtils.logout()**: Automated logout helper
- **TestUtils.searchTable()**: Table search operations
- **TestUtils.takeScreenshot()**: Screenshot capture
- **TestUtils.verifySuccessMessage()**: Success message validation
- **TestUtils.verifyErrorMessage()**: Error message validation

## Environment Configuration

### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `TEST_BASE_URL` | Base URL for tests | No | `http://localhost:3000` |
| `TEST_COMPANY_ID` | Test company identifier | Yes | - |
| `DATABASE_URL` | Test database connection | Yes | - |
| `SESSION_SECRET` | Session encryption key | Yes | - |
| `CI` | CI environment flag | No | `false` |

### Test Data Management

The test suite includes automated test data setup and cleanup:

1. **Setup Phase**: Creates test company, admin user, customer user, campaigns, and retailers
2. **Test Execution**: Tests use isolated test data
3. **Cleanup Phase**: Removes all test data to ensure clean state

## CI/CD Integration

### GitHub Actions Example

```yaml
name: E2E Tests

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  test:
    timeout-minutes: 60
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:13
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    
    steps:
    - uses: actions/checkout@v3
    
    - uses: actions/setup-node@v3
      with:
        node-version: 18
        cache: 'npm'
    
    - name: Install dependencies
      run: npm ci
    
    - name: Install Playwright Browsers
      run: npx playwright install --with-deps
    
    - name: Set up database
      run: npm run gprisma:db
      env:
        DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test_db
    
    - name: Run Playwright tests
      run: npm run test:e2e
      env:
        TEST_BASE_URL: http://localhost:3000
        TEST_COMPANY_ID: test-company-123
        DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test_db
    
    - uses: actions/upload-artifact@v3
      if: always()
      with:
        name: playwright-report
        path: playwright-report/
        retention-days: 30
```

## Best Practices

### Test Writing Guidelines

1. **Isolation**: Each test should be independent and idempotent
2. **Descriptive Names**: Use clear, descriptive test names
3. **Page Objects**: Use page object models for reusable components
4. **Wait Strategies**: Use proper waiting mechanisms instead of hard waits
5. **Error Handling**: Test both success and failure scenarios
6. **Data Cleanup**: Ensure test data is cleaned up after execution

### Code Examples

```typescript
// Good: Using page objects and proper waiting
test('should login successfully', async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto(companyId);
  await loginPage.login(email, password);
  await loginPage.verifyLoginSuccess();
});

// Good: Testing error scenarios
test('should show error for invalid credentials', async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto(companyId);
  await loginPage.login('invalid@email.com', 'wrongpassword');
  await TestUtils.verifyErrorMessage(page, 'Invalid email or password');
});
```

### Performance Optimization

1. **Parallel Execution**: Tests run in parallel by default
2. **Browser Reuse**: Browsers are reused across tests when possible
3. **Selective Testing**: Run specific test suites during development
4. **Trace Collection**: Traces collected only on retry for debugging

## Troubleshooting

### Common Issues

1. **Browser Installation Failures**
   ```bash
   # Try manual installation
   npx playwright install chromium
   # Or with dependencies
   npx playwright install --with-deps
   ```

2. **Database Connection Issues**
   - Verify `DATABASE_URL` is correct
   - Ensure test database exists and is accessible
   - Check Prisma schema is up to date

3. **Test Timeouts**
   - Increase timeout in `playwright.config.ts`
   - Check for proper wait strategies in tests
   - Verify server is running and responsive

4. **Flaky Tests**
   - Use proper selectors (avoid CSS selectors when possible)
   - Implement proper waiting mechanisms
   - Check for race conditions

### Debug Commands

```bash
# Run tests in debug mode
npm run test:e2e:debug

# Run with trace viewer
npx playwright test --trace on

# Run specific test file
npx playwright test auth.test.ts

# Run with verbose output
npx playwright test --reporter=list
```

### Test Data Issues

If test data setup fails:

1. Check database connectivity
2. Verify Prisma schema matches database
3. Ensure proper permissions for test database operations
4. Review global setup logs for specific errors

## Maintenance

### Regular Maintenance Tasks

1. **Update Dependencies**: Keep Playwright and related packages updated
2. **Review Test Coverage**: Ensure critical flows are adequately tested
3. **Performance Monitoring**: Monitor test execution times
4. **Flaky Test Investigation**: Address consistently failing tests
5. **Documentation Updates**: Keep documentation current with code changes

### Adding New Tests

When adding new features:

1. Create corresponding test cases
2. Update page object models if new UI patterns are introduced
3. Add new test utilities if common patterns emerge
4. Update documentation for new test scenarios

For detailed test case specifications, see [Playwright Test Cases Documentation](./playwright-test-cases.md).