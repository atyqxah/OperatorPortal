import React from 'react';

import { Button } from 'antd';
import { saveAs } from 'file-saver';
import moment from 'moment';
import type { Moment } from 'moment';
import Papa from 'papaparse';

import ApiService from '../services/ApiService';

interface Tier {
  id?: string;
  name?: string;
  level?: number;
  multiplier?: number;
}

interface TierHistoryRecord {
  key: string | number;
  createdAt: string;
  tier?: Tier;
  prevTier?: Tier;
  action: string;
}

interface CompanyUser {
  id?: string;
  name?: string;
  phone?: string;
  registerSource?: {
    channel?: string;
  };
}

interface Retailer {
  id?: string;
  name?: string;
  storeType?: string;
  storeCode?: string;
  address?: string;
  state?: string;
  channel?: string;
}

// For receipt
interface Receipt {
  id: string;
  receiptDate?: string | Date;
  invoiceNo?: string;
  imageKey?: string;
  items?: ReceiptItem[];
  amount?: number;
  remark?: string;
  reason?: string;
  status?: string;
  isPromo?: boolean;
}

// For reward
interface Reward {
  id: string;
  name?: string;
  rewardValue?: number;
  voucherType?: string;
  type?: string;
}

// For campaign entry
interface CampaignEntry {
  id: string;
  campaignId: string;
  selectedRewardIds: string[];
  companyUser: CompanyUser;
  retailer?: Retailer;
  receipts: Receipt[];
  approvedAt?: string | Date;
  createdAt: string | Date;
  voucherCode?: string;
  channels?: string[];
}

// For receipt data
interface ReceiptData {
  campaignEntryId: string;
  campaignId: string;
  id: string;
  name: string;
  phone: string;
  channel?: string;
  storeType: string;
  storeCode: string;
  storeName: string;
  address: string;
  state: string;
  receiptDate: string;
  uploadDate: string;
  approvedAt: string;
  invoiceNo?: string;
  imageUrl?: string;
  items: number | any[];
  skuDataList: ReceiptItem[];
  voucherAmount?: number;
  voucherType?: string;
  totalReceiptAmount?: number;
  remark?: string;
  additionalData?: any;
  reason?: string;
  status?: string;
  voucherCode?: string;
  channelNames: string[];
  isPromo?: boolean;
  type?: string;
}

export const generateUniqueCode = (minLength: number = 4): string => {
  const length = Math.floor(Math.random() * (8 - minLength + 1)) + minLength; // Generate a random length between minLength and 8
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let code = '';

  for (let i = 0; i < length; i++) {
    code += characters.charAt(Math.floor(Math.random() * characters.length));
  }

  return code;
};

export const getNewId = (): string => (Math.random() * 1000000).toFixed(0);

export interface JsonValue {
  value: string | number | boolean;
}

export const convertJsonValue = (value: string): string | number | boolean => {
  return value === 'true'
    ? true
    : value === 'false'
      ? false
      : isNaN(Number(value))
        ? value
        : Number(value);
};

export interface IdentifiableObject {
  id: string | number;
}

export const arrayReplaceById = <T extends IdentifiableObject>(
  _list: T[] = [],
  _newData: T
): T[] => [..._list].map(prev => (prev.id === _newData.id ? _newData : prev));

export interface Identifiable {
  id: string | number;
}

export const arrayRemoveById = <T extends Identifiable>(
  _list: T[] = [],
  _id: string | number
): T[] => [..._list].filter(prev => prev.id !== _id);

export interface RangePreset {
  label: string;
  value: [Moment, Moment];
}

