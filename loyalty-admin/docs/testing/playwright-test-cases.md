# Playwright Test Cases Specification

## Overview

This document provides detailed specifications for all Playwright end-to-end test cases implemented in the Loyalty Admin application. Each test case includes preconditions, step-by-step actions, assertions, and cleanup procedures.

## Test Suite Structure

### Authentication Test Suite (`auth.test.ts`)

#### Test Case: Login Form Display
- **Objective**: Verify login form renders correctly
- **Preconditions**: 
  - Valid company ID available
  - Application is running
- **Steps**:
  1. Navigate to login page with company ID
  2. Verify email input field is visible
  3. Verify password input field is visible
  4. Verify login button is visible
  5. Verify page title contains "Operator Login"
- **Assertions**:
  - All form elements are present and visible
  - Page loads without errors
- **Cleanup**: None required

#### Test Case: Successful Login
- **Objective**: Verify valid credentials allow successful login
- **Preconditions**:
  - Test admin user exists in database
  - Valid company ID and credentials
- **Steps**:
  1. Navigate to login page
  2. Enter valid email address
  3. Enter valid password
  4. Click login button
  5. Wait for redirect to dashboard
- **Assertions**:
  - Redirect to dashboard occurs (URL contains `login=true`)
  - No error messages displayed
  - User session is established
- **Cleanup**: User remains logged in for subsequent tests

#### Test Case: Invalid Email Login
- **Objective**: Verify appropriate error for invalid email
- **Preconditions**: Application is running
- **Steps**:
  1. Navigate to login page
  2. Enter invalid email address
  3. Enter any password
  4. Click login button
- **Assertions**:
  - Error message "Invalid email or password" is displayed
  - User remains on login page
  - No session is established
- **Cleanup**: None required

#### Test Case: Invalid Password Login
- **Objective**: Verify appropriate error for invalid password
- **Preconditions**: Test admin user exists
- **Steps**:
  1. Navigate to login page
  2. Enter valid email address
  3. Enter invalid password
  4. Click login button
- **Assertions**:
  - Error message "Invalid email or password" is displayed
  - User remains on login page
- **Cleanup**: None required

#### Test Case: Empty Fields Validation
- **Objective**: Verify form validation for required fields
- **Preconditions**: Application is running
- **Steps**:
  1. Navigate to login page
  2. Leave email field empty
  3. Leave password field empty
  4. Click login button
- **Assertions**:
  - Validation error "Please input your Email!" is displayed
  - Validation error "Please input your Password!" is displayed
  - Form submission is prevented
- **Cleanup**: None required

#### Test Case: Session Management
- **Objective**: Verify session persistence across page refreshes
- **Preconditions**: User is logged in
- **Steps**:
  1. Login with valid credentials
  2. Refresh the page
  3. Verify user remains logged in
- **Assertions**:
  - User stays on dashboard after refresh
  - Session cookies are maintained
- **Cleanup**: Logout user

#### Test Case: Logout Functionality
- **Objective**: Verify logout clears session and redirects
- **Preconditions**: User is logged in
- **Steps**:
  1. Login with valid credentials
  2. Click logout button
  3. Wait for redirect
- **Assertions**:
  - User is redirected away from dashboard
  - Session is cleared
  - Subsequent access to protected routes requires login
- **Cleanup**: User is logged out

### Customer Management Test Suite (`customers.test.ts`)

#### Test Case: Customer List Display
- **Objective**: Verify customer list page loads correctly
- **Preconditions**:
  - User is logged in with customer view permissions
  - Test customers exist in database
- **Steps**:
  1. Navigate to customers page
  2. Wait for table to load
  3. Verify page elements
- **Assertions**:
  - Page title contains "Customer"
  - Table headers are visible
  - Customer data rows are displayed
- **Cleanup**: None required

#### Test Case: Customer Search
- **Objective**: Verify customer search functionality
- **Preconditions**:
  - User is logged in
  - Test customer exists
- **Steps**:
  1. Navigate to customers page
  2. Enter test customer name in search field
  3. Press Enter or click search
  4. Wait for filtered results
- **Assertions**:
  - Search results contain matching customer
  - Table updates with filtered data
  - Search term is highlighted if applicable
