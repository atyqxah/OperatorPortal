import axios from 'axios';

import { prismaByCompany } from '../utils/db.server';
import {
  sendWhatsAppMessageWithWebHook,
  smsMetaWhatsAppMessage,
  triggerSleekflowSendMessage,
} from './sleekflowAndWhatsapp';

const { ENV_TYPE } = process.env;

interface SmsResponse {
  success: boolean;
  message?: string;
  data?: any;
}

interface SmsConfig {
  provider: string;
  url: string;
  credentials: {
    email?: string;
    key?: string;
    appid?: string;
    appsecret?: string;
    users?: Array<{
      username: string;
      password: string;
      servid: string;
      campaignIds: string[];
    }>;
  };
}

interface ConfigNoti {
  name?: string;
  sms?: SmsConfig;
}

interface Company {
  id: string;
  name: string;
  configNoti?: ConfigNoti;
}

interface SleekflowConfig {
  webhookNoti?: {
    receiptNoti?: {
      triggerId: string;
      token: string;
    };
  };
}

interface MetaWhatsAppMessage {
  approve_template: string;
  reject_template: string;
  meta_token: string;
  phone_number_id: string;
  language_code: string;
}

interface WebhookData {
  webhookUrl: string;
  triggerId: string;
  validationToken: string;
}

interface Campaign {
  id: string;
  config?: {
    campaignCompanyName?: string;
    sleekflow?: SleekflowConfig;
    sleekflowWebhook?: WebhookData;
    metaWhatsAppMessage?: MetaWhatsAppMessage;
  };
}

