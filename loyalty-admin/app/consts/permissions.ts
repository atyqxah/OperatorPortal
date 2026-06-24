/* eslint-disable no-unused-vars */
export enum UserPermissionNames {
  // sidebarLinks
  CAN_VIEW_CAMPAIGNS = 'can_view_campaigns',
  CAN_VIEW_CUSTOMER_CARE = 'can_view_customer_care',
  CAN_VIEW_SETTING = 'can_view_setting',
  CAN_VIEW_ITEM_DELIVERY = 'can_view_item_delivery',
  CAN_VIEW_REWARD_TRANSFER = 'can_view_reward_transfer',
  CAN_VIEW_CUSTOMER_REPORT = 'can_view_customer_report',
  CAN_VIEW_OTP_PAGE = 'can_view_otp_page',
  CAN_VIEW_RETAILER_MANAGEMENT = 'can_view_retailer_management',
  CAN_VIEW_FRAUD_REPORT = 'can_view_fraud_report',
  CAN_VIEW_AUTHENTICATION_MANAGEMENT = 'can_view_authentication_management',

  // campaigns
  CAN_EDIT_CAM_CONFIG_HH_DELETE = 'can_edit_cam_config_hh_delete',
  CAN_EDIT_CAM_CONFIG_HH_MULTIPLIER = 'can_edit_cam_config_hh_multiplier',
  CAN_EDIT_CAM_CONFIG_HH_ADD = 'can_edit_cam_config_hh_add',
  CAN_VIEW_CAMPAIGN_SETTING = 'can_view_campaign_setting',
  CAN_VIEW_CAMPAIGN_BTN_ = 'can_view_campaign_btn_',
  CAN_VIEW_CAMPAIGN_CARD_ = 'can_view_campaign_card_',

  // receipts
  CAN_ISSUE_RECEIPTS = 'can_issue_receipts',
  CAN_APPROVE_RECEIPTS = 'can_approve_receipts',
  CAN_REJECT_RECEIPTS = 'can_reject_receipts',
  CAN_EDIT_RECEIPT = 'can_edit_receipt',
  CAN_VIEW_PENDING_RECEIPTS = 'can_view_pending_receipts',
  CAN_VIEW_APPROVED_RECEIPTS = 'can_view_approved_receipts',
  CAN_VIEW_REJECTED_RECEIPTS = 'can_view_rejected_receipts',
  CAN_EDIT_RECEIPT_MOVETOPENDING = 'can_edit_receipt_moveToPending',
  CAN_EDIT_RECEIPT_DEACTIVATE = 'can_edit_receipt_deactivate',
  CAN_BYPASS_RECEIPTS = 'can_bypass_receipts',
  CAN_VIEW_ONLY_VALIDATION_ISSUE = 'can_view_only_validation_issue',
  CAN_VIEW_ONLY_VALIDATION_APPROVED = 'can_view_only_validation_approved',
  CAN_VIEW_ONLY_VALIDATION_PENDING = 'can_view_only_validation_pending',
  CAN_VIEW_ONLY_VALIDATION_REJECTED = 'can_view_only_validation_rejected',
  CAN_VIEW_VOUCHER_SUMMARY = 'can_view_voucher_summary',

  // customer care
  CAN_VIEW_WALLET_HISTORY = 'can_view_wallet_history',
  CAN_VIEW_REWARD_HISTORY = 'can_view_reward_history',
  CAN_VIEW_LOYALTY = 'can_view_loyalty',
  CAN_VIEW_TRANSACTION_HISTORY = 'can_view_transaction_history',
  CAN_VIEW_CUSTOMER_CARE_SCAN_CODE_HISTORY = 'can_view_customer_care_scan_code_history',
  CAN_REWARD_USER = 'can_reward_user',
  CAN_EDIT_USER_STATUS = 'can_edit_user_status',
  CAN_EDIT_USER_DETAILS = 'can_edit_user_details',

  // setting links
  // brands
  CAN_VIEW_BRANDS = 'can_view_brands',
  CAN_ADD_NEW_BRAND = 'can_add_new_brand',
  CAN_ADD_NEW_FORMAT = 'can_add_new_format',
  CAN_VIEW_BRAND_DETAILS = 'can_view_brand_details',

  // point shop
  CAN_VIEW_POINT_SHOP = 'can_view_point_shop',
  CAN_ADD_POINT_SHOP = 'can_add_point_shop',
  CAN_ADD_POINT_SHOP_CATEGORY = 'can_add_point_shop_category',
  CAN_EDIT_POINT_SHOP = 'can_edit_point_shop',

  // rewards instance / rewards
  CAN_VIEW_REWARDS = 'can_view_rewards',
  CAN_VIEW_REWARD_DETAILS = 'can_view_reward_details',
  CAN_ADD_NEW_REWARD = 'can_add_new_reward',
  CAN_ADD_NEW_INSTANCE = 'can_add_new_instance',
  CAN_ADD_DUMMY_REWARD_INSTANCE = 'can_add_dummy_reward_instance',
  CAN_EDIT_REWARD = 'can_edit_reward',
  CAN_VIEW_UNUSED_REWARD_INSTANCES = 'can_view_unused_reward_instances',
  CAN_EDIT_UNUSED_REWARD_INSTANCES = 'can_edit_unused_reward_instances',
  CAN_VIEW_VOUCHER_CODE = 'can_view_voucher_code',
  CAN_EDIT_VOUCHER = 'can_edit_voucher',

