import { RewardDecision, RewardType, StatusReceipt, Statuses } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import moment from 'moment';
import { WebhookEventType } from '~/consts/webhook.const';

import RbmqClient from '../rabbitmq/client';
import configQueue from '../rabbitmq/configQueue';
import rbmq1wayClient from '../rabbitmq/rbmq1way';
import { db, prismaByCompany } from '../utils/db.server';
import notificationService from './notification.service';
import { dispatchWebhookFunction } from './webhookFunc';

// Define interfaces for better type safety
interface ApproveReceiptAndRewardReqBody {
  companyId: string;
  campaignId: string;
  campaignEntryId: string;
  receiptId: string;
  comUserId: string;
  validatorId: string;
  retailerId: string;
}

interface RejectReceiptParams {
  companyId: string;
  campaignId: string;
  campaignEntryId: string;
  reason: string;
  validatorId: string;
  receiptId: string;
}

interface ValidationResult {
  success: boolean;
  message: string;
}

interface RpcResult extends ValidationResult {
  [key: string]: any;
}

interface CompanyUser {
  id: string;
  email?: string;
  phone?: string;
  name?: string;
  registeredByRetailerId?: string;
  registerSource?: {
    referralCode?: string;
    firstPurchase?: boolean;
  };
}

interface Receipt {
  id: string;
  status: StatusReceipt;
  amount?: Decimal;
  currency?: string;
  invoiceNo?: string;
  receiptDate?: Date;
  retailerId?: string;
  comUserId?: string;
  campaignEntry?: {
    id: string;
    totalReceiptAmount?: Decimal;
    status?: StatusReceipt;
    rewardInstanceIds?: string[];
    selectedRewardIds?: string[];
  };
}

interface Campaign {
  id: string;
  companyId: string;
  projectId?: string;
  rewardDecision?: RewardDecision;
  config?: {
    minAmountPerEntry?: number;
    rewardOptionRules?: any;
    haveCampaignWrapper?: boolean;
    registerByRetailerUponValidated?: boolean;
    missionCampaignIds?: string[];
  };
}

// interface RewardInstance {
//   id: string;
//   value: string;
//   status?: string;
// }

interface ConfigReferral {
  triggerCondition: string;
  firstReceiptCampaignId: string;
}

// enum TargetAction {
//   APPROVE = 'SYSTEM',
//   RESERVE = 'RESERVE',
// }