- **Cleanup**: Clear search filter

#### Test Case: Customer Creation
- **Objective**: Verify new customer can be created successfully
- **Preconditions**:
  - User is logged in with customer creation permissions
  - Unique test data is available
- **Steps**:
  1. Navigate to customers page
  2. Click "Add Customer" button
  3. Fill required fields (name, email, phone)
  4. Click save button
  5. Wait for success message
- **Assertions**:
  - Success message is displayed
  - New customer appears in list
  - Customer data is saved correctly
- **Cleanup**: Delete created test customer

#### Test Case: Customer Edit
- **Objective**: Verify existing customer information can be updated
- **Preconditions**:
  - User is logged in with edit permissions
  - Test customer exists
- **Steps**:
  1. Navigate to customers page
  2. Click edit button for test customer
  3. Modify customer information
  4. Save changes
- **Assertions**:
  - Success message is displayed
  - Updated information is reflected in list
  - Changes are persisted
- **Cleanup**: Revert customer changes

#### Test Case: Customer Status Update
- **Objective**: Verify customer status can be changed
- **Preconditions**:
  - User has status update permissions
  - Test customer exists
- **Steps**:
  1. Navigate to customers page
  2. Click status update button
  3. Select new status
  4. Provide reason if required
  5. Confirm changes
- **Assertions**:
  - Status is updated successfully
  - Status change is logged
  - Appropriate notifications are sent
- **Cleanup**: Revert status change

#### Test Case: Duplicate Customer Prevention
- **Objective**: Verify system prevents duplicate customer creation
- **Preconditions**:
  - Test customer exists
- **Steps**:
  1. Navigate to customers page
  2. Try to create customer with existing email
  3. Fill form with duplicate data
  4. Attempt to save
- **Assertions**:
  - Error message about duplicate email
  - Customer creation is prevented
  - Form validation triggers
- **Cleanup**: None required

### Fraud Detection Test Suite (`fraud-detection.test.ts`)

#### Test Case: Fraud Cases List
- **Objective**: Verify fraud detection page displays cases correctly
- **Preconditions**:
  - User has fraud detection view permissions
  - Test fraud cases exist
- **Steps**:
  1. Navigate to fraud detection page
  2. Wait for table to load
  3. Verify page elements
- **Assertions**:
  - Page title contains "Fraud" or "Detection"
  - Table headers include Customer, Type, Status, Date
  - Fraud cases are displayed
- **Cleanup**: None required

#### Test Case: Fraud Case Status Update to Resolved
- **Objective**: Verify fraud case can be marked as resolved
- **Preconditions**:
  - User has fraud case edit permissions
  - Test fraud case exists with PENDING status
- **Steps**:
  1. Navigate to fraud detection page
  2. Click edit button for test case
  3. Select "RESOLVED" status
  4. Enter resolution remarks
  5. Save changes
- **Assertions**:
  - Success message is displayed
  - Case status is updated to RESOLVED
  - Remarks are saved
  - Activity log is created
- **Cleanup**: Case remains resolved for audit trail

#### Test Case: Fraud Case Status Update to Dismissed
- **Objective**: Verify fraud case can be dismissed
- **Preconditions**:
  - User has fraud case edit permissions
  - Test fraud case exists
- **Steps**:
  1. Navigate to fraud detection page
  2. Click edit button for test case
  3. Select "DISMISSED" status
  4. Enter dismissal reason
  5. Save changes
- **Assertions**:
  - Success message is displayed
  - Case status is updated to DISMISSED
  - Dismissal reason is saved
- **Cleanup**: Case remains dismissed

#### Test Case: Fraud Case History View
- **Objective**: Verify fraud case history is accessible
- **Preconditions**:
  - Fraud case with history exists
- **Steps**:
  1. Navigate to fraud detection page
  2. Click "View More" for a case
  3. Navigate to case detail page
- **Assertions**:
  - Case history is displayed
  - Timeline shows all status changes
  - Historical data is accurate
- **Cleanup**: None required

#### Test Case: Customer Status Integration
- **Objective**: Verify fraud resolution can trigger customer status update
- **Preconditions**:
  - Fraud case linked to suspended customer
