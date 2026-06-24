import axios, { AxiosResponse } from 'axios';
import { getTokenFromDrive } from '~/utils/apiHelper';
import { prismaByCompany } from '~/utils/db.server';
import { rejectReasons, rejectReasonsWithLanguages } from '~/utils/helpers';

export type LanguageCode = 'EN' | 'ZH' | 'BM';
export type RejectReason = (typeof rejectReasons)[number];

interface SleekflowMessageBody {
  phoneNumber: string;
  companyId: string;
  companyName: string;
  rejectedReasons: string;
  receiptStatus: string;
  triggerId: string;
  validateToken: string;
}

interface SleekflowMessageData {
  phoneNumber: string;
  token: string;
  companyName: string;
  rejectedreasonsen: string;
  rejectedreasonms: string;
  rejectedreasonzh: string;
  receiptStatus: string;
}

interface SleekflowResponse {
  success: boolean;
  data?: any;
  message?: string;
  error?: string;
}

interface UserAndRetailerMessageBody {
  companyId: string;
  phone: string;
  retailerId: string;
  companyUser: string;
  items: Array<{ name: string }>;
  actionStatus: string;
}

interface RetailerData {
  phoneNumber: string | undefined;
  phoneNumberContractor: string;
  userType: string;
  token: string;
  companyName: string | undefined;
  rewardName: string;
  deliveryStatus: string;
}

interface ConsumerData {
  phoneNumber: string;
  phoneNumberContractor: string;
  userType: string;
  token: string;
  companyName: string;
  rewardName: string;
  deliveryStatus: string;
}

interface SleekflowRequiredData {
  sleekflowId: string;
  PhoneNumber: string;
}

interface SmsBody {
  sleekflowId: string;
  RedemptionPrize: string;
  PhoneNumber: string;
  DeliveryStatus: string;
}

interface SmsParamData {
  RedemptionPrize: string;
  PhoneNumber: string;
  DeliveryStatus: string;
}

interface MetaWhatsAppMessage {
  approve_template: string;
  reject_template: string;
  meta_token: string;
  phone_number_id: string;
  language_code: string;
}

interface MetaMessageObj {
  method: string;
  url: string;
  data: {
    messaging_product: string;
    to: string;
    type: string;
    template: {
      name: string;
      language: {
        code: string;
      };
      components?: Array<{
        type: string;
        parameters: Array<{
          type: string;
          text: string;
        }>;
      }>;
    };
  };
  headers: {
    'Content-Type': string;
  };
}

interface WebhookData {
  webhookUrl: string;
  triggerId: string;
  validationToken: string;
}

interface WhatsAppMessageWithWebHookParams {
  phoneNumber: string;
  status: string;
  reason?: string;
  userName: string;
  webhookData: WebhookData;
}

interface ConfigNoti {
  sleekflow: {
    id: string;
  };
}

export const triggerSleekflowSendMessage = async (
  resBody: SleekflowMessageBody
): Promise<SleekflowResponse> => {
  try {
    const tokenData = await getTokenFromDrive(resBody.phoneNumber, resBody.companyId);
    if (tokenData instanceof Error) {
      throw tokenData;
    }

    const data: SleekflowMessageData = {
      phoneNumber: resBody.phoneNumber,
      token: tokenData,
      companyName: resBody.companyName,
      rejectedreasonsen:
        rejectReasonsWithLanguages.EN[
          resBody.rejectedReasons as keyof typeof rejectReasonsWithLanguages.EN
        ],
      rejectedreasonms:
        rejectReasonsWithLanguages.BM[
          resBody.rejectedReasons as keyof typeof rejectReasonsWithLanguages.BM
        ],
      rejectedreasonzh:
        rejectReasonsWithLanguages.ZH[
          resBody.rejectedReasons as keyof typeof rejectReasonsWithLanguages.ZH
        ],
      receiptStatus: resBody.receiptStatus,
    };

    const url = 'https://sleekflow-a6aeg3bth3f5fneq.z01.azurefd.net/v1/flow-hub/Public/e';

    const options = {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Sleekflow-Workflow-Webhook-Trigger-Id': resBody.triggerId,
        'X-Sleekflow-Workflow-Validation-Token': resBody.validateToken,
      },
    };

    // Fixed: Properly await the axios call and handle the response
    const response: AxiosResponse = await axios.post(url, data, options);
    console.log('whatsapp webhook sent success bluesscope ----', response.data);

    return {
      success: true,
      data: response.data,
    };
  } catch (error: any) {
    console.error('whatsapp webhook sent error bluesscope -----:', error);
    return {
      success: false,
      message: 'Failed to send message!',
      error: error.message,
    };
  }
};