class SmsService {
  sendSMS = async (
    number: string,
    context: Record<string, any> | string,
    companyId: string,
    campaignId: string,
    rewardsNames = '',
    comUserId = '',
    smsType = '',
    userName = '',
    rejectReason = ''
  ): Promise<SmsResponse> => {
    if (!number) {
      return {
        success: false,
        message: 'phone is required to send SMS',
      };
    }

    try {
      const campaignData = (await prismaByCompany(companyId).campaign.findUnique({
        where: {
          id: campaignId,
        },
      })) as Campaign | null;

      const company = (await prismaByCompany(companyId).company.findUnique({
        where: {
          id: companyId,
        },
        select: {
          id: true,
          name: true,
          configNoti: true,
        },
      })) as Company | null;

      if (!company) {
        return {
          success: false,
          message: 'Company not found',
        };
      }

      const configNoti = company?.configNoti;
      const smsConfig = configNoti?.sms;

      // for changing the company name in the sms header by campaign
      const companyName = campaignData?.config?.campaignCompanyName
        ? campaignData.config.campaignCompanyName
        : (configNoti?.name ?? company.name);

      const first2Digits = number.slice(0, 2);
      const lastFourDigits = number.slice(-4);

      // Handle context being either string or object
      const contextString =
        typeof context === 'string' ? context : JSON.stringify(context);
      const formattedContext = `${companyName}: ${contextString}`.slice(0, 160);

      if (ENV_TYPE === 'production' || ENV_TYPE === 'staging') {
        console.log('hit here --- .env');

        // Bina+ campaign whatsapp message to be removed later
        if (
          companyId === 'adde2026-68ef-4f11-bb4c-67104fa22e27' ||
          companyId === 'c973b711-668d-4e84-a96c-5385f69095c0'
        ) {
          const configData = campaignData?.config?.sleekflow;
          if (!configData) {
            return {
              success: false,
              message: 'Sleekflow config not found',
            };
          }

          const sleekResBody = {
            phoneNumber: number,
            companyName: userName,
            triggerId: configData?.webhookNoti?.receiptNoti?.triggerId ?? '',
            validateToken: configData?.webhookNoti?.receiptNoti?.token ?? '',
            receiptStatus: smsType === 'REJECTED' ? 'Rejected' : 'Approved',
            companyId: companyId,
            rejectedReasons:
              smsType === 'REJECTED' ? rejectReason : 'Invalid receipt image uploaded',
          };

          console.log('sleekResBody approve and reject ----', sleekResBody);

          const sleekflowResult = await triggerSleekflowSendMessage(sleekResBody);
          return {
            success: sleekflowResult.success,
            message:
              sleekflowResult.message ||
              (sleekflowResult.success
                ? 'Message sent successfully'
                : 'Error sending SMS'),
            data: sleekflowResult.data,
          };
        }

        if (campaignData?.config?.sleekflowWebhook) {
          const webhookResult = await sendWhatsAppMessageWithWebHook({
            phoneNumber: number,
            status: smsType === 'REJECTED' ? 'rejected' : 'approved',
            reason: smsType === 'REJECTED' ? rejectReason : '',
            userName,
            webhookData: campaignData.config.sleekflowWebhook,
          });

          return {
            success: webhookResult.success,
            message:
              webhookResult.message ||
              (webhookResult.success
                ? 'WhatsApp message sent successfully'
                : 'Error sending WhatsApp message'),
            data: webhookResult.data,
          };
        }

        if (campaignData?.config?.metaWhatsAppMessage) {
          const metaResult = await smsMetaWhatsAppMessage(
            campaignData.config.metaWhatsAppMessage,
            number,
            smsType as 'APPROVED' | 'REJECTED',
            smsType === 'REJECTED' ? rejectReason : ''
          );

          return {
            success: metaResult.success,
            message:
              metaResult.message ||
              (metaResult.success
                ? 'WhatsApp message sent successfully'
                : 'Error sending WhatsApp message'),
            data: metaResult.data,
          };
        }

        if (
          !smsConfig ||
          !smsConfig.provider ||
          !smsConfig.url ||
          !smsConfig.credentials
        ) {
          return {
            success: false,
            message: 'Company SMS config is not set',
          };
        }

        let smsResponse: any;

        if (smsConfig.provider === 'smshubs') {
          if (!smsConfig.credentials.email || !smsConfig.credentials.key) {
            return {
              success: false,
              message: 'SMS config credentials are not set',
            };
          }

          smsResponse = await axios.get(smsConfig.url, {
            params: {
              email: smsConfig.credentials.email,
              key: smsConfig.credentials.key,
              recipient: number,
              message: formattedContext,
            },
          });

          console.log('smshubs sms provider response:', smsResponse?.data);
        } else if (smsConfig.provider === 'smsdome') {
          if (!smsConfig.credentials.appid || !smsConfig.credentials.appsecret) {
            return {
              success: false,
              message: 'SMS config credentials are not set',
            };
          }

          const apiUrl = `${smsConfig.url}?appid=${
            smsConfig.credentials.appid
          }&appsecret=${
            smsConfig.credentials.appsecret
          }&receivers=${number}&content=${encodeURIComponent(
            formattedContext
          )}&responseformat=json`;

          smsResponse = await axios.get(apiUrl);
          console.log('smsdome sms provider response:', smsResponse?.data);
        } else if (smsConfig.provider === 'etracker') {
          // check etracker config
          if (!smsConfig.credentials.users || !smsConfig.credentials.users.length) {
            console.error('config', smsConfig.credentials);
            return {
              success: false,
              message: 'etracker sms config credentials are not set properly',
            };
          }

          const users = smsConfig.credentials.users;

          const sendEtrackerSMS = async (
            config: { username: string; password: string; servid: string },
            to: string,
            text: string
          ): Promise<any> => {
            if (!config.username || !config.password || !config.servid) {
              throw new Error('etracker sms config credentials are not set properly');
            }

            const apiUrl = `${smsConfig.url}?user=${config.username}&pass=${
              config.password
            }&servid=${
              config.servid
            }&to=${to}&from=${companyName}&text=${encodeURIComponent(text)}`;
            const response = await axios.get(apiUrl);
            console.info('Etracker SMS Response:', response?.data);

            return response;
          };

          // if campaignId is provided, use credential from existing campaignIds
          // else take the first one
          if (campaignId) {
            const user = users.find(user => user.campaignIds.includes(campaignId));
            if (!user) {
              console.error('config', smsConfig.credentials);
              console.error('campaignId', campaignId);
              return {
                success: false,
                message:
                  'etracker sms config credentials are not set properly for this campaign',
              };
            }

            smsResponse = await sendEtrackerSMS(user, number, formattedContext);
          } else {
            if (users[0]) {
              smsResponse = await sendEtrackerSMS(users[0], number, formattedContext);
            } else {
              return {
                success: false,
                message: 'No etracker user configuration found',
              };
            }
          }
        } else {
          return {
            success: false,
            message: `Unsupported SMS provider: ${smsConfig.provider}`,
          };
        }

        console.info(
          '[PROD] SMS SENT:',
          companyName,
          `: ${first2Digits}XXXX${lastFourDigits}`,
          formattedContext
        );

        return {
          success: true,
          message: 'SMS sent successfully',
          data: smsResponse?.data,
        };
      } else {
        console.info(
          '[DEV] SMS SENT: not production',
          companyName,
          `: ${first2Digits}XXXX${lastFourDigits}`,
          formattedContext
        );
        return {
          success: true,
          message: 'SMS sent successfully (development mode)',
        };
      }
    } catch (err: any) {
      console.error('Error when sending SMS: ', err);
      return {
        success: false,
        message: 'Failed to send SMS',
        data: err.message,
      };
    }
  };
}

export default new SmsService();
