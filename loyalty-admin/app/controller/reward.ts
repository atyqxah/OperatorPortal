import {
  Campaign,
  CampaignType,
  Prisma,
  Reward,
  RewardInstance,
  RewardType,
  StatusReward,
  VoucherType,
} from '@prisma/client';

import { prismaByCompany } from '../utils/db.server';

interface GetVoucherSummaryRequest {
  companyId: string;
  campaignId: string;
}

interface RewardInfo {
  type: string;
  allocation: number | null;
  remaining: number;
  used: number;
  reserved: number;
}

type RewardWithInstances = Prisma.RewardGetPayload<{
  select: {
    id: true;
    name: true;
    type: true;
    voucherType: true;
    qtyMax: true;
    rewardInstances: {
      select: {
        status: true;
      };
    };
  };
}>;

interface GetVoucherSummaryResponse {
  rewardInfo: RewardInfo[];
  allRewards: RewardWithInstances[];
}

interface CampaignConfigType {
  missionConfig?: {
    uploadReceipt?: {
      campaignIds?: string[];
    };
  };
}

interface CampaignSelect extends Pick<Campaign, 'id' | 'rewardId' | 'rewardOptionIds'> {
  config: CampaignConfigType | null;
}

export function getRewards(companyId: string): Promise<Reward[]> {
  return prismaByCompany(companyId).reward.findMany({
    where: {
      deletedAt: null,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}

export const getVoucherSummaryByCompany = async (
  reqBody: GetVoucherSummaryRequest
): Promise<GetVoucherSummaryResponse> => {
  const { companyId, campaignId } = reqBody;

  const campaigns: CampaignSelect[] = (await prismaByCompany(companyId).campaign.findMany(
    {
      where: {
        deletedAt: null,
        type: {
          not: CampaignType.WRAPPER,
        },
      },

      select: {
        id: true,
        config: true,
        rewardId: true,
        rewardOptionIds: true,
      },
    }
  )) as CampaignSelect[];

  const tempArr: string[] = [];
  campaigns.forEach(campaign => {
    if (
      campaign.id === campaignId ||
      campaign.config?.missionConfig?.uploadReceipt?.campaignIds?.includes(campaignId)
    ) {
      const { rewardId, rewardOptionIds } = campaign;

      if (rewardId) {
        tempArr.push(rewardId);
      }
      if (rewardOptionIds.length) {
        tempArr.push(...rewardOptionIds);
      }
    }
  });

  const uniqueRewardIds = new Set(tempArr);
  const uniqueRewardIdsArray = [...uniqueRewardIds];

  const targetRewards: RewardWithInstances[] = await prismaByCompany(
    companyId
  ).reward.findMany({
    where: {
      deletedAt: null,
      id: {
        in: uniqueRewardIdsArray,
      },
    },
    select: {
      id: true,
      name: true,
      qtyMax: true,
      voucherType: true,
      type: true,
      rewardInstances: {
        where: {
          deletedAt: null,
          isActive: true,
          value: {
            not: 'PLACEHOLDER',
          },
        },
        select: {
          status: true,
        },
      },
    },
  });

  const rewardInfo: RewardInfo[] = targetRewards.map(reward => {
    const { name, qtyMax, rewardInstances } = reward;
    const usedQty = rewardInstances.filter(
      rewardInstance => rewardInstance.status === StatusReward.REWARDED
    ).length;

    const reservedQty = rewardInstances.filter(
      rewardInstance => rewardInstance.status === StatusReward.RESERVED
    ).length;

    const availableQty = rewardInstances.filter(
      rewardInstance => rewardInstance.status === StatusReward.AVAILABLE
    ).length;

    return {
      type: name ?? 'Unknown',
      allocation: qtyMax,
      remaining: availableQty,
      used: usedQty,
      reserved: reservedQty,
    };
  });

  return { rewardInfo, allRewards: targetRewards };
};

export async function createReward(
  companyId: string,
  data: Omit<Reward, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Reward> {
  return prismaByCompany(companyId).reward.create({ data });
}

export async function updateReward(
  companyId: string,
  id: string,
  data: Partial<Omit<Reward, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<Reward> {
  return prismaByCompany(companyId).reward.update({ where: { id }, data });
}

export async function deleteReward(companyId: string, id: string): Promise<Reward> {
  return prismaByCompany(companyId).reward.delete({ where: { id } });
}
