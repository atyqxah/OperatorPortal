import { PrismaClient, UserRole } from '@prisma/client';
import moment from 'moment';

import { prismaByCompany } from '../utils/db.server';

const prisma = new PrismaClient();

// Interfaces
export interface PaginationParams {
  page?: number;
  pageSize?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface SearchQuery {
  [key: string]: any;
}

export interface CustomerCareRequest {
  companyId: string;
  comUserId: string;
}

export interface ReceiptTransactionRequest {
  companyId: string;
  invoiceNumber: string;
}

export interface SearchQueryParams {
  whereParamsString: Record<string, any>;
  whereParamsNumeric: Record<string, any>;
}

export interface DateQuery {
  gte: Date;
  lte: Date;
}

export interface UserActivityData {
  activity: string;
  companyUserId: string;
  companyId: string;
  metaData?: any;
}

export interface FraudCaseFilters {
  companyId: string;
  status?: string;
  type?: string;
}

export interface ErrorResponse {
  message: string;
  success: false;
  data?: any;
}

export async function getCustomersByCompanyId(
  query: SearchQuery,
  pagination: PaginationParams,
  companyId: string
): Promise<PaginatedResponse<any>> {
  let { page, pageSize } = pagination ?? {};

  if (!page) page = 1;
  if (!pageSize) pageSize = 100;

  const paginationParams = {
    take: Number(pageSize),
    skip: (Number(page) - 1) * Number(pageSize),
  };

  const whereParam = {
    ...query,
    deletedAt: null,
    role: {
      in: [UserRole.CONSUMER, UserRole.RETAILER, UserRole.RETAILER_STAFF],
    },
    companyId,
  };

  const total = await prismaByCompany(companyId).companyUser.count({
    where: whereParam,
  });
  const result = await prismaByCompany(companyId).companyUser.findMany({
    where: whereParam,
    orderBy: {
      createdAt: 'desc',
    },
    // PAGINATION
    ...paginationParams,
  });

  return { data: result, page: Number(page), pageSize: Number(pageSize), total };
}

export async function getCustomerById(id: string, companyId: string) {
  const result = await prismaByCompany(companyId).companyUser.findUnique({
    where: {
      id,
      companyId,
    },
  });

  return result;
}

export async function getCustomerWalletHistory(comUserId: string, companyId: string) {
  const result = await prismaByCompany(companyId).walletHistory.findMany({
    where: {
      comUserId,
      companyId,
      isActive: true,
      deletedAt: null,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  return result;
}

export async function getCustomerTierHistoryById(comUserId: string, companyId: string) {
  try {
    const result = await prismaByCompany(companyId).tierHistory.findMany({
      where: {
        comUserId,
        companyId,
        deletedAt: null,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return result;
  } catch (error) {
    console.error('Error fetching customer tier history:', error);
    throw error;
  }
}

export async function getTiersByCompanyId(companyId: string) {
  const result = await prismaByCompany(companyId).tier.findMany({
    where: {
      companyId,
      deletedAt: null,
      isActive: true,
    },
    orderBy: {
      level: 'asc',
    },
  });

  return result;
}

export async function getCustomerRewardHistory(comUserId: string, companyId: string) {
  // Step 1: Fetch reward history that have reward instance
  const rewardHistories = await prismaByCompany(companyId).rewardHistory.findMany({
    where: {
      comUserId: comUserId,
      companyId: companyId,
      rewardInstance: {
        is: {},
      },
      deletedAt: null,
    },
    include: {
      rewardInstance: {
        include: {
          reward: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
  // console.log('rewardHistories', rewardHistories)
  // Step 2: Fetch campaign entries based on sourceId from rewardHistory
  const sourceIds: string[] = [];
  rewardHistories.forEach(rh => {
    if (rh.sourceId) {
      sourceIds.push(rh.sourceId);
    }
  });
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const uuidsSourceIds = sourceIds.filter(id => id.length === 36 && uuidRegex.test(id));

  const campaignEntries = await prismaByCompany(companyId).campaignEntry.findMany({
    where: {
      id: {
        in: uuidsSourceIds,
      },
      isActive: true,
      deletedAt: null,
    },
  });

  // Step 3: Fetch campaigns based on campaignId from campaignEntries
  const campaignIds = campaignEntries.map(ce => ce.campaignId);
  const campaigns = await prismaByCompany(companyId).campaign.findMany({
    where: {
      id: {
        in: campaignIds,
      },
    },
  });

  // Step 4: Combine results manually
  const campaignMap = campaigns.reduce((acc: Record<string, any>, campaign) => {
    acc[campaign.id] = campaign;
    return acc;
  }, {});

  const campaignEntryMap = campaignEntries.reduce((acc: Record<string, any>, entry) => {
    acc[entry.id] = entry;
    return acc;
  }, {});

  const result = rewardHistories.map(rh => {
    const campaignEntry = rh.sourceId && campaignEntryMap[rh.sourceId];
    const campaignName = campaignEntry
      ? campaignMap[campaignEntry.campaignId]?.name
      : '-';
    return {
      ...rh,
      campaignName: campaignName || '-',
    };
  });

  return result;
}

export async function getRewardsByCompanyId(companyId: string) {
  return prismaByCompany(companyId).reward.findMany({
    where: {
      deletedAt: null,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}

export async function getCampaignEntriesCustomerCare(
  reqBody: CustomerCareRequest
): Promise<any[] | ErrorResponse> {
  const { companyId, comUserId } = reqBody;

  try {
    const campaignEntries = await prismaByCompany(companyId).campaignEntry.findMany({
      where: {
        comUserId,
        isActive: true,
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
            address: true,
          },
        },
      },
    });
    // console.log('campaignEntries', campaignEntries)

    const getRewardInstances = campaignEntries.map(async entry => {
      const rewardInstances = await prismaByCompany(companyId).rewardInstance.findMany({
        where: {
          id: {
            in: entry.rewardInstanceIds,
          },
          companyId: companyId,
          isActive: true,
          deletedAt: null,
        },
      });

      return {
        ...entry,
        voucherCode: rewardInstances[0]?.value,
      };
    });

    const mappedData = await Promise.all(getRewardInstances);

    const dataRes = mappedData;
    return dataRes;
  } catch (error: any) {
    // Handle the error (log, throw, etc.)
    console.error('Error in getReceipts:', error);
    return { message: error.message || 'Server error.', success: false };
  }
}

export async function getReceiptsTransactionCustomerCare(
  reqBody: ReceiptTransactionRequest
): Promise<any[] | ErrorResponse> {
  const { companyId, invoiceNumber } = reqBody;

  try {
    const receipts = await prismaByCompany(companyId).receipt.findMany({
      where: {
        invoiceNo: {
          contains: invoiceNumber,
          mode: 'insensitive',
        },
        isActive: true,
        deletedAt: null,
      },
      select: {
        campaignEntryId: true,
      },
    });

    const campaignEntries = receipts?.length
      ? (
          await prismaByCompany(companyId).campaignEntry.findMany({
            where: {
              id: {
                in: receipts.map(receipt => receipt.campaignEntryId),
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
                  deletedAt: true,
                },
              },
              receipts: {
                where: {
                  isActive: true,
                  deletedAt: null,
                },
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
                  address: true,
                  deletedAt: true,
                },
              },
            },
          })
        ).filter(
          entry =>
            (!entry.companyUser || entry.companyUser.deletedAt === null) &&
            (!entry.retailer || entry.retailer.deletedAt === null)
        )
      : [];
    // console.log('campaignEntries', campaignEntries)

    const getRewardInstances = campaignEntries.map(async entry => {
      const rewardInstances = await prismaByCompany(companyId).rewardInstance.findMany({
        where: {
          id: {
            in: entry.rewardInstanceIds,
          },
          companyId: companyId,
          isActive: true,
          deletedAt: null,
        },
      });

      return {
        ...entry,
        voucherCode: rewardInstances[0]?.value,
      };
    });

    const mappedData = await Promise.all(getRewardInstances);
    // console.log('mappedData', mappedData)
    const dataRes = mappedData;
    return dataRes;
  } catch (error: any) {
    // Handle the error (log, throw, etc.)
    console.error('Error in getReceipts:', error);
    return { message: error.message || 'Server error.', success: false };
  }
}

const sqlInjectionRegex =
  /(\b(SELECT|INSERT|UPDATE|DELETE|FROM|WHERE|DROP|TRUNCATE|ALTER|TABLE|DATABASE|UNION)\b|\-\-|\/\*|\*\/)/gi;

function getWhereClause(
  whereParamsString: Record<string, any>,
  whereParamsNumeric: Record<string, any>
): string {
  const conditions = Object.keys(whereParamsString).map(key => {
    const value = whereParamsString[key];
    if (value instanceof Object) {
      // Handle search query for string fields using LIKE operator
      const condition = Object.keys(value)
        .map(searchWord => {
          if (sqlInjectionRegex.test(value[searchWord])) {
            return null;
          } else {
            // For string fields, use LIKE searchWord for partial matching
            return `${key} LIKE '%' || '${value[searchWord]}' || '%'`;
          }
        })
        .filter(condition => condition !== null)
        .join(' OR ');
      return condition ? `(${condition})` : null;
    }
    return null;
  });

  const containsOnlyNumbers = Object.values(whereParamsNumeric).every(
    value => typeof value === 'number' && Number.isFinite(value)
  );

  const conditions2 = containsOnlyNumbers
    ? Object.keys(whereParamsNumeric).map(key => {
        const value = whereParamsNumeric[key];
        if (value instanceof Object) {
          // Handle search query for string fields using LIKE operator
          const condition = Object.keys(value)
            .map(searchWord => {
              if (sqlInjectionRegex.test(value[searchWord])) {
                return null;
              } else {
                // For string fields, use LIKE operator for partial matching
                return `${key} = ${value[searchWord]}`;
              }
            })
            .filter(condition => condition !== null)
            .join(' OR ');
          return condition ? `(${condition})` : null;
        }
        return null;
      })
    : null;

  const con1 = conditions.length
    ? `WHERE ${conditions.filter(condition => condition !== null).join(' OR ')}`
    : '';
  const searchNumber = conditions2
    ? ` ${conditions2.filter(condition => condition !== null).join(' OR ')}`
    : '';

  return searchNumber ? con1 + ' OR ' + searchNumber : con1;
}

export async function getCustomersViewsDataByCompanyId(
  pagination: PaginationParams,
  companyId: string,
  withSearchQuery?: SearchQueryParams,
  dateQuery?: DateQuery
): Promise<PaginatedResponse<any> | { success: false; data: null; error: string }> {
  try {
    let { page, pageSize } = pagination ?? {};

    if (!page) page = 1;
    if (!pageSize) pageSize = 10;

    const paginationParams = {
      take: parseInt(pageSize.toString()),
      skip: parseInt(((Number(page) - 1) * Number(pageSize)).toString()),
    };
    let result: any[] = [];
    let total = 0;

    if (withSearchQuery) {
      // filter by search text

      const { whereParamsString, whereParamsNumeric } = withSearchQuery;
      const whereClause = getWhereClause(whereParamsString, whereParamsNumeric);

      const totalQueryResult = (await prisma.$queryRawUnsafe(`
      SELECT COUNT(*) as count
      FROM public.jomkik_customer
      ${whereClause}
      `)) as any[];

      const query = `
      SELECT *
      FROM public.jomkik_customer
      ${whereClause}
      ORDER BY created_at ASC
      LIMIT ${paginationParams.take}
      OFFSET ${paginationParams.skip}
    `;
      const totalQuery = (await prisma.$queryRawUnsafe(query)) as any[];
      result = totalQuery;
      total = Number(totalQueryResult[0]?.count || 0);
    } else if (dateQuery) {
      const gte = dateQuery.gte.toISOString(); // Use timestamps directly for parameterized queries
      const lte = dateQuery.lte.toISOString();
      const totalQueryResult = (await prisma.$queryRawUnsafe(
        `
        SELECT COUNT(*) as count
        FROM public.jomkik_customer
        WHERE (created_at >= CAST($1 AS timestamp with time zone) 
        AND created_at <= CAST($2 AS timestamp with time zone))
      `,
        gte,
        lte
      )) as any[];

      const query = `
      SELECT *
      FROM public.jomkik_customer
      WHERE created_at >= TIMESTAMP '${dateQuery.gte.toISOString()}'
      AND created_at <= TIMESTAMP '${dateQuery.lte.toISOString()}'
      ORDER BY created_at ASC
      LIMIT ${paginationParams.take}
      OFFSET ${paginationParams.skip}
    `;

      const totalQuery = (await prisma.$queryRawUnsafe(query)) as any[];
      result = totalQuery;
      total = Number(totalQueryResult[0]?.count || 0);
    } else {
      // filter by date and pagination
      const totalQueryResult = (await prisma.$queryRaw`
      SELECT COUNT(*) as count FROM public.jomkik_customer`) as any[];
      total = Number(totalQueryResult[0]?.count || 0);

      result = (await prisma.$queryRaw`
        SELECT *
        FROM public.jomkik_customer
        ORDER BY created_at ASC
        LIMIT ${paginationParams.take}
        OFFSET ${paginationParams.skip}
      `) as any[];
    }

    const mapData = result.map((customer: any) => {
      return {
        ...customer,
        last_tier_upgrade_date:
          customer.last_tier_upgrade_date &&
          moment(customer.last_tier_upgrade_date).format('DD/MM/YYYY'),
        created_at:
          customer.created_at && moment(customer.created_at).format('DD/MM/YYYY'),
        token_used: customer.token_used.toString(),
        total_kiks: customer.total_kiks.toString(),
        balance_token: customer.balance_token.toString(),
        used_kiks: customer.used_kiks.toString(),
        balance_kiks: customer.balance_kiks.toString(),
      };
    });

    return {
      data: mapData,
      page: Number(page),
      pageSize: Number(pageSize),
      total: total,
    };
  } catch (error: any) {
    console.error('Error handling file upload:', error);
    return { success: false, data: null, error: 'File upload failed' };
  } finally {
    await prisma.$disconnect();
  }
}

export async function getUserActivity(data: UserActivityData) {
  return prismaByCompany(data.companyId).activity.create({
    data: {
      activity: data?.activity,
      comUserId: data?.companyUserId,
      companyId: data?.companyId,
      createdAt: new Date().toISOString(),
      metadata: data?.metaData,
    },
  });
}

export async function getCustomerFraudCases(
  filters: FraudCaseFilters
): Promise<{ data: any[] } | ErrorResponse> {
  const { companyId, status, type } = filters;

  try {
    const projectIds = await prismaByCompany(companyId).project.findMany({
      where: {
        companyId,
      },
      select: {
        id: true,
      },
    });

    const projectIdsArray = projectIds.map(project => project.id);

    const whereParam: Record<string, any> = {
      projectId: projectIdsArray.length ? { in: projectIdsArray } : undefined,
    };
    if (status && status !== 'All') {
      whereParam.status = status;
    }
    if (type) {
      whereParam.type = type;
    }

    const result = await prismaByCompany(companyId).fraudcase.findMany({
      where: whereParam,
      include: {
        companyUser: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            status: true,
          },
        },
        FraudCaseHistory: {
          select: {
            id: true,
          },
        },
      },
    });

    return {
      data: result,
    };
  } catch (error: any) {
    console.error('Error in getCustomerFraudCases:', error);
    return {
      message: error.message || 'Server error.',
      success: false,
      data: '',
    };
  }
}
