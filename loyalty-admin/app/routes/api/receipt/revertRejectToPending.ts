import type { ActionFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';

import RbmqClient from '../../../rabbitmq/client';
import configQueue from '../../../rabbitmq/configQueue';
import { getSession } from '../../../session';
import { prismaByCompany } from '../../../utils/db.server';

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
    const updateData = await request.json();

    const receipt = await prismaByCompany(companyId).receipt.findUnique({
      where: { id: updateData?.id },
    });
    if (!receipt) {
      console.error('Error: Receipt not found');
      return json({ success: false, message: 'Error: Receipt not found' });
    }
    const receiptRemarks = [...(receipt?.remark || []), updateData?.remark];

    const campaignEntry = await prismaByCompany(companyId).campaignEntry.findUnique({
      where: {
        id: updateData?.campaignEntryId,
      },
      include: {
        campaign: true,
      },
    });

    if (!campaignEntry) {
      console.error('Error: Campaign entry not found');
      return json({ success: false, message: 'Error: Campaign entry not found' });
    }

    const campaignEntryRemarks = [...(campaignEntry?.remark || []), updateData?.remark];

    const selectedRewardIds = campaignEntry?.selectedRewardIds;
    if (!selectedRewardIds) {
      console.error('Error: Selected rewards not found in this campaign entry');
      return json({
        success: false,
        message: 'Error: Selected rewards not found in this campaign entry',
      });
    }

    // find rewards type voucher
    const rewards = await prismaByCompany(companyId).reward.findMany({
      where: {
        id: { in: selectedRewardIds },
      },
      select: { id: true, type: true },
    });
    if (!rewards) {
      console.error('Error: This Reward not exist');
      return json({ success: false, message: 'Error: This Reward not exist' });
    }

    const hasVoucherType = rewards.some(reward => reward.type === 'VOUCHER');

    const hasPoints = rewards.filter(
      reward => reward.type === 'WALLET_DYNAMIC' || reward.type === 'WALLET'
    );
    if (!hasPoints) {
      return json({
        success: false,
        message: 'Error: Only receipts with points can be reverted.',
      });
    }

    if (hasVoucherType) {
      let processRewards: any[] = [];
      let pushedRewardsCount = 0;
      await Promise.all(
        rewards.map(async reward => {
          if (reward.type === 'VOUCHER') {
            // checking for reward instance
            const rewardInstances = await prismaByCompany(
              companyId
            ).rewardInstance.findMany({
              where: {
                rewardId: reward.id,
                status: 'AVAILABLE',
              },
              select: {
                id: true,
                rewardId: true,
              },
            });

            if (!rewardInstances || rewardInstances.length === 0) {
              console.error('Error: No voucher found!');
              return json({
                success: false,
                message: 'Error: No voucher found!',
              });
            }

            processRewards.push(reward);
            pushedRewardsCount++;
          }
        })
      );

      if (processRewards && pushedRewardsCount > 0) {
        try {
          const transaction = await prismaByCompany(companyId).$transaction(
            async prisma => {
              // update receipt
              const updatedReceipt = await prisma.receipt.update({
                where: { id: updateData?.id },
                data: {
                  status: 'PENDING',
                  reason: '',
                  remark: receiptRemarks,
                },
              });
              // update campaign entry
              const updatedCampaignEntry = await prisma.campaignEntry.update({
                where: { id: campaignEntry.id },
                data: {
                  status: 'PENDING',
                  statusReward: 'AVAILABLE',
                  reason: '',
                  remark: campaignEntryRemarks,
                },
              });

              return {
                receiptId: updatedReceipt.id,
                campaignEntryId: updatedCampaignEntry.id,
              };
            }
          );

          if (transaction?.receiptId && transaction?.campaignEntryId) {
            const targetAction = campaignEntry?.campaign?.rewardDecision;
            // call worker to process reward instances
            if (targetAction === 'RESERVE') {
              let retryCount = 0;
              const maxRetries = 3;
              const comUserId = campaignEntry?.comUserId;
              const campaignEntryId = campaignEntry?.id;

              while (retryCount < maxRetries) {
                try {
                  await RbmqClient.initializeNonRPC();
                  await RbmqClient.channel.sendToQueue(
                    configQueue.queue.processCampaignRewardQ,
                    Buffer.from(
                      JSON.stringify({
                        companyId,
                        comUserId,
                        campaignEntryId,
                        targetAction,
                      })
                    ),
                    {
                      persistent: true,
                    }
                  );
                  return json({
                    success: true,
                    message: 'Receipt reverted successfully',
                  });
                } catch (error) {
                  console.error('Error process reverting receipt:', error);
                  return json({
                    success: false,
                    message: `Error process reverting receipt: ${error}`,
                  });
                }
              }
            } else {
              console.error('Error: Target action is not RESERVE');
              return json({
                success: false,
                message: 'Error : Target action is not RESERVE',
              });
            }
          } else {
            console.error('Error: Transactions failed!');
            return json({
              success: true,
              message: 'Error: Transactions failed!',
            });
          }
        } catch (error) {
          console.error('Error process reverting receipt: ', error);
          return json({
            success: false,
            message: `Error process reverting receipt: ${error}`,
          });
        }
      }
    } else {
      try {
        await prismaByCompany(companyId).$transaction(async prisma => {
          // update receipt
          await prisma.receipt.update({
            where: { id: updateData?.id },
            data: {
              status: 'PENDING',
              reason: '',
              remark: receiptRemarks,
            },
          });
          // update campaign entry
          await prisma.campaignEntry.update({
            where: { id: campaignEntry.id },
            data: {
              status: 'PENDING',
              statusReward: 'AVAILABLE',
              reason: '',
              remark: campaignEntryRemarks,
            },
          });
        });
        return json({
          success: true,
          message: 'Receipt reverted successfully',
        });
      } catch (error) {
        console.error('Error process reverting receipt: ', error);
        return json({
          success: false,
          message: `Error process reverting receipt: ${error}`,
        });
      }
    }
  } catch (error) {
    console.error('Error reverting campaign entry:', error);
    return json({
      success: false,
      message: 'An error occurred while processing your request',
    });
  }
};
