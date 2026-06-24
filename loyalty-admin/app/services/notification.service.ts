import { StatusReceipt } from '@prisma/client';

import { prismaByCompany } from '../utils/db.server';
import smsService from './sms.service';

interface SendOnCampaignApprovedParams {
  channel?: 'PHONE' | 'EMAIL';
  campaignEntryId: string;
  companyId: string;
  comUserId: string;
}

interface SendOnCampaignRejectedParams {
  channel?: 'PHONE' | 'EMAIL';
  campaignId: string;
  companyId: string;
  comUserId: string;
  message: string;
}

interface Campaign {
  id: string;
  name?: string;
  config?: CampaignConfig;
}

interface CampaignConfig {
  notification?: NotificationConfig;
  allowResubmit?: boolean;
}

interface NotificationConfig {
  approvedMsgUrl?: string;
  rejectedMsgUrl?: string;
  sendRewardedVoucherSMS?: boolean;
  customApprovedSMS?: string;
  customRejectedSMSPrefix?: string;
  customRejectedSMSSuffix?: string;
}

interface UserProfile {
  id: string;
  email?: string;
  phone?: string;
  name?: string;
}

interface CampaignEntry {
  id: string;
  rewardInstanceIds: string[];
  campaign?: {
    id: string;
    config?: CampaignConfig;
  };
}

interface RewardInstance {
  id: string;
  reward?: {
    name: string;
  };
}

class NotificationService {
  // send on campaign approval
  async sendOnCampaignApproved({
    channel = 'PHONE',
    campaignEntryId,
    companyId,
    comUserId,
  }: SendOnCampaignApprovedParams): Promise<void> {
    const [campaignEntry, userProfile] = await Promise.all([
      prismaByCompany(companyId).campaignEntry.findUnique({
        where: {
          id: campaignEntryId,
        },
        select: {
          id: true,
          rewardInstanceIds: true,
          campaign: {
            select: {
              id: true,
              config: true,
            },
          },
        },
      }) as Promise<CampaignEntry | null>,
      prismaByCompany(companyId).companyUser.findUnique({
        where: {
          id: comUserId,
        },
        select: {
          id: true,
          email: true,
          phone: true,
          name: true,
        },
      }) as Promise<UserProfile | null>,
    ]);

    // get reward name from reward instance
    const rewardInstances = (await prismaByCompany(companyId).rewardInstance.findMany({
      where: {
        id: {
          in: campaignEntry?.rewardInstanceIds,
        },
      },
      select: {
        id: true,
        reward: {
          select: {
            name: true,
          },
        },
      },
    })) as RewardInstance[];

    let msgContent = { message: 'Your receipt has been approved. ' };
    const campaignConfig = campaignEntry?.campaign?.config;
    const campaignId = campaignEntry?.campaign?.id;
    const rewardNames = rewardInstances?.map(
      rewardInstance => rewardInstance?.reward?.name
    );

    if (
      typeof campaignConfig?.notification !== 'object' ||
      !Object.keys(campaignConfig?.notification || {}).length
    ) {
      return;
    }

    // add reward approved url
    if (campaignConfig?.notification?.approvedMsgUrl) {
      msgContent.message += `Click ${campaignConfig?.notification?.approvedMsgUrl} to check it out your reward`;

      if (rewardNames && rewardNames.length > 0) {
        if (rewardNames.length > 1) {
          msgContent.message += 's:';
        } else {
          msgContent.message += ':';
        }

        msgContent.message += rewardNames.join(' & ');
      }
    }

    // send sms // sendRewardedVoucherSMS is for worker to send sms
    if (!campaignConfig?.notification?.sendRewardedVoucherSMS) {
      if (campaignConfig?.notification?.customApprovedSMS) {
        await smsService.sendSMS(
          userProfile?.phone || '',
          { message: campaignConfig?.notification?.customApprovedSMS || '' },
          companyId,
          campaignId || '',
          rewardNames?.join(', ') || '',
          userProfile?.id || '',
          StatusReceipt.APPROVED,
          userProfile?.name || ''
        );
      } else {
        if (userProfile?.phone && channel === 'PHONE') {
          await smsService.sendSMS(
            userProfile.phone,
            msgContent,
            companyId,
            campaignId || '',
            rewardNames?.join(', ') || '',
            userProfile.id,
            StatusReceipt.APPROVED,
            userProfile.name || ''
          );
        }
      }
    }
  }

  async sendOnCampaignRejected({
    channel = 'PHONE',
    campaignId,
    companyId,
    comUserId,
    message,
  }: SendOnCampaignRejectedParams): Promise<void> {
    const [campaign, userProfile] = await Promise.all([
      prismaByCompany(companyId).campaign.findUnique({
        where: {
          id: campaignId,
        },
        select: {
          id: true,
          name: true,
          config: true,
        },
      }) as Promise<Campaign | null>,
      prismaByCompany(companyId).companyUser.findUnique({
        where: {
          id: comUserId,
        },
        select: {
          id: true,
          email: true,
          phone: true,
          name: true,
        },
      }) as Promise<UserProfile | null>,
    ]);

    let msgContent = { message: `Your entry has been rejected. Reason: ${message}.` };
    const campaignConfig = campaign?.config;

    // add resubmit url
    if (campaignConfig?.allowResubmit && campaignConfig?.notification?.rejectedMsgUrl) {
      msgContent.message += `Resubmit at ${campaignConfig.notification.rejectedMsgUrl}`;
    }

    if (
      typeof campaignConfig?.notification !== 'object' ||
      !Object.keys(campaignConfig?.notification || {}).length
    ) {
      return;
    }

    // send sms based on custom or default
    if (campaignConfig?.notification?.customRejectedSMSPrefix) {
      msgContent.message = campaignConfig?.notification?.customRejectedSMSSuffix
        ? `${campaignConfig.notification.customRejectedSMSPrefix} ${message}${campaignConfig.notification.customRejectedSMSSuffix}`
        : `${campaignConfig.notification.customRejectedSMSPrefix} ${message}`;

      await smsService.sendSMS(
        userProfile?.phone || '',
        msgContent,
        companyId,
        campaignId,
        '',
        userProfile?.id || '',
        StatusReceipt.REJECTED,
        userProfile?.name || '',
        message
      );
    } else {
      if (userProfile?.phone && channel === 'PHONE') {
        await smsService.sendSMS(
          userProfile.phone,
          msgContent,
          companyId,
          campaignId,
          '',
          userProfile.id,
          StatusReceipt.REJECTED,
          userProfile?.name || '',
          message
        );
      }
    }
  }
}

export default new NotificationService();