export const rangePresets: RangePreset[] = [
  {
    label: 'Today',
    value: [moment(), moment()],
  },
  {
    label: 'Yesterday',
    value: [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
  },
  {
    label: 'Last 7 Days',
    value: [moment().subtract(6, 'days'), moment()],
  },
  {
    label: 'Last 30 Days',
    value: [moment().subtract(29, 'days'), moment()],
  },
  {
    label: 'This Month',
    value: [moment().startOf('month'), moment().endOf('month')],
  },
  {
    label: 'Last Month',
    value: [
      moment().subtract(1, 'month').startOf('month'),
      moment().subtract(1, 'month').endOf('month'),
    ],
  },
];

export interface Filterable {
  [key: string]: any;
}

export function filterByValue<T extends Filterable>(array: T[], value: string): T[] {
  return array.filter(data => {
    return JSON.stringify(data).toLowerCase().indexOf(value.toLowerCase()) !== -1;
  });
}

export interface SorterParams {
  key: string;
  type?: string;
}

export const sorterFunc = <T extends Record<string, any>>(
  a: T,
  b: T,
  each: SorterParams
): number | undefined => {
  if (!a[each.key]) return undefined;
  if (each.type === 'date') {
    return new Date(a[each.key]).getTime() - new Date(b[each.key]).getTime();
  } else if (/^-?\d*\.?\d+$/.test(a[each.key])) {
    return Number(a[each.key]) - Number(b[each.key]);
  } else {
    return a[each.key] ? a[each.key].localeCompare(b[each.key]) : 0;
  }
};

export async function downloadImage(urlData: string, type?: string): Promise<void> {
  const today = new Date().getMinutes();
  const image = await fetch(urlData);
  const imageBlog = await image.blob();
  const imageURL = URL.createObjectURL(imageBlog);

  const link = document.createElement('a');
  link.href = imageURL;
  link.setAttribute('crossorigin', '*');

  link.download = type ? type : `photo-${today}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export const rejectReasons: string[] = [
  'Contest Requirement - missing the required hashtag',
  'Contest Requirement - not tagging a friend as required',
  'Receipt Photo Issue - uploading the same receipt more than once',
  "Receipt Photo Issue - a blurry photo – we can't read the receipt clearly",
  'Receipt Photo Issue - the receipt being too wrinkled to read properly',
  "Receipt Photo Issue - an image that doesn't look like a valid receipt",
  'Receipt Photo Issue - combining multiple receipts in one image – please send them separately',
  "Receipt Photo Issue - submitting a handwritten receipt, which isn't accepted",
  'Receipt Photo Issue - uploading the same product image more than once',
  "Receipt Photo Issue - submitting a product image (Physical), which isn't accepted",
  'Missing Receipt Info - missing the store name',
  'Missing Receipt Info - missing the purchase date',
  'Missing Receipt Info - missing the invoice or receipt number',
  'Missing Receipt Info - not showing the total purchase amount',
  'Incomplete Info - incomplete personal information',
  "Invalid Purchase - a product that isn't included in the campaign",
  "Invalid Purchase - a purchase that didn't meet the minimum spending amount required",
  'Campaign Period Issue - a receipt dated outside the campaign period',
  'Campaign Period Issue - redeeming outside the campaign period',
  "Store Eligibility - buying from a store that's not participating in the campaign",
  'Receipt Content Issue - the rebate or offer not being shown on the receipt',
  'Redemption Limit - reaching the maximum number of redemptions allowed',
  'Redemption Limit - all rewards for the campaign already being fully redeemed',
  'Eligibility - not being a Malaysian citizen',
  'Eligibility - not meeting the minimum age required to join the campaign',
  'Invalid receipt – must be submitted within 7 days from receipt date',
  'Invalid receipt – must be submitted within 60 days from receipt date',
  'Eligibility - mismatch identified between user input and image provided.',
  'Eligibility - mismatch / missing required product image',
];

export interface StatusItem {
  label: string;
  value: string;
}

export const receiptStatus: StatusItem[] = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'COMPLETED' },
  { label: 'Rejected', value: 'CANCELLED' },
  { label: 'Issue', value: 'IN_REVIEW' },
];

export const deliveryStatus: StatusItem[] = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Delivered', value: 'DELIVERED' },
];

export const itemDeliveryStatus: StatusItem[] = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Processing', value: 'PROCESSING' },
  { label: 'Ready for Pickup', value: 'READY_FOR_PICKUP' },
  { label: 'Pending Delivery', value: 'PENDING_DELIVERY' },
  { label: 'Delivered', value: 'COMPLETED' },
  { label: 'Issue', value: 'IN_REVIEW' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

export const manualDeliveryStatus: StatusItem[] = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Processing', value: 'PROCESSING' },
  { label: 'Delivered', value: 'COMPLETED' },
];

export const statusHash: Record<string, string> = {
  Approve: 'APPROVED',
  Reject: 'REJECTED',
  Pending: 'PENDING',
  Processing: 'PROCESSING',
  Issue: 'IN_REVIEW',
};

export interface StateItem {
  label: string;
  value: string;
}

export const statesArr: StateItem[] = [
  {
    label: 'Johor',
    value: 'Johor',
  },
  {
    label: 'Kedah',
    value: 'Kedah',
  },
  {
    label: 'Kelantan',
    value: 'Kelantan',
  },
  {
    label: 'Kuala Lumpur',
    value: 'Kuala Lumpur',
  },
  {
    label: 'Labuan',
    value: 'Labuan',
  },
  {
    label: 'Melaka',
    value: 'Melaka',
  },
  {
    label: 'Negeri Sembilan',
    value: 'Negeri Sembilan',
  },
  {
    label: 'Pahang',
    value: 'Pahang',
  },
  {
    label: 'Penang',
    value: 'Penang',
  },
  {
    label: 'Perak',
    value: 'Perak',
  },
  {
    label: 'Perlis',
    value: 'Perlis',
  },
  {
    label: 'Putrajaya',
    value: 'Putrajaya',
  },
  {
    label: 'Sabah',
    value: 'Sabah',
  },
  {
    label: 'Sarawak',
    value: 'Sarawak',
  },
  {
    label: 'Selangor',
    value: 'Selangor',
  },
  {
    label: 'Terengganu',
    value: 'Terengganu',
  },
];

export const colorRender = (): string[] => [
  'blue',
  'yellow',
  'green',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
  'blue',
  'green',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
  'yellow',
  'blue',
  'green',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
  'yellow',
  'blue',
  'green',
  'yellow',
  'blue',
  'green',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
  'yellow',
  'blue',
  'green',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
  'yellow',
  'blue',
  'green',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
  'yellow',
  'blue',
  'green',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
  'yellow',
  'blue',
  'green',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
  'yellow',
  'blue',
  'green',
  'orange',
  'red',
  'purple',
  'teal',
  'pink',
  'brown',
  'gray',
];

export interface SkuData {
  id: string | number;
  name: string;
}

export interface ReceiptItem {
  skuId: string;
  quantity: number;
  price: number;
}

export interface CalculateApproveReceiptParams {
  status: string;
  items?: ReceiptItem[];
  [key: string]: any;
}

export interface CurrentReceipt {
  id: string | number;
  campaignEntryId: string | number;
  campaignId: string | number;
  companyId: string | number;
  comUserId: string | number;
}

export interface CalculateApproveReceiptResult {
  success: boolean;
  message?: string;
  [key: string]: any;
}

export const calculateApproveReceipt = (
  values: CalculateApproveReceiptParams,
  status: string,
  currentReceipt: CurrentReceipt,
  skuData: SkuData[]
): CalculateApproveReceiptResult => {
  let totalAmount = 0;
  let totalSkuQty = 0;
  let skuError = 0;

  const updatedData = { ...values };
  updatedData.status = statusHash[status];
  updatedData.id = currentReceipt.id;
  updatedData.campaignEntryId = currentReceipt.campaignEntryId;
  updatedData.campaignId = currentReceipt.campaignId;
  updatedData.companyId = currentReceipt.companyId;
  updatedData.comUserId = currentReceipt.comUserId;
  updatedData.items = updatedData.items?.map(item => {
    // this skuId is the label name, not the id: a little trick for display in antd input only

    totalAmount += Number(item.price) * Number(item.quantity);
    totalSkuQty += Number(item.quantity);

    const skuD = skuData.find(
      each => each.name.toLowerCase() === item.skuId.toLowerCase()
    );

    if (!skuD) {
      skuError += 1;
    }

    return {
      skuName: item.skuId,
      skuId: skuD?.id?.toString() || item.skuId,
      quantity: item.quantity,
      price: item.price,
      id: skuD && skuD.id,
    };
  });
  updatedData.totalReceiptAmount = totalAmount;
  updatedData.totalSkuQty = totalSkuQty;

  if (skuError > 0) {
    skuError = 0;
    return { success: false, message: 'SKU not found' };
  }

  return { ...updatedData, success: true } as CalculateApproveReceiptResult;
};
export interface TableHeader {
  width?: number;
  title: string;
  key: string;
  dataIndex: string;
  type?: string;
  render?: (text: any, record: any, index: number) => React.ReactNode;
}
export const transactionHeaders = ({
  onViewAdditional,
}: {
  onViewAdditional: (args: { additionalData: any; remark: any }) => void;
}) => [
  {
    width: 100,
    title: 'Name',
    key: 'name',
    dataIndex: 'name',
  },
  {
    width: 100,
    title: 'Phone Number',
    key: 'phone',
    dataIndex: 'phone',
  },

  {
    width: 100,
    title: 'Store Channel',
    key: 'channel',
    dataIndex: 'channel',
  },
  {
    width: 100,
    title: 'Store Type',
    key: 'storeType',
    dataIndex: 'storeType',
  },
  {
    width: 100,
    title: 'Store Code',
    key: 'storeCode',
    dataIndex: 'storeCode',
  },
  {
    width: 100,
    title: 'Store Name',
    key: 'storeName',
    dataIndex: 'storeName',
  },
  {
    width: 100,
    title: 'State',
    key: 'state',
    dataIndex: 'state',
  },

  {
    width: 100,
    title: 'Status',
    key: 'status',
    dataIndex: 'status',
  },
  {
    width: 100,
    title: 'Action',
    key: 'action',
    dataIndex: 'action',
  },
  {
    width: 100,
    type: 'date',
    title: 'Receipt Date',
    key: 'receiptDate',
    dataIndex: 'receiptDate',
  },
  {
    width: 100,
    type: 'date',
    title: 'Upload Date',
    key: 'uploadDate',
    dataIndex: 'uploadDate',
  },
  {
    width: 100,
    type: 'date',
    title: 'Approved Date',
    key: 'approvedAt',
    dataIndex: 'approvedAt',
  },
  {
    width: 100,
    title: 'Receipt Number',
    key: 'invoiceNo',
    dataIndex: 'invoiceNo',
  },
  {
    width: 100,
    title: 'Total Purchase Amount (RM)',
    key: 'totalReceiptAmount',
    dataIndex: 'totalReceiptAmount',
  },
  {
    width: 100,
    title: 'Total Purchased Units',
    key: 'items',
    dataIndex: 'items',
  },
  {
    width: 100,
    title: 'Rejected reason',
    key: 'reason',
    dataIndex: 'reason',
  },
  {
    width: 100,
    title: 'Voucher Type',
    key: 'voucherType',
    dataIndex: 'voucherType',
  },
  {
    width: 100,
    title: 'Voucher Amount',
    key: 'voucherAmount',
    dataIndex: 'voucherAmount',
  },
  {
    width: 100,
    title: 'Voucher Code',
    key: 'voucherCode',
    dataIndex: 'voucherCode',
  },
  {
    width: 100,
    title: 'Open AI Remark',
    key: 'additionalData',
    dataIndex: 'additionalData',
    render: (data: any, record: any) => {
      return React.createElement(
        Button,
        {
          type: 'link',
          onClick: () =>
            onViewAdditional({
              additionalData: record.additionalData,
              remark: record.remark,
            }),
        },
        'View'
      );
    },
  },
];

export const transactionHeadersWithoutAction: TableHeader[] = [
  {
    width: 100,
    title: 'Name',
    key: 'name',
    dataIndex: 'name',
  },
  {
    width: 100,
    title: 'Phone Number',
    key: 'phone',
    dataIndex: 'phone',
  },

  {
    width: 100,
    title: 'Store Channel',
    key: 'channel',
    dataIndex: 'channel',
  },
  {
    width: 100,
    title: 'Store Type',
    key: 'storeType',
    dataIndex: 'storeType',
  },
  {
    width: 100,
    title: 'Store Code',
    key: 'storeCode',
    dataIndex: 'storeCode',
  },
  {
    width: 100,
    title: 'Store Name',
    key: 'storeName',
    dataIndex: 'storeName',
  },
  {
    width: 100,
    title: 'State',
    key: 'state',
    dataIndex: 'state',
  },

  {
    width: 100,
    title: 'Status',
    key: 'status',
    dataIndex: 'status',
  },
  {
    width: 100,
    type: 'date',
    title: 'Receipt Date',
    key: 'receiptDate',
    dataIndex: 'receiptDate',
  },
  {
    width: 100,
    type: 'date',
    title: 'Upload Date',
    key: 'uploadDate',
    dataIndex: 'uploadDate',
  },
  {
    width: 100,
    type: 'date',
    title: 'Approved Date',
    key: 'approvedAt',
    dataIndex: 'approvedAt',
  },
  {
    width: 100,
    title: 'Receipt Number',
    key: 'invoiceNo',
    dataIndex: 'invoiceNo',
  },
  {
    width: 100,
    title: 'Total Purchase Amount (RM)',
    key: 'totalReceiptAmount',
    dataIndex: 'totalReceiptAmount',
  },
  {
    width: 100,
    title: 'Total Purchased Units',
    key: 'items',
    dataIndex: 'items',
  },
  {
    width: 100,
    title: 'Rejected reason',
    key: 'reason',
    dataIndex: 'reason',
  },
  {
    width: 100,
    title: 'Voucher Type',
    key: 'voucherType',
    dataIndex: 'voucherType',
  },
  {
    width: 100,
    title: 'Voucher Amount',
    key: 'voucherAmount',
    dataIndex: 'voucherAmount',
  },
  {
    width: 100,
    title: 'Voucher Code',
    key: 'voucherCode',
    dataIndex: 'voucherCode',
  },
];

export const voucherSummaryHeaders: TableHeader[] = [
  {
    width: 100,
    title: 'Voucher Type',
    key: 'type',
    dataIndex: 'type',
  },
  {
    width: 100,
    title: 'Allocation',
    key: 'allocation',
    dataIndex: 'allocation',
  },
  {
    width: 100,
    title: 'Total',
    key: 'total',
    dataIndex: 'total',
  },
  {
    width: 100,
    title: 'Reserved',
    key: 'reserved',
    dataIndex: 'reserved',
  },
  {
    width: 100,
    title: 'Used',
    key: 'used',
    dataIndex: 'used',
  },
  {
    width: 100,
    title: 'Remaining',
    key: 'remaining',
    dataIndex: 'remaining',
  },
];

export const receiptsSummaryHeaders: TableHeader[] = [
  {
    title: 'Total Receipts Pending',
    key: 'totalPending',
    dataIndex: 'totalPending',
  },
  {
    title: 'Total Receipts Approved',
    key: 'totalApproved',
    dataIndex: 'totalApproved',
  },
  {
    title: 'Total Receipts Rejected',
    key: 'totalRejected',
    dataIndex: 'totalRejected',
  },
  {
    title: 'Total Receipts Issue',
    key: 'totalIssue',
    dataIndex: 'totalIssue',
  },
];

export interface Utils {
  book_new: () => any;
  json_to_sheet: (data: any[]) => any;
  sheet_add_aoa: (sheet: any, headers: any[][]) => void;
  book_append_sheet: (book: any, sheet: any, name: string) => void;
}

export interface WriteFile {
  (book: any, fileName: string): void;
}

export const excelExport = (
  fileName: string,
  data: Record<string, any>[],
  headers: any[][],
  actualHeaders: TableHeader[]
): Promise<void> => {
  console.log('Exporting to Excel:', fileName);
  return new Promise((resolve, reject) => {
    try {
      // Process data immediately - no artificial delay
      const mappedData = data.map(item => {
        const mappedItem: Record<string, any> = {};
        actualHeaders.forEach(header => {
          if (header.dataIndex === 'action') return;
          mappedItem[header.dataIndex] = item[header.dataIndex];
        });
        return mappedItem;
      });

      const csvHeaders = actualHeaders
        .filter(
          header => header.dataIndex !== 'action' && header.dataIndex !== 'additionalData'
        )
        .map(header => header.title);
      const csvRows = mappedData.map(row =>
        actualHeaders
          .filter(
            header =>
              header.dataIndex !== 'action' && header.dataIndex !== 'additionalData'
          )
          .map(header => row[header.dataIndex] ?? '')
      );

      const csvString = Papa.unparse({
        fields: csvHeaders,
        data: csvRows,
      });

      // Create blob and use FileSaver.js for reliable download
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const fileName_with_date = `${fileName}_${new Date().toLocaleDateString('en-CA')}.csv`;

      // Use FileSaver.js which handles browser compatibility and provides better download experience
      saveAs(blob, fileName_with_date);

      // Resolve after a short delay to ensure download has started
      setTimeout(() => {
        resolve();
      }, 300);
    } catch (error) {
      reject(error);
    }
  });
};

export const headersDelivery: TableHeader[] = [
  {
    title: 'Name',
    key: 'name',
    dataIndex: 'name',
  },
  {
    title: 'Phone Number',
    key: 'phone',
    dataIndex: 'phone',
  },

  {
    title: 'Store Channel',
    key: 'channel',
    dataIndex: 'channel',
  },
  {
    title: 'Status',
    key: 'status',
    dataIndex: 'status',
  },

  {
    title: 'E-voucher Amount',
    key: 'rewardValue',
    dataIndex: 'rewardValue',
  },

  {
    title: 'Action',
    key: 'action',
    dataIndex: 'action',
  },

  {
    type: 'date',
    title: 'Receipt Date',
    key: 'receiptDate',
    dataIndex: 'receiptDate',
  },
  {
    type: 'date',
    title: 'Upload Date',
    key: 'uploadDate',
    dataIndex: 'uploadDate',
  },
  {
    type: 'date',
    title: 'Delivered Date',
    key: 'deliveredAt',
    dataIndex: 'deliveredAt',
  },
  {
    title: 'Spay/Boost Name',
    key: 'spayName',
    dataIndex: 'spayName',
  },
  {
    title: 'Spay/Boost Phone Number',
    key: 'spayPhone',
    dataIndex: 'spayPhone',
  },

  {
    title: 'Spay/Boost User Name',
    key: 'spayUserName',
    dataIndex: 'spayUserName',
  },
  {
    title: 'Spay/Boost ID',
    key: 'spayIdentificationNumber',
    dataIndex: 'spayIdentificationNumber',
  },
  {
    title: 'Campaign Name',
    key: 'campaignName',
    dataIndex: 'campaignName',
  },
  {
    title: 'Voucher Type',
    key: 'voucherType',
    dataIndex: 'voucherType',
  },
  {
    title: 'Reward Name',
    key: 'rewardName',
    dataIndex: 'rewardName',
  },
];

export const languageArr: string[] = ['EN', 'BM', 'ZH', 'VI'];
export const currency: string[] = ['WALLET', 'MYR', 'SGD', 'VND'];

export interface StatusOption {
  key: boolean;
  label: string;
}

export const status: StatusOption[] = [
  {
    key: true,
    label: 'Active',
  },
  {
    key: false,
    label: 'Inactive',
  },
];

export interface GetReceiptImageResult {
  success: boolean;
  imageObject?: any;
  message?: string;
}

export const getReceiptImage = async (
  imageUrl: string
): Promise<GetReceiptImageResult | undefined> => {
  if (!imageUrl) return undefined;

  try {
    const imageObject = await ApiService.patch(`/api/receipt`, {
      imageKey: imageUrl,
    });

    return { success: true, imageObject };
  } catch (error: any) {
    if (error.message) {
      return { success: false, message: 'Failed to fetch image' };
    }
    return { success: false, message: 'Unknown error' };
  }
};

export const headersItemsDelivery: TableHeader[] = [
  {
    width: 120,
    title: 'User Name',
    key: 'companyUser',
    dataIndex: 'companyUser',
  },
  {
    width: 100,
    title: 'Phone Number',
    key: 'phone',
    dataIndex: 'phone',
  },
  {
    width: 100,
    title: 'Email',
    key: 'email',
    dataIndex: 'email',
  },
  {
    width: 120,
    title: 'Recipient Name',
    key: 'recipientName',
    dataIndex: 'recipientName',
  },
  {
    width: 100,
    title: 'Recipient Phone Number',
    key: 'recipientPhone',
    dataIndex: 'recipientPhone',
  },
  {
    width: 200,
    title: 'Recipient Address',
    key: 'address',
    dataIndex: 'address',
    render: (address: any) => {
      if (!address) return '';
      const { line1 = '', line2 = '', city = '', postcode = '', state = '' } = address;
      let parts = [];
      if (line1) parts.push(line1 + ',');
      if (line2) parts.push(line2 + ',');
      if (postcode) parts.push(postcode);
      if (city) parts.push(city + ',');
      if (state) parts.push(state);
      let result = parts.join(' ');
      return result;
    },
  },
  {
    width: 100,
    title: 'Status',
    key: 'status',
    dataIndex: 'status',
  },
  {
    width: 100,
    title: 'Items',
    key: 'items',
    dataIndex: 'items',
  },
  {
    width: 100,
    title: 'Total Amount (RM)',
    key: 'total',
    dataIndex: 'total',
  },
  {
    width: 100,
    title: 'Estimated Shipping Fee (RM)',
    key: 'shipping',
    dataIndex: 'shipping',
  },
  {
    width: 100,
    title: 'Order Date',
    key: 'createdAt',
    dataIndex: 'createdAt',
  },
  {
    width: 100,
    title: 'isShipped?',
    key: 'isShipped',
    dataIndex: 'isShipped',
  },
  {
    width: 100,
    title: 'Remark',
    key: 'remark',
    dataIndex: 'remark',
  },
  {
    width: 100,
    title: 'Tracking Number',
    key: 'trackingCode',
    dataIndex: 'trackingCode',
  },
  {
    width: 100,
    title: 'Shipping URL',
    key: 'shippingUrl',
    dataIndex: 'shippingUrl',
  },
  {
    width: 100,
    title: 'Delivered Date',
    key: 'deliveredAt',
    dataIndex: 'deliveredAt',
  },
  {
    width: 100,
    type: 'date',
    title: 'Last Modified',
    key: 'modifiedAt',
    dataIndex: 'modifiedAt',
  },
  {
    width: 100,
    title: 'Last Modified By',
    key: 'modifiedBy',
    dataIndex: 'modifiedBy',
  },
  {
    width: 100,
    title: 'Actions',
    key: 'action',
    dataIndex: 'action',
  },
];

export const customerReportHeaders: TableHeader[] = [
  {
    width: 100,
    title: 'User Name',
    key: 'name',
    dataIndex: 'name',
  },
  {
    width: 100,
    title: 'Phone Number',
    key: 'phone',
    dataIndex: 'phone',
  },
  {
    width: 100,
    title: 'Member Code',
    key: 'member_code',
    dataIndex: 'member_code',
  },
  {
    width: 100,
    title: 'Last tier upgrade date',
    key: 'last_tier_upgrade_date',
    dataIndex: 'last_tier_upgrade_date',
  },
  {
    width: 100,
    title: 'Created Date',
    key: 'created_at',
    dataIndex: 'created_at',
  },
  {
    width: 100,
    title: 'Token Collected',
    key: 'token_collected',
    dataIndex: 'token_collected',
  },
  {
    width: 100,
    title: 'Token Used',
    key: 'token_used',
    dataIndex: 'token_used',
  },
  {
    width: 100,
    title: 'Balance Token',
    key: 'balance_token',
    dataIndex: 'balance_token',
  },
  {
    width: 100,
    title: 'Total Kiks',
    key: 'total_kiks',
    dataIndex: 'total_kiks',
  },

  {
    width: 100,
    title: 'Used Kiks',
    key: 'used_kiks',
    dataIndex: 'used_kiks',
  },
  {
    width: 100,
    title: 'Balance Kiks',
    key: 'balance_kiks',
    dataIndex: 'balance_kiks',
  },
];

export const renderHumanReadableDate = (date: string | number | Date): string => {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  });
};

export interface TableColumn {
  dataIndex: string;
  title: string;
  width?: string;
  render?: (text: any, record: any, index: number) => React.ReactNode;
}

export const walletHistoryColumns: TableColumn[] = [
  // run no.
  {
    dataIndex: 'key',
    title: 'No.',
    width: '5%',
  },
  {
    dataIndex: 'type',
    title: 'Type',
    width: '5%',
  },
  {
    dataIndex: 'value',
    title: 'Points',
    width: '5%',
    render: (text, record, index) =>
      record?.operation
        ? record?.operation === 'CREDIT'
          ? `+${text}`
          : `-${text}`
        : 'N/A',
  },
  { dataIndex: 'operation', title: 'Operation', width: '5%' },
  { dataIndex: 'description', title: 'Description', width: '5%' },
  { dataIndex: 'sourceType', title: 'Source Type', width: '5%' },
  {
    dataIndex: 'createdAt',
    title: 'Date',
    width: '5%',
    render: (text, record, index) => renderHumanReadableDate(text),
  },
];

export const tierHistoryColumns: TableColumn[] = [
  // run no.
  { dataIndex: 'key', title: 'No.', width: '5%' },
  {
    dataIndex: 'createdAt',
    title: 'Date',
    width: '10%',
    render: (text: string, record: TierHistoryRecord, index: number) =>
      renderHumanReadableDate(text),
  },
  {
    dataIndex: 'tierName',
    title: 'Tier Name',
    width: '10%',
    render: (text: string, record: TierHistoryRecord, index: number) => record.tier?.name,
  },
  {
    dataIndex: 'prevTierame',
    title: 'Previous Tier Name',
    width: '10%',
    render: (text: string, record: TierHistoryRecord, index: number) =>
      record.prevTier?.name,
  },
  {
    dataIndex: 'actionStatus',
    title: 'Action',
    width: '10%',
    render: (text: string, record: TierHistoryRecord, index: number) => record.action,
  },
  {
    dataIndex: 'level',
    title: 'Level',
    width: '10%',
    render: (text: string, record: TierHistoryRecord, index: number) =>
      record.tier?.level,
  },
  {
    dataIndex: 'multiplier',
    title: 'Multiplier',
    width: '10%',
    render: (text: string, record: TierHistoryRecord, index: number) =>
      record.tier?.multiplier,
  },
];

export const renderReceiptsData = (
  campaignEntries: CampaignEntry[] | undefined,
  rewards: Reward[]
): ReceiptData[] | undefined => {
  if (!campaignEntries || !campaignEntries.length) return;

  const allDataReceipts: ReceiptData[] = [];
  campaignEntries.forEach((campaignEntry: CampaignEntry, idx: number) => {
    const companyUser = campaignEntry?.companyUser;

    const reward = rewards.find((each: Reward) =>
      campaignEntry.selectedRewardIds.includes(each.id)
    );

    // console.log('reward ---', reward)

    campaignEntry?.receipts.forEach((receipt: Receipt, idx: number) => {
      const getChannel =
        companyUser?.registerSource?.channel || campaignEntry.retailer?.channel;

      const receiptData: ReceiptData = {
        campaignEntryId: campaignEntry.id,
        campaignId: campaignEntry.campaignId,
        id: receipt.id,
        name: companyUser.name || '',
        phone: companyUser.phone || '',
        channel: getChannel,
        storeType: campaignEntry.retailer ? campaignEntry.retailer.storeType || '' : '',
        storeCode: campaignEntry.retailer ? campaignEntry.retailer.storeCode || '' : '',
        storeName: campaignEntry.retailer ? campaignEntry.retailer.name || '' : '',
        address: campaignEntry.retailer ? campaignEntry.retailer.address || '' : '',
        state: campaignEntry.retailer ? campaignEntry.retailer.state || '' : '',
        // receipt
        receiptDate: receipt.receiptDate
          ? moment(receipt.receiptDate).format('DD/MM/YYYY')
          : '',
        uploadDate: campaignEntry
          ? moment(campaignEntry.createdAt).format('DD/MM/YYYY')
          : '',
        approvedAt: campaignEntry.approvedAt
          ? moment(campaignEntry.approvedAt).format('DD/MM/YYYY')
          : '',
        invoiceNo: receipt.invoiceNo,
        imageUrl: receipt.imageKey,
        items: receipt.items?.length
          ? receipt.items.reduce(
              (acc: number, cur: ReceiptItem) => acc + Number(cur.quantity),
              0
            )
          : [],
        skuDataList: receipt.items?.length ? receipt.items : [],
        voucherAmount: reward?.rewardValue,
        voucherType: reward?.voucherType || reward?.name,
        totalReceiptAmount: receipt.amount,
        remark: receipt.remark,
        additionalData: (receipt as any).additionalData,
        reason: receipt.reason,
        status: receipt.status,
        voucherCode: campaignEntry.voucherCode,
        channelNames: campaignEntry.channels || [],
        isPromo: receipt.isPromo,
        type: reward?.type,
      };

      allDataReceipts.push(receiptData);
    });
  });
  return allDataReceipts;
};

export const rejectReasonsWithLanguages = {
  EN: {
    'Invalid receipt image uploaded': 'Invalid receipt image uploaded',
    'Incomplete receipt uploaded': 'Incomplete receipt uploaded',
    'Receipt images combined uploaded': 'Receipt images combined uploaded',
    'Receipt missing store name': 'Receipt missing store name',
    'Receipt missing date': 'Receipt missing date',
    'Receipt missing invoice number': 'Receipt missing invoice number',
    'Receipt missing purchase amount': 'Receipt missing purchase amount',
    'Receipt image is unclear': 'Receipt image is unclear',
    'Receipt is not visible': 'Receipt is not visible',
    'Invalid SKU product purchased': 'Invalid SKU product purchased',
    'Duplicated receipt uploaded': 'Duplicated receipt uploaded',
    'Purchase amount did not reach minimum tier':
      'Purchase amount did not reach minimum tier',
    'Receipt not within campaign period': 'Receipt not within campaign period',
    'Handwritten receipt is not acceptable': 'Handwritten receipt is not acceptable',
    'Maximum redemption reached': 'Maximum redemption reached',
    'Brand has been redeemed': 'Brand has been redeemed',
    'No rebate shown on the receipt': 'No rebate shown on the receipt',
    'Not the participating store': 'Not the participating store',
    'Receipt expired': 'Receipt expired',
    'Receipt expired (submission should within 7 days after purchase)':
      'Receipt expired (submission should within 7 days after purchase)',
  },
  ZH: {
    'Invalid receipt image uploaded': '无效的收据图片上传',
    'Incomplete receipt uploaded': '上传的收据不完整',
    'Receipt images combined uploaded': '收据图片合并上传',
    'Receipt missing store name': '收据缺少店名',
    'Receipt missing date': '收据缺少日期',
    'Receipt missing invoice number': '收据缺少发票号码',
    'Receipt missing purchase amount': '收据缺少购买金额',
    'Receipt image is unclear': '收据图片不清晰',
    'Receipt is not visible': '收据模糊',
    'Invalid SKU product purchased': '无效的SKU产品购买',
    'Duplicated receipt uploaded': '收据重复上传',
    'Purchase amount did not reach minimum tier': '购买金额未达到最低门槛',
    'Receipt not within campaign period': '收据不在活动期间',
    'Handwritten receipt is not acceptable': '手写收据不被接受',
    'Maximum redemption reached': '已达到最大兑换次数',
    'Brand has been redeemed': '品牌已被兑换',
    'No rebate shown on the receipt': '收据上没有显示回扣',
    'Not the participating store': '非参与商店',
    'Receipt expired': '收据已过期',
    'Receipt expired (submission should within 7 days after purchase)':
      '收据过期 (购买后7天内提交)',
  },
  BM: {
    'Invalid receipt image uploaded': 'Imej resit tidak sah dimuat naik',
    'Incomplete receipt uploaded': 'Resit yang dimuat naik tidak lengkap',
    'Receipt images combined uploaded': 'Imej resit digabungkan dimuat naik',
    'Receipt missing store name': 'Resit tiada nama kedai',
    'Receipt missing date': 'Resit tiada tarikh',
    'Receipt missing invoice number': 'Resit tiada nombor invois',
    'Receipt missing purchase amount': 'Resit tiada jumlah pembelian',
    'Receipt image is unclear': 'Imej resit tidak jelas',
    'Receipt is not visible': 'Resit tidak jelas',
    'Invalid SKU product purchased': 'Produk SKU yang dibeli tidak sah',
    'Duplicated receipt uploaded': 'Resit yang dimuat naik adalah duplikat',
    'Purchase amount did not reach minimum tier':
      'Jumlah pembelian tidak mencapai tahap minimum',
    'Receipt not within campaign period': 'Resit tidak dalam tempoh kempen',
    'Handwritten receipt is not acceptable': 'Resit tulisan tangan tidak diterima',
    'Maximum redemption reached': 'Jumlah penebusan maksimum telah dicapai',
    'Brand has been redeemed': 'Jenama telah ditebus',
    'No rebate shown on the receipt': 'Tiada rebat ditunjukkan pada resit',
    'Not the participating store': 'Bukan kedai yang mengambil bahagian',
    'Receipt expired': 'Resit tamat tempoh',
    'Receipt expired (submission should within 7 days after purchase)':
      'Resit tamat tempoh (serahan hendaklah dalam tempoh 7 hari selepas pembelian)',
  },
};

interface ScanCodeRecord {
  code: string;
  scannedAt: string | number | Date;
  reward?: {
    name: string;
  };
}

interface ScanCodeColumn {
  width: number;
  title: string;
  key?: string;
  dataIndex?: string;
  render?: (text: any, record: ScanCodeRecord, index: number) => string;
}

export const scancodeColumns: ScanCodeColumn[] = [
  {
    width: 40,
    title: 'Code',
    key: 'code',
    dataIndex: 'code',
  },
  {
    width: 40,
    title: 'Scanned Date',
    dataIndex: 'scannedAt',
    render: (text, record, index) => renderHumanReadableDate(text),
  },
  {
    width: 40,
    title: 'Reward Name',
    key: 'phone',
    render: (text, record, index) => record.reward?.name || '',
  },
];

export interface OutletContext {
  permissions: string[];
}

export interface TableColumnType {
  title: string;
  dataIndex: string;
  key: string;
  render?: (text: any, record?: any) => React.ReactNode | string;
  children?: TableColumnType[];
}

export const validateAddress = (address: {
  line1?: string;
  line2?: string;
  city?: string;
  postcode?: string;
  state?: string;
}) => {
  if (!address) return false;

  const { line1, city, postcode, state } = address;

  const hasLine1 = line1?.trim();
  const hasCity = city?.trim();
  const hasState = state?.trim();
  const hasValidPostcode =
    postcode?.trim() &&
    /^\d{5}$/.test(postcode.trim()) &&
    parseInt(postcode.trim(), 10) >= 1000 &&
    parseInt(postcode.trim(), 10) <= 98859;

  const hasValidLine1 = hasLine1 && hasLine1.length >= 5;
  const hasValidState = state?.trim();

  return !!(hasValidLine1 && hasCity && hasValidPostcode && hasValidState);
};

export const formatAddressDisplay = (address: {
  line1?: string;
  line2?: string;
  city?: string;
  postcode?: string;
  state?: string;
}) => {
  if (!address) return '';

  const { line1, line2, city, postcode, state } = address;
  const parts = [
    line1?.trim(),
    line2?.trim(),
    city?.trim(),
    postcode?.trim(),
    state?.trim(),
  ].filter(part => part);

  return parts.join(', ') || '';
};

export const validatePostcode = (_: any, value: string) => {
  if (!/^\d{5}$/.test(value) && value !== '') {
    return Promise.reject(new Error('Postcode must be exactly 5 digits'));
  } else if (parseInt(value, 10) < 1000 || parseInt(value, 10) > 98859) {
    return Promise.reject(new Error('Invalid postcode'));
  }
  return Promise.resolve();
};

export const validateLine1 = (_: any, value: string) => {
  if (!value || value.trim() === '') {
    return Promise.resolve();
  }
  if (value.trim().length < 5) {
    return Promise.reject(new Error('Line 1 must be at least 5 characters'));
  }
  return Promise.resolve();
};

export const validateName = (_: any, value: string) => {
  if (!value || value.trim() === '') {
    return Promise.resolve();
  }
  if (value.trim().length < 1 || value.trim().length > 100) {
    return Promise.reject(new Error('Name must be between 1 and 100 characters'));
  }
  return Promise.resolve();
};

export const validatePhone = (_: any, value: string) => {
  if (!value || value.trim() === '') {
    return Promise.resolve();
  }
  const cleanedValue = value.replace(/[\s()+-]/g, '');

  if (cleanedValue.startsWith('6')) {
    if (!/^601\d{8,9}$/.test(cleanedValue)) {
      return Promise.reject(new Error('Phone that start with 601 must be 11-12 digits'));
    }
    return Promise.resolve();
  }

  if (cleanedValue.startsWith('0')) {
    if (!/^01\d{8,9}$/.test(cleanedValue)) {
      return Promise.reject(new Error('Phone that start with 01 must be 10-11 digits'));
    }
    return Promise.resolve();
  }

  return Promise.reject(new Error('Phone number must start with 601 or 01'));
};

export const filterStateOption = (inputValue: string, option: { label: string }) => {
  return option.label.toLowerCase().includes(inputValue.toLowerCase());
};