class ReceiptService {
  /**
   * Validates a receipt before approval
   * @param companyId The company ID
   * @param campaignId The campaign ID
   * @param receiptId The receipt ID
   * @returns Validation result object
   */
  async validateReceipt(
    companyId: string,
    campaignId: string,
    receiptId: string
  ): Promise<ValidationResult> {
    try {
      const [campaign, targetReceipt] = await Promise.all([
        prismaByCompany(companyId).campaign.findUnique({
          where: { id: campaignId },
          select: {
            id: true,
            companyId: true,
            config: true,
          },
        }) as Promise<Campaign | null>,
        prismaByCompany(companyId).receipt.findUnique({
          where: { id: receiptId },
          select: {
            id: true,
            amount: true,
            currency: true,
            invoiceNo: true,
            receiptDate: true,
            retailerId: true,
            status: true,
            remark: true,
            campaignEntry: {
              select: {
                id: true,
                totalReceiptAmount: true,
                status: true,
                remark: true,
              },
            },
          },
        }) as Promise<Receipt | null>,
      ]);
      // Check if any remark is content Bypass by then set variable to true
      let bypassRemark = false;
      if (targetReceipt?.campaignEntry?.remark) {
        const hasBypassRemark = targetReceipt.campaignEntry.remark.some(
          remark => typeof remark === 'string' && remark.startsWith('Bypass by')
        );

        if (hasBypassRemark) {
          bypassRemark = true;
          console.log('Bypass remark found, skipping validation company duplication.');
        }
      }
      if (!targetReceipt) {
        return {
          success: false,
          message: 'Invalid receipt ID',
        };
      }

      // Check if receipt is already approved
      if (targetReceipt.status === StatusReceipt.APPROVED) {
        return {
          success: false,
          message: 'Receipt is already approved',
        };
      }

      // Check if receipt meets the minAmountPerEntry requirement
      if (campaign?.config?.minAmountPerEntry) {
        if (!targetReceipt.amount) {
          return {
            success: false,
            message: 'Receipt amount is null',
          };
        }

        const minAmountPerEntry = new Decimal(campaign.config.minAmountPerEntry);

        // Check if receipt amount is less than minAmountPerEntry
        if (targetReceipt.amount.lessThan(minAmountPerEntry)) {
          return {
            success: false,
            message: `Receipt amount is less than required min amount: ${minAmountPerEntry}`,
          };
        }
      }

      const { amount, invoiceNo, receiptDate, campaignEntry } = targetReceipt;
      const { totalReceiptAmount } = campaignEntry ?? {};

      if (!totalReceiptAmount) {
        return {
          success: false,
          message: 'totalReceiptAmount is not filled up',
        };
      }

      if (!amount) {
        return {
          success: false,
          message: 'Target receipt.amount is not filled up',
        };
      }

      // Check for duplicate receipts
      const receipts = await prismaByCompany(companyId).receipt.findMany({
        where: {
          invoiceNo: {
            equals: invoiceNo,
            mode: 'insensitive',
          },
          id: {
            not: {
              equals: receiptId,
            },
          },
          deletedAt: null,
          isActive: true,
          companyId,
          status: StatusReceipt.APPROVED,
        },
        select: {
          id: true,
          amount: true,
          currency: true,
          invoiceNo: true,
          receiptDate: true,
          retailerId: true,
          status: true,
          companyUser: {
            select: {
              email: true,
              phone: true,
            },
          },
          campaignEntry: {
            select: {
              campaign: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      });

      console.log('receiptId duplicate checking -----', receiptId);
      if (receipts.length > 0) {
        let duplicateMessage = '';
        let duplicateReceipts = [];
        // with the given targetReceipt, check if there is any receipt that has the same amount, currency, receiptDate
        const isDuplicate = receipts.some(receipt => {
          console.log('checking conditions:', {
            isSameAmount: receipt.amount?.equals(amount as Decimal),
            receiptDate: moment(receiptDate).isSame(receipt.receiptDate, 'day'),
            retailerId: receipt.retailerId === targetReceipt.retailerId,
          });

          if (
            receipt.amount?.equals(amount as Decimal) &&
            moment(receipt.receiptDate).isSame(receiptDate as Date, 'day') &&
            receipt.retailerId === targetReceipt.retailerId
          ) {
            duplicateReceipts.push(receipt);
            duplicateMessage += `Duplicate detected receipt in Campaign ${duplicateReceipts[0].campaignEntry.campaign.name} | `;
            // duplicateMessage += 'Duplicate detected >> ';
            if (receipt.amount?.equals(amount)) {
              duplicateMessage += 'amount: ' + amount;
            }

            if (moment(receipt.receiptDate).isSame(receiptDate as Date, 'day')) {
              duplicateMessage +=
                ' | receiptDate: ' + moment(receiptDate).format('YYYY-MM-DD');
            }

            if (receipt.retailerId === targetReceipt.retailerId) {
              duplicateMessage += ' | retailerId: ' + receipt.retailerId;
            }
            return true;
          }
          return false;
        });

        console.log('isDuplicate:', isDuplicate);

        if (isDuplicate) {
          if (
            duplicateReceipts.some(
              receipt => receipt.campaignEntry?.campaign?.id === campaignId
            )
          ) {
            console.log('duplicate receipt in same campaign detected');
            duplicateMessage += `\n\nDuplicated receipt detected in the same campaign ${duplicateReceipts[0].campaignEntry.campaign.name}`;
          }
          if (!bypassRemark) {
            return {
              success: false,
              message: duplicateMessage,
              data: {
                duplicateReceipts,
              },
            };
          }
        }
      }

      return {
        success: true,
        message: 'No duplicate',
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Approves a receipt and rewards the user
   * @param reqBody Request parameters
   * @returns Result object
   */
  async approveReceiptAndReward(
    reqBody: ApproveReceiptAndRewardReqBody
  ): Promise<RpcResult> {
    const {
      companyId,
      campaignId,
      campaignEntryId,
      receiptId,
      comUserId,
      validatorId,
      retailerId,
    } = reqBody;

    let receiptData: Receipt | null = null;
    let campaignData: Campaign | null = null;

    try {
      // Get receipt and campaign data
      [receiptData, campaignData] = await Promise.all([
        prismaByCompany(companyId).receipt.findUnique({
          where: { id: receiptId },
          select: {
            id: true,
            status: true,
            comUserId: true,
          },
        }) as Promise<Receipt | null>,
        prismaByCompany(companyId).campaign.findUnique({
          where: { id: campaignId },
        }) as Promise<Campaign | null>,
      ]);

      const campaignEntry = await prismaByCompany(companyId).campaignEntry.findUnique({
        where: { id: campaignEntryId },
        select: {
          id: true,
          rewardInstanceIds: true,
          selectedRewardIds: true,
        },
      });

      if (!campaignEntry) {
        return {
          success: false,
          message: 'Campaign entry not found',
        };
      }

      // Get reward instances
      const rewardInstanceIds = campaignEntry.rewardInstanceIds || [];
      console.log('rewardInstanceIds -----', rewardInstanceIds);

      const rewardInstanceIdsArray = await prismaByCompany(
        companyId
      ).rewardInstance.findMany({
        where: {
          id: { in: rewardInstanceIds },
        },
        select: {
          id: true,
          value: true,
        },
      });

      console.log('rewardInstanceIdsArray ------', rewardInstanceIdsArray);

      // Handle reward with wallet_dynamic
      const selectedRewardIds = await prismaByCompany(companyId).reward.findMany({
        where: {
          id: { in: campaignEntry.selectedRewardIds || [] },
        },
      });

      console.log('selectedRewardIds -----', selectedRewardIds);

      const isAllRewardNoInstances = selectedRewardIds.every(
        reward =>
          reward.type === RewardType.WALLET_DYNAMIC ||
          reward.type === RewardType.WALLET ||
          reward.type === RewardType.TOKEN
      );
      // Check for fake vouchers if not all rewards are WALLET_DYNAMIC
      if (!isAllRewardNoInstances) {
        if (rewardInstanceIds.length) {
          const rewardInstances = await prismaByCompany(
            companyId
          ).rewardInstance.findMany({
            where: {
              id: { in: rewardInstanceIds },
            },
            select: {
              id: true,
              value: true,
              status: true,
            },
          });

          console.log('rewardInstances -------', rewardInstances);

          // Block if rewardInstance.value is PLACEHOLDER (fakeVoucher)
          const isFakeVoucher = rewardInstances.some(
            rewardInstance => rewardInstance.value === 'PLACEHOLDER'
          );

          if (isFakeVoucher) {
            return {
              success: false,
              message: 'Reward is fake voucher (PLACEHOLDER). Receipt is not approved.',
            };
          }
        } else if (
          campaignData?.rewardDecision === RewardDecision.MANUAL &&
          selectedRewardIds.every(a => a.type === RewardType.VOUCHER)
        ) {
          // If all selected rewards are vouchers, we can proceed without reward instances
          console.log(
            'All selected rewards are vouchers, proceeding without reward instances.'
          );
        } else {
          console.error('No reward instances found for the campaign entry.');
          return {
            success: false,
            message: 'No reward found.',
          };
        }
      }

      console.log('passed to validate receipt -----');

      // Validate receipt
      const resReceipt = await this.validateReceipt(companyId, campaignId, receiptId);
      if (!resReceipt.success) {
        return resReceipt;
      }

      // Process campaign reward
      const rpcResult = (await RbmqClient.produce(
        configQueue.rpcQueue.default,
        {
          companyId,
          campaignEntryId,
          comUserId,
          targetAction: 'SYSTEM',
        },
        configQueue.operationKey.processCampaignReward
      )) as RpcResult;

      console.log('rpcResult upper -----', rpcResult);

      if (rpcResult.success) {
        // CampaignEntry is already being approved on the rbmq side

        // Update user's registeredByRetailerId if needed
        if (campaignData?.config?.registerByRetailerUponValidated) {
          const comUser = (await prismaByCompany(companyId).companyUser.findUnique({
            where: { id: comUserId },
          })) as CompanyUser;

          // If no registeredByRetailerId, update it with retailerId
          if (!comUser.registeredByRetailerId) {
            await prismaByCompany(companyId).companyUser.update({
              where: { id: comUserId },
              data: { registeredByRetailerId: retailerId },
            });
          }
        }

        // Utilize Promise.all to run multiple async operations
        const [, , , companyReferral, companyUser] = await Promise.all([
          // Update receipt status
          prismaByCompany(companyId).receipt.update({
            where: { id: receiptId },
            data: {
              status: StatusReceipt.APPROVED,
              // remark: [],
            },
          }),

          // Capture approve date
          prismaByCompany(companyId).campaignEntry.update({
            where: { id: campaignEntryId },
            data: {
              approvedAt: new Date(),
              validatorId,
              // remark: [],
            },
          }),

          // Send notification
          notificationService.sendOnCampaignApproved({
            companyId,
            campaignEntryId,
            comUserId,
          }),

          // Get company referral config
          prismaByCompany(companyId).company.findUnique({
            where: { id: companyId },
            select: { configReferral: true },
          }),

          // Get company user
          prismaByCompany(companyId).companyUser.findUnique({
            where: { id: comUserId },
          }) as Promise<CompanyUser>,
        ]);

        // Get updated receipt data for webhook
        receiptData = (await prismaByCompany(companyId).receipt.findUnique({
          where: { id: receiptId },
        })) as Receipt;

        console.log(
          'dispatchWebhookFunction -----',
          WebhookEventType.RECEIPT_APPROVED,
          companyId,
          campaignData?.projectId
        );

        // Dispatch webhook
        const reqBodyWebhook = {
          ...receiptData,
          email: companyUser?.email,
          phone: companyUser?.phone,
          name: companyUser?.name,
          campaignId: campaignData?.id ?? null,
        };

        dispatchWebhookFunction(
          WebhookEventType.RECEIPT_APPROVED,
          companyId,
          campaignData?.projectId ?? '',
          companyUser,
          reqBodyWebhook
        );

        // Handle referral processing
        if (
          companyReferral?.configReferral &&
          typeof companyReferral.configReferral === 'object' &&
          'triggerCondition' in companyReferral.configReferral
        ) {
          console.info('companyReferral.configReferral:', companyReferral.configReferral);
          if (
            (companyReferral.configReferral as ConfigReferral).triggerCondition ===
            'RECEIPT'
          ) {
            const { referralCode, firstPurchase } = companyUser.registerSource || {};
            const firstReceiptCampaignId = (
              companyReferral.configReferral as ConfigReferral
            ).firstReceiptCampaignId;

            let data;
            if (firstReceiptCampaignId) {
              if (campaignData?.id === firstReceiptCampaignId) {
                data = {
                  companyId,
                  comUserId,
                  receiptId,
                  triggerCondition: 'RECEIPT',
                };
              }
            } else {
              // If referralCode is found, and firstPurchase is NOT true or null/empty
              if (referralCode && !firstPurchase) {
                // Process referral receipt
                data = {
                  companyId,
                  comUserId,
                  receiptId,
                  triggerCondition: 'RECEIPT',
                };
              }
            }

            if (data) {
              // 1-way to process referral receipt
              console.info('processReferralQ is triggered', data);
              await rbmq1wayClient.publishToQueue(
                configQueue.queue.processReferralQ,
                data
              );
            }
          }
        }

        // Handle campaign wrapper auto rewards
        if (campaignData?.config?.haveCampaignWrapper) {
          const _data = {
            companyId,
            comUserId,
            campaignIds: [campaignData.id],
            receiptId: receiptId,
          };

          console.info('processCampaignWrapperAutoRewardsToComUserQ is triggered', _data);
          const processCampaignWrapperAutoRewardsToComUserQRes =
            await rbmq1wayClient.publishToQueue(
              configQueue.queue.processCampaignWrapperAutoRewardsToComUserQ,
              _data
            );
          console.info(
            'processCampaignWrapperAutoRewardsToComUserQRes:',
            processCampaignWrapperAutoRewardsToComUserQRes
          );
        }
      } else {
        return {
          success: false,
          message: rpcResult.message || 'Server error. Could not approve receipt.',
        };
      }

      console.log('rpcResult --- lower', rpcResult);
      return { ...rpcResult };
    } catch (error) {
      // Revert receipt status if needed
      console.log('hit error in update receipt approve.', receiptData);
      if (campaignData?.config?.missionCampaignIds?.length && receiptData?.status) {
        // Updated to approve first
        await prismaByCompany(companyId).receipt.update({
          where: { id: receiptId },
          data: {
            status: receiptData.status,
            remark: [],
          },
        });
      }

      console.error('error data ---', error);
      return {
        success: false,
        message:
          'Error processing receipt approval: ' +
          (error instanceof Error ? error.message : 'Unknown error'),
      };
    }
  }

  /**
   * Rejects a receipt and its associated campaign entry
   * @param params Rejection parameters
   * @returns Result object
   */
  async rejectReceiptAndEntry({
    companyId,
    campaignId,
    campaignEntryId,
    reason,
    validatorId,
    receiptId,
  }: RejectReceiptParams): Promise<RpcResult> {
    // Step 1: Check if campaign entry exists and its status
    const campaignEntry = await prismaByCompany(companyId).campaignEntry.findUnique({
      where: { id: campaignEntryId },
      select: {
        id: true,
        status: true,
        comUserId: true,
        campaignId: true,
      },
    });

    if (!campaignEntry) {
      return {
        success: false,
        message: 'Campaign entry not found',
      };
    }

    if (campaignEntry.status === Statuses.CANCELLED) {
      return {
        success: false,
        message: 'Campaign entry is already rejected',
      };
    }

    // Step 2: Process rejection
    try {
      const rpcResult = (await RbmqClient.produce(
        configQueue.rpcQueue.default,
        {
          companyId,
          campaignEntryId,
          reason,
        },
        configQueue.operationKey.rejectEntry
      )) as RpcResult;

      if (!rpcResult.success) {
        return {
          success: false,
          message: rpcResult.message,
        };
      }

      // Update campaign entry
      await prismaByCompany(companyId).campaignEntry.update({
        where: { id: campaignEntryId },
        data: {
          approvedAt: new Date(),
          validatorId,
        },
      });

      // Get campaign and receipt data for webhook
      const [campaign, receipt] = await Promise.all([
        prismaByCompany(companyId).campaign.findUnique({
          where: { id: campaignEntry.campaignId },
        }) as Promise<Campaign | null>,

        prismaByCompany(companyId).receipt.findUnique({
          where: { id: receiptId },
        }) as Promise<Receipt | null>,
      ]);

      const companyUser = receipt
        ? await prismaByCompany(companyId).companyUser.findUnique({
            where: { id: receipt.comUserId },
          })
        : null;

      console.log(
        'dispatchWebhookFunction -----',
        WebhookEventType.RECEIPT_REJECTED,
        companyId,
        campaign?.projectId
      );

      // Dispatch webhook
      if (receipt && companyUser) {
        const reqBodyWebhook = {
          ...receipt,
          email: companyUser.email,
          phone: companyUser.phone,
          name: companyUser.name,
        };

        dispatchWebhookFunction(
          WebhookEventType.RECEIPT_REJECTED,
          companyId,
          campaign?.projectId ?? '',
          companyUser,
          reqBodyWebhook
        );
      }

      // Send notification
      await notificationService.sendOnCampaignRejected({
        companyId,
        message: reason,
        campaignId: campaignEntry.campaignId,
        comUserId: campaignEntry.comUserId,
      });

      return {
        ...rpcResult,
        success: true,
      };
    } catch (error) {
      console.error('error in rejection =======', error);
      return {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unknown error during rejection',
      };
    }
  }
}

export default new ReceiptService();
