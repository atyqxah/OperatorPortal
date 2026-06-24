import { Campaign, CampaignType, Prisma } from '@prisma/client';

import { prismaByCompany } from '../utils/db.server';

export type FilterStatus = 'active' | 'inactive';

type CampaignSelectFields = Pick<
  Campaign,
  | 'id'
  | 'name'
  | 'description'
  | 'imageUrl'
  | 'isActive'
  | 'startAt'
  | 'endAt'
  | 'type'
  | 'rewardId'
  | 'rewardDecision'
  | 'config'
>;

export function getCampaigns(
  companyId: string,
  type?: string,
  filterStatus?: FilterStatus
): Promise<CampaignSelectFields[]> {
  const today = new Date();

  // Define the condition for active and inactive campaigns
  let queryActiveness: Record<string, any> = {};

  if (filterStatus === 'active') {
    queryActiveness = {
      endAt: {
        gte: today, // Campaigns that end on or after today
      },
    };
  } else if (filterStatus === 'inactive') {
    queryActiveness = {
      endAt: {
        lt: today, // Campaigns that end before today
      },
    };
  }

  return prismaByCompany(companyId).campaign.findMany({
    where: {
      companyId: companyId,
      type: CampaignType[type as keyof typeof CampaignType] || CampaignType.RECEIPT,
      ...queryActiveness,
    },
    select: {
      id: true,
      name: true,
      description: true,
      imageUrl: true,
      isActive: true,
      startAt: true,
      endAt: true,
      type: true,
      rewardId: true,
      rewardDecision: true,
      config: true,
      projectId: true,
      project: {
        select: {
          name: true,
          config: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}

export function getCampaignConfig(
  companyId: string,
  campaignId: string
): Promise<{ config: any } | null> {
  return prismaByCompany(companyId).campaign.findUnique({
    where: {
      id: campaignId,
    },
    select: {
      config: true,
    },
  });
}

export async function createCampaign(
  companyId: string,
  data: Pick<
    Prisma.CampaignCreateInput,
    | 'name'
    | 'description'
    | 'imageUrl'
    | 'isActive'
    | 'startAt'
    | 'endAt'
    | 'type'
    | 'rewardId'
    | 'rewardDecision'
    | 'config'
  >
): Promise<Campaign> {
  return prismaByCompany(companyId).campaign.create({
    data: {
      ...data,
      companyId,
    },
  });
}

export async function updateCampaign(
  companyId: string,
  id: string,
  data: Prisma.CampaignUpdateInput
): Promise<Campaign> {
  return prismaByCompany(companyId).campaign.update({ where: { id }, data });
}

export async function deleteCampaign(companyId: string, id: string): Promise<Campaign> {
  return prismaByCompany(companyId).campaign.delete({ where: { id } });
}

export async function updateCampaignEntry(
  companyId: string,
  campaignEntryId: string,
  data: Prisma.CampaignEntryUpdateInput
): Promise<any> {
  return prismaByCompany(companyId).campaignEntry.update({
    where: { id: campaignEntryId },
    data,
  });
}
