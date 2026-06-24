import { prismaByCompany } from '../utils/db.server';

export function getBrands(companyId: string) {
  return prismaByCompany(companyId).brand.findMany({
    where: {
      deletedAt: null,
    },
    orderBy: {
      name: 'asc',
    },
  });
}

export function getBrandById(companyId: string, brandId: string) {
  return prismaByCompany(companyId).brand.findUnique({
    where: {
      id: brandId,
    },
  });
}
