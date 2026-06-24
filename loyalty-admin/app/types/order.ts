import { Address, CompanyUser, Order, OrderItem, ShopItem } from '@prisma/client';

export interface PosLajuTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope?: string;
}

export interface PosLajuTokenCache {
  token: string;
  expiresAt: number;
}

export interface FulfillmentConfig {
  mps: boolean;
  product_code: string;
  item_type: string;
  parcel: string;
  webhook: boolean;
  platform: string;
  pickup: {
    required: boolean;
    timeslot: {
      end_time: string;
      start_time: string;
    };
  };
  sender: {
    name: string;
    email: string;
    address: {
      area: string;
      city: string;
      state: string;
      country: string;
      address1: string;
      address2?: string;
      postcode: string;
      address_type: string;
    };
    phone_number: string;
  };
  reference: {
    merchant_order_number: string;
    merchant_reference_number: string;
  };
  return_info: {
    name: string;
    email: string;
    address: {
      area: string;
      city: string;
      state: string;
      country: string;
      address1: string;
      address2?: string;
      postcode: string;
      address_type: string;
    };
    phone_number: string;
  };
  service_level: string;
  account_number: string;
  subscription_code: string;
  added_services: { added_code: 'COD' | 'INS'; amount: string }[];
}

export interface OrderData {
  receiver: ReceiverData;
  parcel_details: ParcelData[];
}

export interface ReceiverData {
  name: string;
  phone_number: string;
  email: string;
  address: {
    address1: string;
    address2?: string;
    city: string;
    state: string;
    address_type: string;
    country: string;
    postcode: string;
  };
}

export interface ParcelData {
  weight: number;
  length: number;
  width: number;
  height: number;
  item_count: number;
  parcel_notes?: string;
  details: {
    item_description: string;
    quantity: number;
    value: number;
    hscode: string;
  }[];
}

export interface OrderWithRelations extends Partial<Order> {
  companyUser: Partial<CompanyUser>;
  orderItem: OrderItemWithRelations[];
  address: Partial<Address> | null;
}

export interface OrderItemWithRelations extends Partial<OrderItem> {
  shopItem: Partial<ShopItem>;
}

export type OrderEntry = {
  id: string;
  [key: string]: any;
};

export type GroupedOrder = OrderEntry & { children: OrderEntry[] };

export interface posLajuCreateOrderResponse {
  tracking_no: string;
  parcel: string;
  created_at: string;
  routing_code: string;
  tracking_url: string;
  consignment: {
    jpeg: string;
    pdf: string;
  };
  eta: string | null;
  pickup: boolean;
  insured: boolean;
  mps: boolean;
  estimated_cost: string; // or number if you parse it
  cod: boolean;
  total_weight: string; // or number if you parse it
  webhook: boolean;
}

export interface createOrderRequestBody {
  companyId: string;
  parentOrderId: string;
  childrenOrderIds?: string[];
  parcel_details: {
    weight: number;
    length: number;
    width: number;
    height: number;
    parcel_notes?: string;
  };
  isInsured?: boolean;
  insuranceAmount?: string;
  remark?: string;
}

export interface getItemDeliveryRequestBody {
  companyId: string;
  startAt?: Date;
  endAt?: Date;
  status?: string;
}
