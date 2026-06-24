# Bypass Receipt Functionality & Permissions

## Overview
This feature introduces the ability for authorized users to bypass receipt duplication validation in the admin panel. It is designed to improve operational flexibility when handling duplicate receipts that are legitimate and should be approved.

---

## Features
- **Bypass Button & Modal**: When a duplicate receipt is detected, users with the correct permission see a modal with details and a "Bypass" option.
- **Permission Control**: Only users with the `CAN_BYPASS_RECEIPTS` permission can bypass receipt validation.
- **Audit Trail**: Bypass actions are logged with a remark (e.g., `Bypass by <userId>`) for traceability.
- **Enhanced UI/UX**: The modal displays campaign, amount, date, and user info in a clear, styled format.

---

## How It Works
1. **Duplicate Detection**: When a receipt is submitted, the backend checks for duplicates (same amount, date, retailer, etc.).
2. **Bypass Modal**: If a duplicate is found and the user has permission, a modal appears with details and a "Bypass" button.
3. **Bypass Action**: On bypass, a remark is added to the receipt/campaign entry, and validation is skipped for this receipt.
4. **Permissions**: The `CAN_BYPASS_RECEIPTS` permission is required to see and use the bypass option.

---

## Backend Changes
- **ReceiptService**: Checks for remarks starting with `Bypass by` to skip duplicate validation.
- **Permissions Enum**: Added `CAN_BYPASS_RECEIPTS`.
- **Duplicate Response**: Returns duplicate receipt details for UI display.

---

## Frontend Changes
- **Modal Design**: Uses Ant Design components for a clear, modern look.
- **Bypass Button**: Only shown if user has permission.
- **Remark Handling**: Adds a `Bypass by <userId>` remark when bypassing.
- **Activity Logging**: Logs bypass actions for audit.

---

## Example Modal
```
Receipt Duplication Detected
Duplicated receipt detected in [Campaign Name]
Amount: [Amount]
Receipt Date: [Date]
User (Email/Name): [Email/Phone]

Do you want to bypass this receipt?
```

---

## Permissions
- Add `CAN_BYPASS_RECEIPTS` to the user's role to enable this feature.

---

## Audit & Traceability
- All bypass actions are logged with user and context info.
- Remarks are stored for each bypassed receipt for future reference.

---

## Related Files
- `app/components/ReceiptModalComponent.jsx`
- `app/services/ReceiptService.js`
- `app/consts/permissions.ts`
- `app/utils/userPermissionFunc.ts`

---

## Contact
For questions or issues, contact the development team.
