import type {
  Address,
  Campaign,
  CampaignEntry,
  CampaignType,
  CompanyUser,
  Order,
  OrderItem,
  Receipt,
  Retailer,
  ShopItem,
  Sku,
} from '@prisma/client';
import { Statuses } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import configQueue from '~/rabbitmq/configQueue';

// Make sure to import prismaByCompany from the correct location
import rbmq1wayClient from '../../rabbitmq/rbmq1way';
import { prismaByCompany } from '../../utils/db.server';

/**
 * Retrieves campaign entries and related data based on specified criteria
 * @param {Object} reqBody - The request body containing filter parameters
 * @param {string} reqBody.companyId - The ID of the company
 * @param {string} reqBody.campaignId - The ID of the campaign
 * @param {string} [reqBody.startDate] - Start date for filtering receipt uploads
 * @param {string} [reqBody.endDate] - End date for filtering receipt uploads
 * @param {string} reqBody.status - Status to filter campaign entries
 * @param {string} [reqBody.startDateApprove] - Start date for filtering approved receipts
 * @param {string} [reqBody.endDateApprove] - End date for filtering approved receipts
 * @returns {Promise<Object>} Object containing:
 *   - campaignEntries: Array of campaign entries with related data
 *   - campaignData: Campaign configuration and details
 *   - skuData: Array of SKU information
 *   - totalCounts: Object containing counts for different status types
 *   - totalCounts.totalPending: Number of pending entries
 *   - totalCounts.totalApproved: Number of approved entries
 *   - totalCounts.totalRejected: Number of rejected entries
 *   - totalCounts.totalIssue: Number of entries under review
 * @throws {Error} If there's an error during the process
 */
interface UpdateReceiptItem {
  skuId: string;
  receiptId: string;
  quantity: number;
  discount: Decimal;
  price: Decimal;
  companyId: string;
}
interface GetCampaignEntriesRequest {
  companyId: string;
  campaignId: string;
  startDate?: string;
  endDate?: string;
  status?: Statuses;
  startDateApprove?: string;
  endDateApprove?: string;
}

interface GetCampaignEntriesForItemDeliveryRequest {
  companyId: string;
  startDate?: string;
  endDate?: string;
  status?: Statuses;
}

interface GetCampaignEntriesForManualTransferRequest {
  companyId: string;
  startDate?: string;
  endDate?: string;
  status?: Statuses;
  type: string;
}

interface UpdateReceiptData {
  companyId: string;
  id: string;
  campaignEntryId: string;
  campaignId?: string;
  comUserId: string;
  invoiceNo?: string;
  receiptDate?: string;
  totalReceiptAmount?: number;
  totalSkuQty?: number;
  isPromo?: boolean;
  items?: any[];
  retailerId?: string;
  channel?: string;
  validatorId?: string;
  remark?: string;
  reason?: string;
  status?: Statuses | 'APPROVED';
}

type CampaignEntryWithRelations = CampaignEntry & {
  companyUser: Pick<CompanyUser, 'name' | 'phone' | 'registerSource' | 'status'>;
  receipts: Array<
    Pick<
      Receipt,
      | 'id'
      | 'amount'
      | 'invoiceNo'
      | 'receiptDate'
      | 'isPromo'
      | 'imageUrl'
      | 'imageKey'
      | 'status'
      | 'remark'
      | 'reason'
      | 'items'
      | 'createdAt'
      | 'updatedAt'
      | 'campaignEntryId'
      | 'campaignId'
      | 'companyId'
      | 'comUserId'
    >
  >;
  retailer?: Pick<
    Retailer,
    'name' | 'storeCode' | 'storeType' | 'channel' | 'region' | 'state' | 'city'
  > | null;
  channels?: string[];
};

type CampaignWithConfig = Pick<
  Campaign,
  | 'id'
  | 'name'
  | 'isActive'
  | 'createdAt'
  | 'updatedAt'
  | 'startAt'
  | 'endAt'
  | 'type'
  | 'configTableHeader'