- **Steps**:
  1. Resolve fraud case
  2. Check for customer status update prompt
  3. Confirm customer reactivation if prompted
- **Assertions**:
  - Customer status is updated appropriately
  - Integration between systems works
- **Cleanup**: Monitor customer status changes

### Receipt Management Test Suite (`receipt.test.ts`)

#### Test Case: Receipt List Display
- **Objective**: Verify receipt management page loads correctly
- **Preconditions**:
  - User has receipt view permissions
  - Test receipts exist
- **Steps**:
  1. Navigate to receipt management page
  2. Wait for table to load
  3. Verify page elements
- **Assertions**:
  - Page title contains "Receipt"
  - Table headers include Receipt ID, Customer, Store, Amount, Status
  - Receipt data is displayed
- **Cleanup**: None required

#### Test Case: Receipt Approval
- **Objective**: Verify receipt can be approved successfully
- **Preconditions**:
  - User has approval permissions
  - Test receipt exists with PENDING status
- **Steps**:
  1. Navigate to receipt management page
  2. Find pending receipt
  3. Click approve button
  4. Confirm approval if prompted
- **Assertions**:
  - Success message is displayed
  - Receipt status changes to APPROVED
  - Wallet balance is updated
  - Customer receives points/rewards
- **Cleanup**: Monitor wallet balance changes

#### Test Case: Receipt Rejection
- **Objective**: Verify receipt can be rejected with reason
- **Preconditions**:
  - User has rejection permissions
  - Test receipt exists with PENDING status
- **Steps**:
  1. Navigate to receipt management page
  2. Find pending receipt
  3. Click reject button
  4. Enter rejection reason
  5. Confirm rejection
- **Assertions**:
  - Success message is displayed
  - Receipt status changes to REJECTED
  - Rejection reason is saved
  - No points are awarded
- **Cleanup**: Receipt remains rejected

#### Test Case: Receipt Image Viewing
- **Objective**: Verify receipt images can be viewed
- **Preconditions**:
  - Receipt with image exists
- **Steps**:
  1. Navigate to receipt management page
  2. Click image view button
  3. Verify image modal opens
- **Assertions**:
  - Image modal displays
  - Receipt image is visible
  - Image can be zoomed/manipulated
- **Cleanup**: Close image modal

#### Test Case: Receipt Batch Operations
- **Objective**: Verify multiple receipts can be processed together
- **Preconditions**:
  - Multiple pending receipts exist
- **Steps**:
  1. Navigate to receipt management page
  2. Select multiple receipts
  3. Choose batch operation
  4. Confirm batch processing
- **Assertions**:
  - All selected receipts are processed
  - Batch operation success message
  - Individual receipt statuses updated
- **Cleanup**: Monitor batch processing results

#### Test Case: Receipt Revert Operation
- **Objective**: Verify approved receipt can be reverted to pending
- **Preconditions**:
  - Approved receipt exists
  - User has revert permissions
- **Steps**:
  1. Filter by approved receipts
  2. Click revert button
  3. Enter revert reason
  4. Confirm revert operation
- **Assertions**:
  - Receipt status changes to PENDING
  - Wallet balance is adjusted
  - Revert reason is logged
  - Tier changes are validated
- **Cleanup**: Monitor wallet and tier changes

### Order Management Test Suite (`order.test.ts`)

#### Test Case: Order List Display
- **Objective**: Verify order management page displays correctly
- **Preconditions**:
  - User has order view permissions
  - Test orders exist
- **Steps**:
  1. Navigate to order management page
  2. Wait for table to load
  3. Verify page elements
- **Assertions**:
  - Page title contains "Order"
  - Table headers include Order ID, Customer, Items, Status
  - Order data is displayed correctly
- **Cleanup**: None required

#### Test Case: Order Status Update to Confirmed
- **Objective**: Verify order can be confirmed
- **Preconditions**:
  - Pending order exists
  - User has status update permissions
- **Steps**:
  1. Navigate to order management page
  2. Find pending order
  3. Update status to CONFIRMED
  4. Save changes
