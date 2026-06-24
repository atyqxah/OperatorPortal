export enum WebhookEventType {
  USER_SIGNUP = 'USER_SIGNUP',
  USER_UPLOAD_RECEIPT = 'USER_UPLOAD_RECEIPT',
  RECEIPT_APPROVED = 'RECEIPT_APPROVED',
  RECEIPT_REJECTED = 'RECEIPT_REJECTED',
  USER_EDIT_PROFILE = 'USER_EDIT_PROFILE',
  ORDER_PLACED = 'ORDER_PLACED',
  TIER_UPGRADED = 'TIER_UPGRADED',
  ADDRESS_CREATED = 'ADDRESS_CREATED',
}

export interface WebhookPayload {
  eventName: string;
  projectId: string;
  data: any;
  comUserId: string;
  companyId: string;
}
