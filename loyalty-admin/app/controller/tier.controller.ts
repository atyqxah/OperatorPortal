import { Prisma, Tier } from '@prisma/client';

import { prismaByCompany } from '../utils/db.server';

type TierSelectFields = Pick<
  Tier,
  | 'id'
  | 'name'
  | 'level'
  | 'minUnits'
  | 'multiplier'
  | 'companyId'
  | 'isActive'
  | 'createdAt'
  | 'updatedAt'
>;

export function getTiersByCompanyId(companyId: string): Promise<TierSelectFields[]> {
  return prismaByCompany(companyId).tier.findMany({
    where: {
      deletedAt: null,
    },
    select: {
      id: true,
      name: true,
      level: true,
      minUnits: true,
      multiplier: true,
      companyId: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: {
      level: 'asc',
    },
  });
}

export async function createTierByCompanyId(
  companyId: string,
  data: Pick<
    Prisma.TierCreateInput,
    'name' | 'level' | 'multiplier' | 'minUnits' | 'isActive'
  >
): Promise<Tier> {
  return prismaByCompany(companyId).tier.create({
    data: {
      ...data,
      companyId,
    },
  });
}

export async function updateTierByCompanyId(
  companyId: string,
  { id, ...updateData }: { id: string } & Prisma.TierUpdateInput
): Promise<Tier> {
  console.log({ id, ...updateData });

  return prismaByCompany(companyId).tier.update({
    where: { id },
    data: updateData,
  });
}

export async function softDeleteTierByCompanyId(
  companyId: string,
  id: string
): Promise<Tier> {
  return prismaByCompany(companyId).tier.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}

export async function deleteTierByCompanyId(
  companyId: string,
  id: string
): Promise<Tier> {
  return prismaByCompany(companyId).tier.delete({ where: { id } });
}
