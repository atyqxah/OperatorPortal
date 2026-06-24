import type { Reward } from '@prisma/client';
import { CampaignType } from '@prisma/client';
import axios from 'axios';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';

import { db, prismaByCompany } from '../utils/db.server';

dotenv.config({ quiet: true });

interface EnhancedReward extends Reward {
  campaignNameList?: string;
  companyName: string;
  configNoti: any;
  allRewardInstances: number;
  availableRewardInstances: number;
  percentage: number;
}
const transporter = nodemailer.createTransport({
  host: process.env.SENDER_HOST,
  port: parseInt(process.env.SENDER_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.SENDER_EMAIL,
    pass: process.env.SENDER_PASSWORD,
  },
});
class EmailService {
  async getPercentages(): Promise<EnhancedReward[]> {
    try {
      const companies = await db.company.findMany({
        select: {
          id: true,
          name: true,
          configNoti: true,
        },
      });

      let allFilteredRewards: EnhancedReward[] = [];

      for (const company of companies) {
        const companyId = company.id;
        const companyName = company.name;
        const configNoti = company.configNoti;

        const rewards = await prismaByCompany(companyId).reward.findMany({
          where: {
            companyId,
            type: 'VOUCHER',
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            isActive: true,
            shopItem: {
              select: {
                id: true,
                name: true,
              },
            },
            rewardInstances: {
              select: {
                id: true,
                value: true,
                status: true,
              },
            },
          },
        });

        const campaigns = await prismaByCompany(companyId).campaign.findMany({
          where: {
            companyId,
            rewardId: { not: null },
            type: {
              not: { in: [CampaignType.WRAPPER, CampaignType.MISSION] },
            },
            endAt: {
              gte: new Date(new Date().setHours(0, 0, 0, 0)),
            },
          },
          select: {
            name: true,
            rewardId: true,
            rewardOptionIds: true,
          },
        });

        const getCampaignNames = (rewardId: string): string =>
          campaigns
            .filter(
              ({ rewardOptionIds, rewardId: id }) =>
                rewardOptionIds?.includes(rewardId) || id === rewardId
            )
            .map(({ name }) => name)
            .join(',\n');

        const filteredRewards = rewards
          .map(reward => {
            const allRewardInstances = reward?.rewardInstances?.length || 0;
            const availableRewardInstances =
              reward?.rewardInstances?.filter(instance => instance.status === 'AVAILABLE')
                .length || 0;

            // Ensure rewardInstances value is parsed as a number
            reward.rewardInstances =
              reward.rewardInstances?.map(instance => ({
                ...instance,
                value: instance.value,
              })) || [];

            const campaignNameList = reward.id
              ? getCampaignNames(reward.id)
              : reward.shopItem
                ? reward.shopItem.name
                : '';

            const percentage =
              allRewardInstances && allRewardInstances > 0
                ? availableRewardInstances && availableRewardInstances > 0
                  ? Math.floor((availableRewardInstances / allRewardInstances) * 100)
                  : 0
                : 0;

            return {
              ...reward,
              campaignNameList: campaignNameList ?? '',
              companyName,
              configNoti,
              allRewardInstances,
              availableRewardInstances,
              percentage,
            };
          })
          .filter(reward => reward.percentage < 20);

        allFilteredRewards.push(...(filteredRewards as unknown as EnhancedReward[]));
      }

      return allFilteredRewards;
    } catch (error) {
      throw new Error(
        `Failed to fetch rewards: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
  async sendEmail(): Promise<void> {
    try {
      const rewards = await this.getPercentages();

      if (rewards.length === 0) {
        throw new Error('No rewards are currently low on stock.');
      }

      // Group rewards by company
      const groupedRewards: Record<string, EnhancedReward[]> = rewards.reduce(
        (acc, reward) => {
          const company = reward.companyName;
          if (!acc[company]) {
            acc[company] = [];
          }
          acc[company].push(reward);
          return acc;
        },
        {} as Record<string, EnhancedReward[]>
      );

      // Send an email for each company
      for (const company in groupedRewards) {
        const companyRewards = groupedRewards[company];
        const emailLists = companyRewards[0].configNoti?.emailLists || [];

        if (emailLists.length === 0) {
          continue;
        }

        let tableRows = companyRewards
          .map(reward => {
            return `
          <tr>
            <td style="border: 1px solid #dddddd; padding: 8px; text-align: center;">${
              reward.companyName
            }</td>
            <td style="border: 1px solid #dddddd; padding: 8px; text-align: center;">${
              reward.name
            }</td>
            <td style="border: 1px solid #dddddd; padding: 8px; text-align: center;">${
              reward.campaignNameList ? reward.campaignNameList : ''
            }</td>
            <td style="border: 1px solid #dddddd; padding: 8px; text-align: center;">${
              reward.allRewardInstances
            }</td>
            <td style="border: 1px solid #dddddd; padding: 8px; text-align: center;">${
              reward.availableRewardInstances
            }</td>
          </tr>
        `;
          })
          .join('');

        const mailOptions = {
          from: process.env.SENDER_EMAIL,
          to: emailLists.join(','),
          subject: 'Low Stock Voucher Reminder',
          html: `
          <h2>Low Stock Voucher Reminder for ${company}!</h2>
          <p>The following vouchers are low on stock:</p>
          <table style="border-collapse: collapse; width: 100%;">
            <tr>
              <th style="border: 1px solid #dddddd; padding: 8px; text-align: center;">Company's Name</th>
              <th style="border: 1px solid #dddddd; padding: 8px; text-align: center;">Reward's Name</th>
              <th style="border: 1px solid #dddddd; padding: 8px; text-align: center;">Campaigns Name List</th>
              <th style="border: 1px solid #dddddd; padding: 8px; text-align: center;">Total Vouchers</th>
              <th style="border: 1px solid #dddddd; padding: 8px; text-align: center;">Available Vouchers</th>
            </tr>
            ${tableRows}
          </table>
        `,
        };

        // Send the email
        try {
          await new Promise<void>((resolve, reject) => {
            transporter.sendMail(mailOptions, (error: Error | null) => {
              if (error) {
                reject(error);
              } else {
                resolve();
              }
            });
          });
        } catch (error) {
          throw new Error(
            `Error occurred while sending email for ${company}: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }
    } catch (error) {
      throw new Error(
        `Error sending email: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
  async sendLowStockAlerts(): Promise<void> {
    return this.sendEmail();
  }
  async sendEmailFromSFMC(
    companyId: string,
    comUserId: string,
    type: string,
    params?: { [key: string]: any }
  ) {
    const company = await prismaByCompany(companyId).company.findUnique({
      where: {
        id: companyId,
      },
    });

    if (
      !company ||
      !company.configNoti ||
      !JSON.parse(JSON.stringify(company.configNoti)).sfmc
    ) {
      // console.log('sfmc company not found or missing config', companyId, company);
      return;
    }

    const companyUser = await prismaByCompany(companyId).companyUser.findUnique({
      where: {
        id: comUserId,
        companyId,
      },
    });

    if (!companyUser || !companyUser.email) {
      console.log('sfmc company user not found or no email', comUserId, companyUser);
      return;
    }

    const sfmcConfigs = JSON.parse(JSON.stringify(company.configNoti)).sfmc;

    if (!sfmcConfigs.token_url || !sfmcConfigs.token_body || !sfmcConfigs.mails) {
      console.log('company config incomplete', sfmcConfigs);
      return;
    }

    const mails = sfmcConfigs.mails;
    const mailTypes = Object.keys(mails);
    if (!mailTypes.includes(type)) {
      console.log('sfmc mail not configured', { type, mailTypes });
      return;
    }

    const sfmcTemplate = mails[type].template;
    const sfmcUrl = mails[type].url;

    // const sfmcTokenBody = sfmcConfigs.token
    // console.log('========================================================')
    const email = companyUser.email;
    const firstName = companyUser.name.split(' ')[0];

    let apiBody;

    if (type === 'receiptApprove') {
      const campaignEntryId = params?.campaignEntryId;
      if (!campaignEntryId) {
        console.log('sfmc campaignEntryId not provided');
        return;
      }

      const walletHistory = await prismaByCompany(companyId).walletHistory.findFirst({
        where: {
          sourceType: 'CAMPAIGN',
          comUserId,
          companyId,
          OR: [{ sourceId: campaignEntryId }, { campaignEntryId: campaignEntryId }],
        },
      });

      if (!walletHistory) {
        console.log('sfmc wallet history not found', { campaignEntryId });
        return;
      }

      const pointsEarned = walletHistory.value.toString();
      const pointsBalance = walletHistory.balance.toString();

      const actualTemplate = JSON.parse(
        JSON.stringify(sfmcTemplate)
          .replaceAll('%%email%%', email)
          .replaceAll('%%firstName%%', firstName)
          .replaceAll('%%pointsEarned%%', pointsEarned)
          .replaceAll('%%pointsBalance%%', pointsBalance)
      );

      apiBody = actualTemplate;
    } else if (type === 'receiptReject') {
      const rejectReason = params?.rejectReason;
      if (!rejectReason) {
        console.log('sfmc reject reason not provided');
        return;
      }

      const actualTemplate = JSON.parse(
        JSON.stringify(sfmcTemplate)
          .replaceAll('%%email%%', email)
          .replaceAll('%%firstName%%', firstName)
          .replaceAll('%%rejectReason%%', rejectReason)
      );

      apiBody = actualTemplate;
    }

    if (apiBody) {
      try {
        const getTokenRes: any = await axios.post(
          sfmcConfigs.token_url,
          sfmcConfigs.token_body
        );

        const Authorization = `${getTokenRes.data.token_type} ${getTokenRes.data.access_token}`;

        const approveReceiptRes = await axios.post(sfmcUrl, apiBody, {
          headers: { Authorization },
        });

        console.log('sent sfmc mail', {
          companyId,
          comUserId,
          type,
          params,
          status: approveReceiptRes.data,
          messages: approveReceiptRes.data.responses[0].messages,
        });
      } catch (error) {
        console.error('SFMC ERROR');
        console.error(error);
      }
    }

    return;
  }
}

export default new EmailService();