> & {
  projectId?: string;
  config?: {
    haveCampaignWrapper: boolean;
    receiptConfig?: {
      skuIds?: string[];
    };
    [key: string]: any;
  };
};

type SkuData = Pick<Sku, 'id' | 'name'>;

type OrderWithRelations = Order & {
  companyUser: Pick<CompanyUser, 'id' | 'name' | 'phone' | 'email' | 'registerSource'>;
  orderItem: Array<
    Pick<
      OrderItem,
      | 'id'
      | 'fullfilledAt'
      | 'fullfilledBy'
      | 'price'
      | 'qty'
      | 'requiredFullfillment'
      | 'shopItemData'
      | 'shopItemId'
    > & {
      shopItem: Pick<ShopItem, 'id' | 'name' | 'priceValue' | 'info'>;
    }
  >;
  address: Pick<
    Address,
    'line1' | 'line2' | 'postcode' | 'city' | 'state' | 'name' | 'phone'
  > | null;
};

type CampaignEntryWithCampaign = CampaignEntry & {
  companyUser: Pick<CompanyUser, 'name' | 'phone' | 'registerSource' | 'status'>;
  receipts: Array<
    Pick<
      Receipt,
      | 'id'
      | 'amount'
      | 'invoiceNo'
      | 'receiptDate'
      | 'isPromo'
      | 'imageUrl'
      | 'imageKey'
      | 'status'
      | 'remark'
      | 'reason'
      | 'items'
      | 'createdAt'
      | 'updatedAt'
      | 'campaignEntryId'
      | 'campaignId'
      | 'companyId'
      | 'comUserId'
    >
  >;
  campaign: Pick<Campaign, 'name'>;
  rewardName?: string;
};

// Response types
interface GetCampaignEntriesResponse {
  campaignEntries: CampaignEntryWithRelations[];
  campaignData: CampaignWithConfig | null;
  skuData: SkuData[];
  totalCounts: {
    totalPending: number;
    totalApproved: number;
    totalRejected: number;
    totalIssue: number;
  };
}

interface GetOrderEntriesResponse {
  orderEntries: OrderWithRelations[];
}

interface ErrorResponse {
  message: string;
  success: false;
}

interface UpdateReceiptResponse {
  message?: string;
  success?: boolean;
}

