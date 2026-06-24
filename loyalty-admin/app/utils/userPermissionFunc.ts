import { UserPermissionNames } from '~/consts/permissions';

export const hasPermission = (permissions: string[], requiredPermission: string) => {
  if (permissions && permissions.length) {
    return permissions.includes(requiredPermission);
  }
};

export const hasReceiptPermissions = (permissions: string[]): string[] => {
  if (!permissions || !permissions.length) return [];

  const permissionArr: string[] = [];

  permissions.forEach(per => {
    if (per === UserPermissionNames.CAN_APPROVE_RECEIPTS) {
      permissionArr.unshift('Approve'); // Insert 'Approve' at the beginning
    } else if (per === UserPermissionNames.CAN_REJECT_RECEIPTS) {
      permissionArr.push('Reject');
    } else if (per === UserPermissionNames.CAN_ISSUE_RECEIPTS) {
      permissionArr.push('Issue');
    } else if (per === UserPermissionNames.CAN_EDIT_RECEIPT_MOVETOPENDING) {
      permissionArr.push('MoveToPending');
    } else if (per === UserPermissionNames.CAN_EDIT_RECEIPT) {
      permissionArr.push('Edit');
    } else if (per === UserPermissionNames.CAN_EDIT_RECEIPT_DEACTIVATE) {
      permissionArr.push('Deactivate');
    } else if (per === UserPermissionNames.CAN_BYPASS_RECEIPTS) {
      permissionArr.push('Bypass');
    }
  });

  return permissionArr;
};

export const customerCareTabs = {
  walletHistory: 'Wallet History',
  rewardHistory: 'Reward History',
  loyalty: 'Loyalty',
  transactionHistory: 'Transactions History',
  scancodeHistory: 'Scan Code History',
};

export const hasCustomerCarePermissions = (permissions: string[]): string[] => {
  if (!permissions || !permissions.length) return [];

  const cusPermissionArr: string[] = [];

  permissions.forEach(per => {
    if (per === UserPermissionNames.CAN_VIEW_WALLET_HISTORY) {
      cusPermissionArr.push(customerCareTabs.walletHistory);
    } else if (per === UserPermissionNames.CAN_VIEW_REWARD_HISTORY) {
      cusPermissionArr.push(customerCareTabs.rewardHistory);
    } else if (per === UserPermissionNames.CAN_VIEW_LOYALTY) {
      cusPermissionArr.push(customerCareTabs.loyalty);
    } else if (per === UserPermissionNames.CAN_VIEW_TRANSACTION_HISTORY) {
      cusPermissionArr.push(customerCareTabs.transactionHistory);
    } else if (per === UserPermissionNames.CAN_VIEW_CUSTOMER_CARE_SCAN_CODE_HISTORY) {
      cusPermissionArr.push(customerCareTabs.scancodeHistory);
    }
  });

  return cusPermissionArr;
};

export const uniqueCodeTabs = {
  genList: 'Gen List',
  genSet: 'Gen Set',
  singleGen: 'Single Gen Page',
  multipleGen: 'Multiple Gen Page',
};

export const hasUniqueCodePermissions = (permissions: string[]): string[] => {
  if (!permissions || !permissions.length) return [];

  const cusPermissionArr: string[] = [];

  permissions.forEach(per => {
    if (per === UserPermissionNames.CAN_VIEW_GEN_LIST) {
      cusPermissionArr.unshift(uniqueCodeTabs.genList);
    } else if (per === UserPermissionNames.CAN_CREATE_GEN_SET) {
      cusPermissionArr.push(uniqueCodeTabs.genSet);
    } else if (per === UserPermissionNames.CAN_CREATE_SINGLE_GEN_BATCH) {
      cusPermissionArr.push(uniqueCodeTabs.singleGen);
    } else if (per === UserPermissionNames.CAN_CREATE_MULTIPLE_GEN_BATCH) {
      cusPermissionArr.push(uniqueCodeTabs.multipleGen);
    }
  });

  return cusPermissionArr;
};

export const permissionChecker = (permissions: string[], requiredPermission: string) => {
  if (permissions && permissions.length) {
    return permissions.includes(requiredPermission);
  }
  return false;
};
