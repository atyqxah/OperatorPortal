import { CampaignEntry, WalletHistory } from '@prisma/client';
import type { ActionFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';

import {
  getCustomerTierHistoryById,
  getTiersByCompanyId,
} from '../../../controller/customers.controller.js';
import { getSession } from '../../../session';
import { prismaByCompany } from '../../../utils/db.server';

const checkTierStatus = (
  tierHistories: string | any[],
  tiers: any[],
  balance: number
) => {
  if (!tierHistories.length) return 'No tier history available';

  const sortedTiers = tiers.sort(
    (a: { level: number }, b: { level: number }) => a.level - b.level
  );

  for (let i = 0; i < sortedTiers.length; i++) {
    const tier = sortedTiers[i];
    const nextTier = sortedTiers[i + 1];
    const maxPoints = nextTier ? nextTier.minUnits - 1 : Infinity;

    if (balance >= tier.minUnits && balance <= maxPoints) {
      return tier.name;
    }
  }
  return 'Unknown Tier';
};

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== 'POST') {
    return json({ success: false, message: 'Method not allowed' });
  }

  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  if (!companyId) {
    return json({ success: false, message: 'Invalid Company ID' });
  }

  try {
    const updateData = await request.json();

    const receipt = await prismaByCompany(companyId).receipt.findFirst({
      where: { id: updateData?.id },
    });
    if (!receipt) {
      return json({ success: false, message: 'Receipt not found' });
    }

    const receiptRemarks = [...(receipt?.remark || []), updateData?.remark];

    const campaignEntry = await prismaByCompany(companyId).campaignEntry.findFirst({
      where: { id: updateData?.campaignEntryId },
    });
    if (!campaignEntry) {
      return json({ success: false, message: 'Campaign entry not found' });
    }

    const campaignEntryRemarks = [...(campaignEntry?.remark || []), updateData?.remark];
    console.log('campaignEntry?.selectedRewardIds :', campaignEntry?.selectedRewardIds);
    const selectedRewardIds = campaignEntry?.selectedRewardIds;
    if (!selectedRewardIds) {
      return json({ success: false, message: 'Rewards not found' });
    }

    // Step 1: Get the campaign details to check for projectId
    const campaign = await prismaByCompany(companyId).campaign.findFirst({
      where: {
        id: campaignEntry.campaignId,
        deletedAt: null,
      },
      select: {
        id: true,
        projectId: true,
        type: true,
      },
    });

    if (!campaign) {
      return json({ success: false, message: 'Campaign not found' });
    }

    // Step 2: Collect all reward IDs that need to be checked
    const allRewardIdsToCheck: string[] = [...selectedRewardIds];

    // If campaign has a projectId, add rewards from GENERAL & MISSION campaigns in the project
    if (campaign.projectId) {
      const campaignsInProject = await prismaByCompany(companyId).campaign.findMany({
        where: {
          projectId: campaign.projectId,
          deletedAt: null,
          type: { in: ['GENERAL', 'MISSION'] },
        },
        select: {
          id: true,
          name: true,
          type: true,
          rewardId: true,
          rewardOptionIds: true,
        },
      });

      campaignsInProject.forEach(campaignInProject => {
        if (campaignInProject.rewardId) {
          allRewardIdsToCheck.push(campaignInProject.rewardId);
        }

        if (
          campaignInProject.rewardOptionIds &&
          Array.isArray(campaignInProject.rewardOptionIds)
        ) {
          allRewardIdsToCheck.push(...campaignInProject.rewardOptionIds);
        }
      });
    }

    // Remove duplicates
    const uniqueRewardIds = [...new Set(allRewardIdsToCheck)];

    // Step 3: Single query to get all rewards (both for validation and restriction checks)
    const allRewards = await prismaByCompany(companyId).reward.findMany({
      where: { id: { in: uniqueRewardIds }, deletedAt: null },
      select: { id: true, type: true },
    });

    if (!allRewards.length) {
      return json({ success: false, message: 'Error: Rewards not found!' });
    }

    // Step 4: Check for restricted rewards (VOUCHER/PRODUCT types)
    const hasRestrictedRewards = allRewards.some(
      reward => reward.type === 'VOUCHER' || reward.type === 'PRODUCT'
    );

    if (hasRestrictedRewards) {
      const restrictedRewards = allRewards.filter(
        reward => reward.type === 'VOUCHER' || reward.type === 'PRODUCT'
      );
      const restrictedTypes = [
        ...new Set(restrictedRewards.map(r => r.type.toLowerCase())),
      ].join(' or ');

      const errorMessage = campaign.projectId
        ? `Error: This campaign is part of a project that includes ${restrictedTypes} rewards, which cannot be moved to pending`
        : `Error: This campaign includes ${restrictedTypes} rewards, which cannot be moved to pending`;

      return json({
        success: false,
        message: errorMessage,
      });
    }

    // Step 5: Check if current receipt rewards include points (only check selected rewards)
    const selectedRewards = allRewards.filter(reward =>
      selectedRewardIds.includes(reward.id)
    );

    const allowedRewards = selectedRewards.filter(
      reward => reward.type === 'WALLET_DYNAMIC' || reward.type === 'WALLET'
    );

    if (allowedRewards.length === 0) {
      return json({
        success: false,
        message: 'Error: Only receipts with points can be reverted.',
      });
    }

    // Step 6: Get company user details
    const comUser = await prismaByCompany(companyId).companyUser.findFirst({
      where: { id: campaignEntry?.comUserId },
      include: {
        tier: true,
      },
    });
    if (!comUser) {
      return json({ success: false, message: 'Error: User not found!' });
    }

    // Step 7: Fetch wallet history for current campaign entry
    const affectedWalletHistory = await prismaByCompany(companyId).walletHistory.findMany(
      {
        where: {
          isActive: true,
          deletedAt: null,
          OR: [{ sourceId: campaignEntry?.id }, { campaignEntryId: campaignEntry?.id }],
        },
      }
    );
    if (!affectedWalletHistory.length) {
      return json({
        success: false,
        message: 'Error: Wallet history not found!',
      });
    }

    // Step 8: Check if user has enough points to revert status to PENDING
    const totalValueWalletHistory = affectedWalletHistory.reduce(
      (sum, entry) => sum + entry.value,
      0
    );
    if (comUser.totalUnitsBalance < totalValueWalletHistory) {
      return json({
        success: false,
        message: `Error: Not enough points to revert. User has ${comUser.totalUnitsBalance}, required: ${totalValueWalletHistory}.`,
      });
    }

    // Step 9: Check tier status before and after deduction
    const tierHistories = await getCustomerTierHistoryById(comUser.id, companyId);
    const tiers = await getTiersByCompanyId(companyId);

    const newBalance = comUser.totalUnitsBalance - totalValueWalletHistory;
    const newTierStatus = checkTierStatus(tierHistories, tiers, newBalance);

    const currentTier = comUser.tier
      ? tiers.find((t: any) => t.id === comUser.tierId)
      : null;
    const newTier = tiers.find((t: any) => t.name === newTierStatus);

    const latestTierHistory = tierHistories.filter(
      (th: any) => th.tierId === comUser.tierId
    )[0];

    // Step 10: Check if user's tier will change
    const needsTierDowngrade =
      currentTier &&
      newTier &&
      newTier.level !== null &&
      currentTier.level !== null &&
      newTier.level < currentTier.level;

    console.log('Tier Upgrade Info:', { needsTierDowngrade, currentTier, newTier });

    // Step 11: If tier downgrade is needed, find tier upgrade bonus campaign entries to cancel
    let tierUpgradeBonusCampaignEntry:
      | (CampaignEntry & { walletHistories: WalletHistory[] })
      | null = null;
    let totalTierUpgradeBonusValue = 0;

    if (needsTierDowngrade && currentTier && newTier) {
      const tierUpgradeBonusCampaignId = currentTier.tierUpgradeBonusCampaignId;

      if (tierUpgradeBonusCampaignId) {
        // Find campaign entries that belong to this tier upgrade bonus campaign
        tierUpgradeBonusCampaignEntry = await prismaByCompany(
          companyId
        ).campaignEntry.findFirst({
          where: {
            comUserId: comUser.id,
            campaignId: tierUpgradeBonusCampaignId,
            deletedAt: null,
          },
          orderBy: {
            createdAt: 'desc',
          },
          include: {
            walletHistories: {
              take: 1, // Get the most recent wallet history
            },
          },
        });

        totalTierUpgradeBonusValue =
          tierUpgradeBonusCampaignEntry?.walletHistories?.[0]?.value || 0;

        console.log('Tier Upgrade Bonus Campaign Entry:', {
          tierUpgradeBonusCampaignEntry,
          totalTierUpgradeBonusValue,
        });
      }
    }

    // Step 12: Check if user has enough points for both reversions
    const totalDeductionRequired = totalValueWalletHistory + totalTierUpgradeBonusValue;
    if (comUser.totalUnitsBalance < totalDeductionRequired) {
      return json({
        success: false,
        message: `Error: Not enough points to revert. User has ${comUser.totalUnitsBalance}, required: ${totalDeductionRequired} (${totalValueWalletHistory} for campaign + ${totalTierUpgradeBonusValue} for tier downgrades).`,
      });
    }

    let updatedEarnedLastCycle =
      comUser.totalUnitsEarnedLastCycle - totalDeductionRequired;

    if (currentTier && currentTier.minUnits !== null && updatedEarnedLastCycle < 0) {
      updatedEarnedLastCycle = currentTier.minUnits + updatedEarnedLastCycle;
    }

    console.log('Calculation:', {
      totalDeductionRequired,
      updatedEarnedLastCycle,
    });

    // Step 13: Perform database updates within a transaction
    await prismaByCompany(companyId).$transaction(async prisma => {
      // Deactivate the receipt campaign entry wallet history
      const updatedWalletHistory = await prisma.walletHistory.updateMany({
        where: {
          id: {
            in: affectedWalletHistory.map(e => e.id),
          },
          comUserId: comUser.id,
          isActive: true,
        },
        data: {
          isActive: false,
          deletedAt: new Date(),
        },
      });

      // Update receipt status
      const updatedReceipt = await prisma.receipt.update({
        where: { id: updateData?.id },
        data: {
          status: 'PENDING',
          items: [],
          amount: 0,
          remark: receiptRemarks,
        },
      });

      // Update campaign entry status
      const updatedCampaignEntry = await prisma.campaignEntry.update({
        where: { id: campaignEntry.id },
        data: {
          status: 'PENDING',
          totalReceiptAmount: 0,
          statusReward: 'AVAILABLE',
          rewardInstanceIds: [],
          remark: campaignEntryRemarks,
        },
      });

      // Update company user based on whether tier downgrade is needed
      if (!needsTierDowngrade) {
        const updatedComUser = await prisma.companyUser.update({
          where: { id: comUser.id },
          data: {
            totalUnitsBalance: { decrement: totalValueWalletHistory },
            totalUnitsEarnedLifetime: { decrement: totalValueWalletHistory },
            totalUnitsEarnedLastCycle: Math.max(
              0,
              comUser.totalUnitsEarnedLastCycle - totalValueWalletHistory
            ),
          },
        });

        console.log('Approved Move To Pending Result:', {
          needsTierDowngrade,
          updatedWalletHistory,
          updatedReceipt,
          updatedCampaignEntry,
          updatedComUser,
        });
      } else {
        if (
          tierUpgradeBonusCampaignEntry &&
          newTier &&
          comUser.tierId &&
          latestTierHistory
        ) {
          // Deactivate the tier upgrade bonus campaign entries
          const updatedTierUpgradeBonusCampaignEntry = await prisma.campaignEntry.update({
            where: {
              id: tierUpgradeBonusCampaignEntry.id,
              deletedAt: null,
            },
            data: {
              status: 'CANCELLED',
              statusReward: 'AVAILABLE',
              isActive: false,
              deletedAt: new Date(),
            },
          });

          const tierWalletHistoryId = tierUpgradeBonusCampaignEntry.walletHistories[0].id;
          const updatedTierWalletHistory = await prisma.walletHistory.update({
            where: {
              id: tierWalletHistoryId,
              comUserId: comUser.id,
              isActive: true,
              deletedAt: null,
            },
            data: {
              isActive: false,
              deletedAt: new Date(),
            },
          });

          const updatedComUser = await prisma.companyUser.update({
            where: { id: comUser.id },
            data: {
              totalUnitsBalance: { decrement: totalDeductionRequired },
              totalUnitsEarnedLifetime: { decrement: totalDeductionRequired },
              totalUnitsEarnedLastCycle: updatedEarnedLastCycle,
              tierId: newTier.id,
              lastTierUpgradeDate: null,
            },
          });

          const updatedTierHistory = await prisma.tierHistory.update({
            where: { id: latestTierHistory.id },
            data: { deletedAt: new Date() },
          });

          console.log('Approved Move To Pending Result:', {
            needsTierDowngrade,
            updatedWalletHistory,
            updatedReceipt,
            updatedCampaignEntry,
            updatedTierUpgradeBonusCampaignEntry,
            updatedTierWalletHistory,
            updatedComUser,
            updatedTierHistory,
          });
        }
      }
    });

    return json({
      success: true,
      message: `Receipt reverted successfully ${needsTierDowngrade ? `and tier downgraded from ${currentTier.name} to ${newTier.name}` : ''}`,
    });
  } catch (error) {
    console.error('Error:', error);
    return json(
      {
        success: false,
        message: 'Error: An error occurred while processing your request',
      },
      { status: 500 }
    );
  }
};
