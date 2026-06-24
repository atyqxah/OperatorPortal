import { prismaByCompany } from '../utils/db.server';

export async function getRewardInstances(companyId: string, rewardId: string) {
  return prismaByCompany(companyId).reward.findUnique({
    select: {
      id: true,
      name: true,
      type: true,
      rewardInstances: {
        select: {
          id: true,
          value: true,
          status: true,
          isActive: true,
          expiredAt: true,
          usedAt: true,
          createdAt: true,
          updatedAt: true,
          rewardId: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      },
    },
    where: {
      id: rewardId,
      isActive: true,
    },
  });
}

export async function createRewardInstance(companyId: string, data: any) {
  return prismaByCompany(companyId).rewardInstance.create({ data });
}

export async function updateRewardInstance(companyId: string, id: string, data: any) {
  return prismaByCompany(companyId).rewardInstance.update({
    where: { id },
    data,
  });
}

export async function deleteRewardInstance(companyId: string, id: string) {
  return prismaByCompany(companyId).rewardInstance.delete({ where: { id } });
}