export const triggerSleekflowSendMessageUserAndRetailer = async (
  resBody: UserAndRetailerMessageBody
): Promise<SleekflowResponse | null> => {
  try {
    if (
      resBody.companyId === 'adde2026-68ef-4f11-bb4c-67104fa22e27' ||
      resBody.companyId === 'c973b711-668d-4e84-a96c-5385f69095c0'
    ) {
      const tokenData = await getTokenFromDrive(resBody.phone, resBody.companyId);

      const retailer = await prismaByCompany(resBody.companyId).companyUser.findUnique({
        where: {
          id: resBody.retailerId,
        },
        select: {
          name: true,
          phone: true,
        },
      });

      const retailerData: RetailerData = {
        phoneNumber: retailer?.phone ?? undefined,
        phoneNumberContractor: resBody.phone,
        userType: 'Retailer',
        token: '',
        companyName: retailer?.name,
        rewardName:
          resBody.items?.length > 1
            ? resBody.items?.map(item => item.name).join(', ')
            : resBody.items[0].name,
        deliveryStatus: resBody.actionStatus === 'COMPLETED' ? 'Delivered' : 'Processing',
      };

      console.log('retailerData -----', retailerData);

      const consumerData: ConsumerData = {
        phoneNumber: resBody.phone,
        phoneNumberContractor: '',
        userType: 'Contractor',
        token: tokenData instanceof Error ? '' : tokenData,
        companyName: resBody.companyUser,
        rewardName:
          resBody.items?.length > 1
            ? resBody.items?.map(item => item.name).join(', ')
            : resBody.items[0].name,
        deliveryStatus: resBody.actionStatus === 'COMPLETED' ? 'Delivered' : 'Processing',
      };

      console.log('consumerData -----', consumerData);

      const url =
        'https://sleekflow-a6aeg3bth3f5fneq.z01.azurefd.net/v1/flow-hub/Public/e';

      const options = {
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Sleekflow-Workflow-Webhook-Trigger-Id': 'qmAUAbak87MY7mVN-Wbyu1ZLrkYvpRWNB',
          'X-Sleekflow-Workflow-Validation-Token': 'RH251TWGVDTGHN1M',
        },
      };

      // Send both requests concurrently
      const [retailerResponse, consumerResponse] = await Promise.allSettled([
        axios.post(url, retailerData, options),
        axios.post(url, consumerData, options),
      ]);

      if (retailerResponse.status === 'fulfilled') {
        console.log(
          'whatsapp webhook sent success retailerData',
          retailerResponse.value.data
        );
      } else {
        console.error(
          'whatsapp webhook sent error retailerData:',
          retailerResponse.reason
        );
      }

      if (consumerResponse.status === 'fulfilled') {
        console.log(
          'whatsapp webhook sent success consumerData',
          consumerResponse.value.data
        );
      } else {
        console.error(
          'whatsapp webhook sent error consumerData:',
          consumerResponse.reason
        );
      }

      return {
        success: true,
        data: resBody,
      };
    }
    return null;
  } catch (err: any) {
    console.error('Error Register Sleekflow: ', err.message);
    return {
      success: false,
      message: 'Failed to send message!',
      error: err.message,
    };
  }
};