  //uc code generator
  CAN_VIEW_CODE_GENERATOR = 'can_view_code_generator',
  CAN_VIEW_GEN_LIST = 'can_view_gen_list',
  CAN_CREATE_GEN_SET = 'can_create_gen_set',
  CAN_CREATE_SINGLE_GEN_BATCH = 'can_create_single_gen_batch',
  CAN_CREATE_MULTIPLE_GEN_BATCH = 'can_create_multiple_gen_batch',

  // poslaju delivery
  CAN_EDIT_ITEM_DELIVERY = 'can_edit_item_delivery',
  CAN_VIEW_PENDING = 'can_view_pending',
  CAN_VIEW_PROCESSING = 'can_view_processing',
  CAN_VIEW_READY_FOR_PICK_UP = 'can_view_ready_for_pick_up',
  CAN_VIEW_PENDING_DELIVERY = 'can_view_pending_delivery',
  CAN_VIEW_DELIVERED = 'can_view_delivered',
  CAN_VIEW_ISSUES = 'can_view_issues',
  CAN_VIEW_CANCELLED = 'can_view_cancelled',
  CAN_EDIT_PENDING = 'can_edit_pending',
  CAN_EDIT_PROCESSING = 'can_edit_processing',
  CAN_EDIT_READY_FOR_PICK_UP = 'can_edit_ready_for_pick_up',
  CAN_EDIT_ISSUES = 'can_edit_issues',

  // rewards transfer
  CAN_EDIT_REWARD_TRANSFER = 'can_edit_reward_transfer',

  // retailers
  CAN_VIEW_RETAILERS = 'can_view_retailers',
  CAN_EDIT_RETAILER = 'can_edit_retailer',
  CAN_ADD_RETAILER_USER = 'can_add_retailer_user',
  CAN_ADD_RETAILER = 'can_add_retailer',

  // customer fraud detection
  CAN_VIEW_FRAUD_DETAILS = 'can_view_fraud_details',
  CAN_EDIT_FRAUD_REPORT = 'can_edit_fraud_report',
}

export enum FraudUserPermissionNames {
  // sidebarLinks
  CAN_VIEW_FRAUD_REPORT = 'can_view_fraud_report',

  // user
  CAN_EDIT_USER_STATUS = 'can_edit_user_status',

  // customer fraud detection
  CAN_VIEW_FRAUD_DETAILS = 'can_view_fraud_details',
  CAN_EDIT_FRAUD_REPORT = 'can_edit_fraud_report',
}

export const sidebarAndSubLinks = [
  {
    [UserPermissionNames.CAN_VIEW_CAMPAIGNS]: 'Campaigns',
    path: 'campaign/select?type=RECEIPT',
    order: 1,
  },
  {
    [UserPermissionNames.CAN_VIEW_CUSTOMER_CARE]: 'Customer Care',
    path: 'customers',
    order: 2,
  },
  {
    [UserPermissionNames.CAN_VIEW_BRANDS]: 'Brands',
    path: 'settings/brands',
  },
  {
    [UserPermissionNames.CAN_VIEW_POINT_SHOP]: 'Point Shop',
    path: 'settings/pointshop?status=all',
  },
  {
    [UserPermissionNames.CAN_VIEW_REWARDS]: 'Rewards',
    path: 'settings/rewards?status=all',
  },
  {
    [UserPermissionNames.CAN_VIEW_CODE_GENERATOR]: 'Code Generator',
    path: 'settings/code/generator?tab=Gen List',
  },

  {
    [UserPermissionNames.CAN_VIEW_ITEM_DELIVERY]: 'Poslaju Delivery',
    path: 'item/delivery/management',
  },
  {
    [UserPermissionNames.CAN_VIEW_ITEM_DELIVERY]: 'Manual Delivery',
    path: 'item/delivery/manual',
  },
  {
    [UserPermissionNames.CAN_VIEW_REWARD_TRANSFER]: 'Rewards Transfer',
    path: 'rewards/transfer?type=RECEIPT',
    order: 4,
  },
  {
    [UserPermissionNames.CAN_VIEW_CUSTOMER_REPORT]: 'Customer Report',
    path: 'customer/report',
    order: 5,
  },
  {
    [UserPermissionNames.CAN_VIEW_OTP_PAGE]: 'OTP Page',
    path: 'token/management',
    order: 6,
  },
  {
    [UserPermissionNames.CAN_VIEW_RETAILER_MANAGEMENT]: 'Retailer',
    path: 'retailer',
    order: 7,
  },
  {
    [UserPermissionNames.CAN_VIEW_FRAUD_REPORT]: 'Fraud Report',
    path: 'customers/fraud-detections',
    order: 8,
  },
];
