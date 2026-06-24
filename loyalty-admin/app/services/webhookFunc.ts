import webhookService from './webhookService';

export async function dispatchWebhookFunction(
  webhookType: string,
  companyId: string,
  projectId: string,
  companyUser: any,
  reqBody: any
) {
  if (projectId) {
    const webhookData = {
      eventName: webhookType,
      companyId,
      projectId,
      comUserId: companyUser.id,
      data: reqBody,
    };
    await webhookService.dispatchWebhook(webhookData);
  }
}