export const getSleekflowRequiredData = async (
  companyId: string,
  comUserId: string
): Promise<SleekflowRequiredData | SleekflowResponse> => {
  try {
    const userData = await prismaByCompany(companyId).companyUser.findUnique({
      where: { id: comUserId },
    });

    const companyData = (await prismaByCompany(companyId).company.findUnique({
      where: {
        id: companyId,
      },
      select: {
        id: true,
        name: true,
        configNoti: true,
      },
    })) as { configNoti: ConfigNoti } | null;

    if (!userData || !companyData || !companyData.configNoti?.sleekflow?.id) {
      throw new Error('Required data not found');
    }

    const sleekResData: SleekflowRequiredData = {
      sleekflowId: companyData.configNoti.sleekflow.id,
      PhoneNumber: userData.phone ?? '',
    };
    return sleekResData;
  } catch (err: any) {
    console.error('Error Register Sleekflow: ', err.message);
    return {
      success: false,
      message: 'Failed to send message!',
      error: err.message,
    };
  }
};

export const sendSmsUsingSleekflow = async (
  resBody: SmsBody
): Promise<SleekflowResponse> => {
  try {
    const paramData: SmsParamData = {
      RedemptionPrize: resBody.RedemptionPrize,
      PhoneNumber: resBody.PhoneNumber,
      DeliveryStatus: resBody.DeliveryStatus,
    };

    const options = {
      method: 'POST' as const,
      url: 'https://api.sleekflow.io/api/contact/addOrUpdate',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Sleekflow-Api-Key': resBody.sleekflowId,
      },
      data: [paramData],
    };

    const { data } = await axios.request(options);

    return {
      success: true,
      data: data,
    };
  } catch (err: any) {
    console.error('Error Register Sleekflow: ', err.message);
    return {
      success: false,
      message: 'Failed to send message!',
      error: err.message,
    };
  }
};

export const smsMetaWhatsAppMessage = async (
  metaWhatsAppMessage: MetaWhatsAppMessage,
  to: string,
  status: 'APPROVED' | 'REJECTED',
  rejected_reason?: string
): Promise<SleekflowResponse> => {
  try {
    const approve_template = metaWhatsAppMessage.approve_template;
    const reject_template = metaWhatsAppMessage.reject_template;
    const meta_token = metaWhatsAppMessage.meta_token;
    const phone_number_id = metaWhatsAppMessage.phone_number_id;
    const language_code = metaWhatsAppMessage.language_code;

    const messageTemplate = status === 'APPROVED' ? approve_template : reject_template;

    const metaMessageObj: MetaMessageObj = {
      method: 'POST',
      url: `https://graph.facebook.com/v20.0/${phone_number_id}/messages?access_token=${meta_token}`,
      data: {
        messaging_product: 'whatsapp',
        to: to,
        type: 'template',
        template: {
          name: messageTemplate,
          language: {
            code: language_code,
          },
        },
      },
      headers: { 'Content-Type': 'application/json' },
    };

    if (status === 'REJECTED' && rejected_reason) {
      metaMessageObj.data.template.components = [
        {
          type: 'body',
          parameters: [
            {
              type: 'text',
              text: rejected_reason,
            },
          ],
        },
      ];
    }

    const response = await axios(metaMessageObj);
    console.log('whatsapp message success meta ----', response.data);

    return {
      success: true,
      data: response.data,
    };
  } catch (err: any) {
    console.log('whatsapp message error ----', to, err.response);
    return {
      success: false,
      message: `Failed to send whatsapp message to ${to}`,
      error: err.message,
    };
  }
};

export const sendWhatsAppMessageWithWebHook = async ({
  phoneNumber,
  status,
  reason,
  userName,
  webhookData,
}: WhatsAppMessageWithWebHookParams): Promise<SleekflowResponse> => {
  try {
    const webhookUrl = webhookData.webhookUrl;
    const triggerId = webhookData.triggerId;
    const validationToken = webhookData.validationToken;
    const url = `${webhookUrl}/${triggerId}/${validationToken}`;

    const data: {
      phoneNumber: string;
      status: string;
      name: string;
      reason?: string;
    } = {
      phoneNumber: phoneNumber,
      status,
      name: userName,
    };

    if (status === 'rejected' && reason) {
      data.reason = reason;
    }

    console.log('data -------', data);

    const options = {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    };

    const response = await axios.post(url, data, options);
    console.log('whatsapp webhook sent success', response.data);

    return {
      success: true,
      data: response.data,
    };
  } catch (error: any) {
    console.error('whatsapp webhook sent error:', error);
    return {
      success: false,
      message: 'Whatsapp webhook sent error',
      error: error.message,
    };
  }
};