- **Assertions**:
  - Order status updates successfully
  - Success message is displayed
  - Status change is logged
- **Cleanup**: Order status remains updated

#### Test Case: Order Shipping with Tracking
- **Objective**: Verify order can be marked as shipped with tracking info
- **Preconditions**:
  - Confirmed order exists
- **Steps**:
  1. Navigate to order management page
  2. Find confirmed order
  3. Update status to SHIPPED
  4. Enter tracking URL
  5. Save changes
- **Assertions**:
  - Order status updates to SHIPPED
  - Tracking URL is saved
  - Customer notification is sent
- **Cleanup**: Monitor tracking information

#### Test Case: Order Completion
- **Objective**: Verify order can be completed and items fulfilled
- **Preconditions**:
  - Shipped order exists
- **Steps**:
  1. Navigate to order management page
  2. Find shipped order
  3. Update status to COMPLETED
  4. Mark items as fulfilled
  5. Save changes
- **Assertions**:
  - Order status updates to COMPLETED
  - Items are marked as fulfilled
  - Fulfillment timestamp is recorded
  - Completion notification is sent
- **Cleanup**: Order remains completed

#### Test Case: Order Cancellation
- **Objective**: Verify order can be cancelled with reason
- **Preconditions**:
  - Pending or confirmed order exists
- **Steps**:
  1. Navigate to order management page
  2. Find eligible order
  3. Update status to CANCELLED
  4. Enter cancellation reason
  5. Save changes
- **Assertions**:
  - Order status updates to CANCELLED
  - Cancellation reason is saved
  - Inventory is restored if applicable
  - Cancellation notification is sent
- **Cleanup**: Order remains cancelled

#### Test Case: Order Details View
- **Objective**: Verify order details page displays complete information
- **Preconditions**:
  - Order exists with items and customer data
- **Steps**:
  1. Navigate to order management page
  2. Click view details for an order
  3. Navigate to order detail page
- **Assertions**:
  - Order information is displayed
  - Customer details are shown
  - Item list is accurate
  - Order history is visible
- **Cleanup**: None required

#### Test Case: Order Communication
- **Objective**: Verify notifications can be sent to customer and retailer
- **Preconditions**:
  - Order exists with contact information
- **Steps**:
  1. Navigate to order management page
  2. Select order for notification
  3. Choose notification recipients
  4. Send notification
- **Assertions**:
  - Notification is sent successfully
  - Recipients receive appropriate messages
  - Notification log is created
- **Cleanup**: Monitor notification delivery

## Database Considerations

### Test Data Setup
Each test suite requires specific database setup:

1. **Test Company**: Created with unique ID for isolation
2. **Test Admin User**: Created with appropriate permissions
3. **Test Customer User**: Created for customer-related operations
4. **Test Campaigns**: Created for receipt and order testing
5. **Test Retailers**: Created for receipt validation

### Data Isolation
- Each test uses isolated test data
- Company-specific data partitioning ensures no cross-contamination
- Global setup creates all required seed data
- Global teardown removes all test data

### Transaction Handling
- Database operations use transactions where appropriate
- Test data changes are tracked for cleanup
- Failed tests don't leave orphaned data
- Rollback capabilities for failed operations

## Edge Cases and Error Scenarios

### Network Failures
- API timeouts are handled gracefully
- Network interruptions don't break tests
- Retry mechanisms are tested
- Error messages are validated

### Validation Scenarios
- Required field validation
- Data format validation
- Business rule validation
- Permission-based access validation

### Concurrent Operations
- Multiple user scenarios
- Simultaneous status updates
- Race condition handling
- Data consistency checks

## Maintenance Procedures

### Regular Updates
1. Review test coverage monthly
2. Update page objects when UI changes
3. Refresh test data regularly
4. Monitor test execution performance

### Adding New Test Cases
1. Follow naming conventions
2. Include proper documentation
3. Add to appropriate test suite
4. Update this specification document

### Test Data Management
1. Clean up test data after execution
2. Monitor database growth
3. Refresh seed data periodically
4. Validate data integrity

This specification serves as the definitive guide for understanding and maintaining the Playwright test suite. All test implementations should follow these specifications to ensure consistency and reliability.