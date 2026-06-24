import { prismaByCompany } from '../utils/db.server';

interface RequestBody {
  companyId: string;
  queryParam: {
    campaignId?: string;
    [key: string]: any;
  };
  filterQuery: {
    [key: string]: boolean;
  };
}

interface Retailer {
  [key: string]: any;
}

interface Brand {
  id: string;
}

export async function getRetailers(reqBody: RequestBody): Promise<Retailer[]> {
  const { companyId, queryParam, filterQuery } = reqBody;

  const haleonGt = await prismaByCompany(companyId).campaign.findMany({
    where: {
      description: {
        contains: '(HaleonGT)',
        mode: 'insensitive', // This makes the search case-insensitive
      },
    },
    select: {
      id: true,
    },
  });

  const haleonGtIds = haleonGt.map(campaign => campaign?.id);

  if (queryParam.campaignId && haleonGtIds.includes(queryParam.campaignId)) {
    const GTretailers = await prismaByCompany(companyId).retailer.findMany({
      where: {
        channel: {
          in: ['GT', 'GT/MA', 'MA'],
        },
      },
      select: {
        ...filterQuery,
      },
      orderBy: {
        name: 'asc',
      },
    });

    return GTretailers;
  }

  const retailers = await prismaByCompany(companyId).retailer.findMany({
    where: queryParam,
    select: {
      ...filterQuery,
    },
    orderBy: {
      name: 'asc',
    },
  });

  return retailers;
}

export async function getBrandById(
  companyId: string,
  brandId: string
): Promise<Brand | null> {
  return prismaByCompany(companyId).brand.findUnique({
    where: {
      id: brandId,
    },
  });
}