export async function getCampaignEntries(
  reqBody: GetCampaignEntriesRequest
): Promise<GetCampaignEntriesResponse | ErrorResponse> {
  const {
    companyId,
    campaignId,
    startDate,
    endDate,
    status,
    startDateApprove,
    endDateApprove,
  } = reqBody;

  try {
    const receiptUploadDateStart = startDate ? new Date(startDate) : undefined;
    const receiptUploadDateEnd = endDate ? new Date(endDate) : undefined;
    const receiptApproveDateStart = startDateApprove
      ? new Date(startDateApprove)
      : undefined;
    const receiptApproveDateEnd = endDateApprove ? new Date(endDateApprove) : undefined;

    let campaignEntries: CampaignEntryWithRelations[] = [];

    const totalQuery: any = {
      campaignId,
      deletedAt: null,
      type: 'RECEIPT',
    };

    if (receiptUploadDateStart && receiptUploadDateEnd) {
      receiptUploadDateStart.setHours(0, 0, 0, 0);
      receiptUploadDateEnd.setHours(23, 59, 59, 999);
      totalQuery.createdAt = { gte: receiptUploadDateStart, lte: receiptUploadDateEnd };
    }

    if (receiptApproveDateStart && receiptApproveDateEnd) {
      receiptApproveDateStart.setHours(0, 0, 0, 0);
      receiptApproveDateEnd.setHours(23, 59, 59, 999);
      totalQuery.approvedAt = {
        gte: receiptApproveDateStart,
        lte: receiptApproveDateEnd,
      };
    }

    console.log('CONTROLLER: totalQuery ---', totalQuery);

    const totalPending = await prismaByCompany(companyId).campaignEntry.count({
      where: { ...totalQuery, status: Statuses.PENDING },
    });
    const totalApproved = await prismaByCompany(companyId).campaignEntry.count({
      where: { ...totalQuery, status: Statuses.COMPLETED },
    });
    const totalRejected = await prismaByCompany(companyId).campaignEntry.count({
      where: { ...totalQuery, status: Statuses.CANCELLED },
    });
    const totalIssue = await prismaByCompany(companyId).campaignEntry.count({
      where: { ...totalQuery, status: Statuses.IN_REVIEW },
    });

    const campaignEntriesData = await prismaByCompany(companyId).campaignEntry.findMany({
      where: {
        ...totalQuery,
        status: status,
      },
      orderBy: {
        createdAt: 'asc',
      },
      take: 200,
      include: {
        companyUser: {
          select: {
            name: true,
            phone: true,
            registerSource: true,
            status: true,
          },
        },
        receipts: {
          select: {
            id: true,
            amount: true,
            invoiceNo: true,
            receiptDate: true,
            isPromo: true,
            imageUrl: true,
            imageKey: true,
            status: true,
            remark: true,
            reason: true,
            items: true,
            createdAt: true,
            updatedAt: true,
            campaignEntryId: true,
            campaignId: true,
            companyId: true,
            comUserId: true,
            additionalData: true,
          },
        },
        retailer: {
          select: {
            name: true,
            storeCode: true,
            storeType: true,
            channel: true,
            region: true,
            state: true,
            city: true,
          },
        },
      },
    });

    campaignEntries = campaignEntriesData;

    const bmsmCampaignIds = [
      '25a7523c-40d1-4e77-a1d5-99750302daea',
      'f6dd06cb-75dc-4c38-be8c-2d6abd69efc7',
      '55c6bc93-b1b7-48ee-8e01-0d9e3ed3194c',
    ];

    if (bmsmCampaignIds.includes(campaignId)) {
      // Function to fetch approved receipts and extract retailer names
      const fetchApprovedReceiptsAndRetailerNames = async (
        campaignEntry: CampaignEntryWithRelations
      ): Promise<string[]> => {
        const approvedEntries = await prismaByCompany(companyId).campaignEntry.findMany({
          where: {
            status: Statuses.COMPLETED,
            comUserId: campaignEntry.comUserId,
            campaignId: { in: bmsmCampaignIds },
            type: 'RECEIPT',
          },
          select: {
            id: true,
            retailer: {
              select: {
                channel: true,
              },
            },
          },
        });

        const channels = approvedEntries
          .map(
            (receipt: { retailer: { channel: string | null } | null }) =>
              receipt.retailer?.channel
          )
          .filter(
            (channel: string | null | undefined): channel is string =>
              channel !== null && channel !== undefined
          );
        const uniqueArray = [...new Set(channels)] as string[];
        return uniqueArray;
      };

      // Fetch approved receipts and retailer names for each campaign entry
      campaignEntries = await Promise.all(
        campaignEntriesData.map(async (entry: any) => {
          const channels = await fetchApprovedReceiptsAndRetailerNames(entry);
          return { ...entry, channels };
        })
      );
    }

    const campaignData = await prismaByCompany(companyId).campaign.findUnique({
      where: { id: campaignId },
      select: {
        id: true,
        name: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        startAt: true,
        endAt: true,
        type: true,
        configTableHeader: true,
        config: true,
        projectId: true,
      },
    });

    let skuData: SkuData[] = [];

    let parsedConfig: any = {};
    if (campaignData?.config) {
      if (typeof campaignData.config === 'string') {
        try {
          parsedConfig = JSON.parse(campaignData.config);
        } catch (e) {
          parsedConfig = {};
        }
      } else {
        parsedConfig = campaignData.config;
      }
    }

    if (parsedConfig?.receiptConfig?.skuIds) {
      // Fetch skus in the campaign config
      skuData = await prismaByCompany(companyId).sku.findMany({
        where: {
          id: {
            in: parsedConfig.receiptConfig.skuIds as string[],
          },
          deletedAt: null,
        },
        select: {
          id: true,
          name: true,
        },
      });
    } else if (campaignData?.projectId) {
      // Fetch skus from projectSkus if projectId exists
      const projectSkus = await prismaByCompany(companyId).projectSkus.findMany({
        where: {
          projectId: campaignData.projectId,
          deletedAt: null,
        },
        select: {
          sku: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
      const flatProjectSkus = projectSkus.map(
        (item: { sku: { id: any; name: any } }) => ({
          id: item.sku.id,
          name: item.sku.name,
        })
      );
      if (flatProjectSkus.length > 0) {
        skuData = flatProjectSkus;
      } else {
        // Fallback to all company skus if projectSkus is empty
        skuData = await prismaByCompany(companyId).sku.findMany({
          where: {
            companyId: companyId,
            deletedAt: null,
          },
          select: {
            id: true,
            name: true,
          },
        });
      }
    } else {
      // Fallback to all company skus if no specific skus are defined in the campaign config
      skuData = await prismaByCompany(companyId).sku.findMany({
        where: {
          companyId: companyId,
          deletedAt: null,
        },
        select: {
          id: true,
          name: true,
        },
      });
      console.log('Using all skus', skuData.length);
    }

    const dataRes: GetCampaignEntriesResponse = {
      campaignEntries: campaignEntries,
      campaignData: campaignData as CampaignWithConfig,
      skuData,
      totalCounts: {
        totalPending,
        totalApproved,
        totalRejected,
        totalIssue,
      },
    };

    return dataRes;
  } catch (error: any) {
    // Handle the error (log, throw, etc.)
    console.error('Error in getReceipts:', error);
    return { message: error.message || 'Server error.', success: false };
  }
}

export async function updateReceipt(
  data: UpdateReceiptData
): Promise<UpdateReceiptResponse | any> {
  // this function will update the status of review and issue only the rest after worker success only will be updated
  try {
    const { companyId } = data;

    const updateData1: any = {
      invoiceNo: data.invoiceNo,
      receiptDate:
        data.receiptDate && !data.receiptDate.includes('Invalid')
          ? new Date(data.receiptDate)
          : null,
      amount: data.totalReceiptAmount,
      isPromo: data.isPromo,
      items: Array.isArray(data.items) ? data.items : [],
      retailerId: data.retailerId,
      channel: data.channel,
    };
    let updateReceiptItems: UpdateReceiptItem[] = [];
    if (Array.isArray(data.items)) {
      updateReceiptItems = data.items
        .filter(item => {
          const skuId = item.id;
          return skuId !== undefined && skuId !== null && skuId !== '';
        })
        .map(item => {
          return {
            skuId: item.id,
            receiptId: data.id,
            quantity: Number(item.quantity),
            discount: new Decimal(item.discount ?? 0),
            price: new Decimal(item.price ?? 0),
            companyId: data.companyId,
          };
        });
    }
    if (data.remark) {
      updateData1.remark = { push: data.remark };
    }

    if (data.reason) {
      updateData1.reason = data.reason;
    }

    if (data.status === Statuses.IN_REVIEW) {
      updateData1.status = Statuses.IN_REVIEW;
    }

    const entryUpdateData: any = {
      totalReceiptAmount: data.totalReceiptAmount,
      totalSkuQty: data.totalSkuQty,
      retailerId: data.retailerId,
      validatorId: data.validatorId, // add validatorId
    };

    if (data.remark) {
      entryUpdateData.remark = { push: data.remark };
    }

    if (data.reason) {
      entryUpdateData.reason = data.reason;
    }

    if (data.status === Statuses.IN_REVIEW) {
      entryUpdateData.status = Statuses.IN_REVIEW;
    }

    if (data.status === 'APPROVED') {
      updateData1.reason = null;
      entryUpdateData.reason = null;
    }

    console.log('updateData1 ------', updateData1);
    console.log('entryUpdateData ------', entryUpdateData);
    console.log('updateReceiptItems ------ ', updateReceiptItems);
    console.log('data.id ------', data);

    const campaignData = data?.campaignId
      ? await prismaByCompany(companyId).campaign.findUnique({
          where: { id: data.campaignId },
        })
      : null;

    const resData = await prismaByCompany(companyId).$transaction([
      prismaByCompany(companyId).receipt.update({
        where: { id: data.id },
        data: updateData1,
      }),
      prismaByCompany(companyId).receiptItem.deleteMany({
        where: { receiptId: data.id },
      }),
      prismaByCompany(companyId).receiptItem.createMany({
        data: updateReceiptItems,
      }),
      prismaByCompany(companyId).campaignEntry.update({
        where: { id: data.campaignEntryId },
        data: entryUpdateData,
      }),
    ]);

    if (campaignData && campaignData.config?.haveCampaignWrapper) {
      const _data = {
        companyId,
        comUserId: data.comUserId,
        campaignIds: [data.campaignId!],
        receiptId: data.id,
      };
      console.info(
        'processCampaignWrapperAutoRewardsToComUserQ is triggered when update receipt',
        _data
      );
      await rbmq1wayClient.publishToQueue(
        configQueue.queue.processCampaignWrapperAutoRewardsToComUserQ,
        _data
      );
    }

    console.log('done update receipt ------');

    return resData;
  } catch (error: any) {
    console.log('update receipt error ----------', error);
    return {
      message: error.message || 'Server error.',
      success: false,
    };
  }
}

export async function getCampaignEntriesForItemDelivery(
  reqBody: GetCampaignEntriesForItemDeliveryRequest
): Promise<GetOrderEntriesResponse | ErrorResponse> {
  const { companyId, startDate, endDate, status } = reqBody;

  try {
    const sDate = startDate ? new Date(startDate) : new Date('01-12-2023');
    const eDate = endDate ? new Date(endDate) : new Date();

    const orderEntries = await prismaByCompany(companyId).order.findMany({
      where: {
        companyId,
        createdAt: { gte: sDate, lte: eDate },
        status: status,
        deletedAt: null,
      },
      orderBy: {
        createdAt: 'asc',
      },
      include: {
        companyUser: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            registerSource: true,
          },
        },
        orderItem: {
          select: {
            id: true,
            fullfilledAt: true,
            fullfilledBy: true,
            price: true,
            qty: true,
            requiredFullfillment: true,
            shopItemData: true,
            shopItemId: true,
            shopItem: {
              select: {
                id: true,
                name: true,
                priceValue: true,
                info: true,
              },
            },
          },
        },
        address: {
          select: {
            line1: true,
            line2: true,
            postcode: true,
            city: true,
            state: true,
            name: true,
            phone: true,
          },
        },
      },
    });

    // Extract unique admin user IDs from fullfilledBy fields
    const adminUserIds = orderEntries
      .flatMap(order => order.orderItem.map(item => item.fullfilledBy))
      .filter((id): id is string => typeof id === 'string' && id !== null);

    const uniqueAdminUserIds = Array.from(new Set(adminUserIds));

    let adminUsers: { id: string; name: string }[] = [];
    if (uniqueAdminUserIds.length > 0) {
      const rawAdminUsers = await prismaByCompany(companyId).adminUser.findMany({
        where: {
          id: { in: uniqueAdminUserIds },
        },
        select: { id: true, name: true },
      });
      adminUsers = rawAdminUsers.map(user => ({
        id: user.id,
        name: user.name ?? '',
      }));
    }

    const adminUserMap = new Map(adminUsers.map(user => [user.id, user.name]));

    // Transform orders to replace fullfilledBy ID with admin user name
    const ordersWithAdminNames: OrderWithRelations[] = orderEntries.map(order => ({
      ...order,
      orderItem: order.orderItem.map(item => ({
        ...item,
        fullfilledBy: item.fullfilledBy
          ? adminUserMap.get(item.fullfilledBy) || item.fullfilledBy
          : null,
      })),
    }));

    const dataRes: GetOrderEntriesResponse = {
      orderEntries: ordersWithAdminNames,
    };
    return dataRes;
  } catch (error: any) {
    // Handle the error (log, throw, etc.)
    console.error('Error in getReceipts:', error);
    return { message: error.message || 'Server error.', success: false };
  }
}

export async function getCampaignEntriesForManualTransfer(
  reqBody: GetCampaignEntriesForManualTransferRequest
): Promise<CampaignEntryWithCampaign[] | ErrorResponse> {
  console.log('getCampaignEntriesForManualTransfer ---', reqBody);
  const { companyId, startDate, endDate, status, type } = reqBody;

  try {
    const sDate = startDate ? new Date(startDate) : new Date('01-12-2023');
    const eDate = endDate ? new Date(endDate) : new Date();

    const rewards = await prismaByCompany(companyId).reward.findMany({
      where: {
        companyId: companyId,
        OR: [{ voucherType: 'BOOST_TRANSFER' }, { voucherType: 'SPAY_TRANSFER' }],
      },
      select: {
        id: true,
        name: true,
      },
    });

    const boostAnsSpayRewardIds = rewards.map((reward: { id: any }) => reward.id);

    const campaignEntries = await prismaByCompany(companyId).campaignEntry.findMany({
      where: {
        status: Statuses.COMPLETED,
        type: type as CampaignType,
        createdAt: { gte: sDate, lte: eDate },
        selectedRewardIds: {
          hasSome: boostAnsSpayRewardIds,
        },
        deletedAt: null,
      },
      orderBy: {
        createdAt: 'asc',
      },
      include: {
        companyUser: {
          select: {
            name: true,
            phone: true,
            registerSource: true,
            status: true,
          },
        },
        receipts: {
          select: {
            id: true,
            amount: true,
            invoiceNo: true,
            receiptDate: true,
            isPromo: true,
            imageUrl: true,
            imageKey: true,
            status: true,
            remark: true,
            reason: true,
            items: true,
            createdAt: true,
            updatedAt: true,
            campaignEntryId: true,
            campaignId: true,
            companyId: true,
            comUserId: true,
          },
        },
        campaign: {
          select: {
            name: true,
          },
        },
      },
    });

    const campReceiptsGetVoucher = campaignEntries.map(
      (entry: { selectedRewardIds: string | any[] }) => {
        const getRewardName = rewards.find((each: { id: string }) =>
          entry.selectedRewardIds.includes(each.id)
        );
        return {
          ...entry,
          rewardName: getRewardName?.name || undefined,
        };
      }
    );

    let resData: CampaignEntryWithCampaign[] = [];
    if (status === Statuses.PENDING) {
      campReceiptsGetVoucher.forEach((entry: any) => {
        const campaignInput = (entry as any).campaignInput;
        if (
          !campaignInput?.SPAY?.deliveryStatus &&
          !campaignInput?.BOOST?.deliveryStatus
        ) {
          resData.push(entry);
        }
      });
    } else {
      resData = campReceiptsGetVoucher.map((entry: any, idx: number) => ({
        ...campaignEntries[idx],
        rewardName: entry.rewardName,
      }));
    }

    return campaignEntries as CampaignEntryWithCampaign[];
  } catch (error: any) {
    // Handle the error (log, throw, etc.)
    console.error('Error in getReceipts:', error);
    return { message: error.message || 'Server error.', success: false };
  }
}

export async function getCampaignEntriesForManualTransferMissionType(
  reqBody: GetCampaignEntriesForManualTransferRequest
): Promise<CampaignEntryWithCampaign[] | ErrorResponse> {
  console.log('getCampaignEntriesForManualTransfer ---', reqBody);
  const { companyId, startDate, endDate, status, type } = reqBody;

  try {
    const sDate = startDate ? new Date(startDate) : new Date('01-12-2023');
    const eDate = endDate ? new Date(endDate) : new Date();

    const rewards = await prismaByCompany(companyId).reward.findMany({
      where: {
        companyId: companyId,
        OR: [{ voucherType: 'BOOST_TRANSFER' }, { voucherType: 'SPAY_TRANSFER' }],
      },
      select: {
        id: true,
        name: true,
      },
    });

    const boostAnsSpayRewardIds = rewards.map((reward: { id: any }) => reward.id);

    const campaignEntriesTypeMission = await prismaByCompany(
      companyId
    ).campaignEntry.findMany({
      where: {
        status: Statuses.COMPLETED,
        type: type as CampaignType,
        createdAt: { gte: sDate, lte: eDate },
        selectedRewardIds: {
          hasSome: boostAnsSpayRewardIds,
        },
        deletedAt: null,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    const campMissionReceipts: Array<
      CampaignEntry & { campaignEntryId: string; rewardName?: string }
    > = [];
    const allEntriesIds: string[] = [];

    // filter mission with receipts and get the ids
    campaignEntriesTypeMission.forEach(entry => {
      const getRewardName = rewards.find(each =>
        entry.selectedRewardIds.includes(each.id)
      );

      const campaignInput = entry.campaignInput as any;
      if (campaignInput?.validationData?.receipts) {
        campaignInput.validationData.receipts.forEach((receipt: any) => {
          allEntriesIds.push(receipt.campaignEntryId);

          campMissionReceipts.push({
            ...entry,
            campaignEntryId: receipt.campaignEntryId,
            rewardName: getRewardName?.name ?? undefined,
          });
        });
      }
    });

    const uniqueEntriesIds = allEntriesIds.length ? [...new Set(allEntriesIds)] : [];

    const campaignEntries = await prismaByCompany(companyId).campaignEntry.findMany({
      where: {
        id: {
          in: uniqueEntriesIds,
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
      include: {
        companyUser: {
          select: {
            name: true,
            phone: true,
            registerSource: true,
            status: true,
          },
        },
        receipts: {
          select: {
            id: true,
            amount: true,
            invoiceNo: true,
            receiptDate: true,
            isPromo: true,
            imageUrl: true,
            imageKey: true,
            status: true,
            remark: true,
            reason: true,
            items: true,
            createdAt: true,
            updatedAt: true,
            campaignEntryId: true,
            campaignId: true,
            companyId: true,
            comUserId: true,
          },
        },
        campaign: {
          select: {
            name: true,
          },
        },
      },
    });

    let resData: CampaignEntryWithCampaign[] = [];
    if (status === Statuses.PENDING) {
      campaignEntries.forEach(entry => {
        const campaignInput = entry.campaignInput as any;
        if (
          !campaignInput?.SPAY?.deliveryStatus &&
          !campaignInput?.BOOST?.deliveryStatus
        ) {
          const getRewardName = campMissionReceipts.find(
            each => each.campaignEntryId === entry.id
          );
          const sanitizedEntry = {
            ...entry,
            rewardName: getRewardName?.rewardName || undefined,
          };
          resData.push(sanitizedEntry);
        }
      });
    } else {
      resData = campaignEntries;
    }

    const finalResult = resData.map(entry => {
      const getRewardName = campMissionReceipts.find(
        each => each.campaignEntryId === entry.id
      );
      return {
        ...entry,
        rewardName: getRewardName?.rewardName,
      };
    });

    return finalResult;
  } catch (error: any) {
    // Handle the error (log, throw, etc.)
    console.error('Error in getReceipts:', error);
    return { message: error.message || 'Server error.', success: false };
  }
}
