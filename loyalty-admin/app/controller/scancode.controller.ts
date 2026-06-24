import { prismaByCompany } from '../utils/db.server';

export async function getScanCode(
  companyId: string | undefined,
  campaignId: string,
  pagination: {
    page: number;
    pageSize: number;
  }
) {
  let { page, pageSize } = pagination ?? {};

  if (!page) page = 1;
  if (!pageSize) pageSize = 100;

  const paginationParams = {
    take: Number(pageSize),
    skip: (Number(page) - 1) * Number(pageSize),
  };

  if (!companyId) {
    throw new Error('companyId is required');
  }

  const total = await prismaByCompany(companyId).scancodeEntry.count({
    where: {
      campaignId,
      deletedAt: null,
    },
  });

  const result = await prismaByCompany(companyId).scancodeEntry.findMany({
    where: {
      campaignId,
      deletedAt: null,
    },
    orderBy: {
      createdAt: 'desc',
    },
    ...paginationParams,
  });

  /* console.info({
    page: Number(page),
    pageSize: Number(pageSize),
    total: Number(total)
  }) */

  return {
    data: result,
    page: Number(page),
    pageSize: Number(pageSize),
    total: Number(total),
  };
}

export async function createScanCode(companyId: string, data: any) {
  return prismaByCompany(companyId).scancodeEntry.create({ data });
}

export async function createBulkScanCode(companyId: any, data: { [k: string]: any }[]) {
  return prismaByCompany(companyId).scancodeEntry.createMany({
    data,
    skipDuplicates: true,
  });
}

export async function updateScanCode(companyId: string, id: string, data: any) {
  return prismaByCompany(companyId).scancodeEntry.update({
    where: { id },
    data,
  });
}

export async function deleteScanCode(companyId: string, id: string) {
  return prismaByCompany(companyId).scancodeEntry.delete({ where: { id } });
}
