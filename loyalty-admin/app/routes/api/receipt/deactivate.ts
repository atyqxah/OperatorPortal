import type { ActionFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { prismaByCompany } from '~/utils/db.server';

import { getSession } from '../../../session';

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== 'POST') {
    return json({ success: false, message: 'Error: Method not allowed' });
  }

  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  if (!companyId) {
    return json({ success: false, message: 'Error: Invalid Company ID' });
  }

  try {
    const data = await request.json();

    const { campaignEntryId, receiptId, remarks } = data;

    const receipt = await prismaByCompany(companyId).receipt.findUnique({
      where: { id: receiptId },
    });
    if (!receipt) {
      console.error('Error: Receipt not found');
      return json({ success: false, message: 'Error: Receipt not found' });
    }
    const receiptRemarks = [...(receipt?.remark || []), ...remarks];

    const campaignEntry = await prismaByCompany(companyId).campaignEntry.findUnique({
      where: {
        id: campaignEntryId,
      },
      include: {
        campaign: true,
      },
    });

    if (!campaignEntry) {
      console.error('Error: Campaign entry not found');
      return json({ success: false, message: 'Error: Campaign entry not found' });
    }

    const campaignEntryRemarks = [...(campaignEntry?.remark || []), ...remarks];

    const campaignEntryData = await prismaByCompany(companyId).campaignEntry.findUnique({
      where: {
        id: campaignEntryId,
      },
      select: {
        rewardInstanceIds: true,
        selectedRewardIds: true,
      },
    });

    const result = await prismaByCompany(companyId).$transaction(async prisma => {
      if (campaignEntryData && campaignEntryData?.rewardInstanceIds?.length > 0) {
        const rewardInstanceIds = await prisma.rewardInstance.findMany({
          where: {
            id: {
              in: campaignEntryData?.rewardInstanceIds,
            },
            rewardId: {
              in: campaignEntryData?.selectedRewardIds,
            },
          },
          include: {
            reward: {
              select: {
                id: true,
                type: true,
              },
            },
          },
        });

        const hasRewarded = rewardInstanceIds.some(
          instance =>
            instance?.status === 'REWARDED' && instance?.reward?.type === 'VOUCHER'
        );

        if (hasRewarded) {
          return json({ success: false, message: 'Error: Voucher already rewarded' });
        } else {
          await prisma.rewardInstance.updateMany({
            where: {
              id: {
                in: campaignEntryData?.rewardInstanceIds,
              },
              status: {
                not: 'REWARDED',
              },
            },
            data: {
              status: 'AVAILABLE',
            },
          });

          await prisma.campaignEntry.update({
            where: {
              id: campaignEntryId,
            },
            data: {
              rewardInstanceIds: [],
            },
          });
        }
      }

      await prisma.receipt.update({
        where: {
          id: receiptId,
        },
        data: {
          isActive: false,
          deletedAt: new Date(),
          remark: receiptRemarks,
        },
      });

      await prisma.campaignEntry.update({
        where: {
          id: campaignEntryId,
        },
        data: {
          isActive: false,
          deletedAt: new Date(),
          remark: campaignEntryRemarks,
        },
      });

      return json({ success: true, message: 'Receipt deactivated successfully' });
    });
    return result;
  } catch (error) {
    return json({ success: false, message: 'Error: Failed to deactivate receipt' });
  }
};
