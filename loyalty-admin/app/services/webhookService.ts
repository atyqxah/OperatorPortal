import axios from 'axios';
import crypto from 'crypto';

import type { WebhookPayload } from '../consts/webhook.const';
import { prismaByCompany } from '../utils/db.server';

class WebhookService {
  async dispatchWebhook(payload: WebhookPayload): Promise<void> {
    const { eventName, projectId, companyId, comUserId, data } = payload;

    try {
      const project = await prismaByCompany(companyId).project.findFirst({
        where: { id: projectId },
      });

      const webhookConfig = project?.config?.webhook;
      if (!webhookConfig) {
        console.log(
          `No webhook configured for event: ${eventName}, project: ${projectId}`
        );
        return;
      }

      const foundEvents = webhookConfig.events.filter(
        (event: { name: string; parameters?: string[]; endpoint: string }) =>
          event.name === eventName
      );

      if (!foundEvents || foundEvents.length === 0) {
        console.log(
          `No specific webhook events found for eventName: ${eventName} in project: ${projectId}`
        );
        return;
      }

      console.log(
        `Processing ${foundEvents.length} webhook(s) for event: ${eventName}, project: ${projectId}`
      );

      for (const foundEvent of foundEvents) {
        // Filter payload based on specified parameters
        const { parameters, endpoint } = foundEvent;

        const filteredData: Record<string, any> = parameters
          ? parameters.reduce<Record<string, any>>(
              (acc: Record<string, any>, key: string) => {
                if (data[key] !== undefined) acc[key] = data[key];
                return acc;
              },
              {}
            )
          : data; // If no parameters are specified, send the full payload
        const hmac = crypto
          .createHmac('sha256', webhookConfig.secret)
          .update(JSON.stringify(filteredData))
          .digest('hex');

        // Create a history record
        const historyRecord = await prismaByCompany(companyId).webhookHistory.create({
          data: {
            eventName,
            endpoint, // Use endpoint from the specific foundEvent
            companyId,
            projectId,
            comUserId,
            requestData: filteredData,
            status: 'PENDING',
          },
        });

        try {
          const response = await axios.post(foundEvent.endpoint, filteredData, {
            headers: {
              'Content-Type': 'application/json',
              'x-webhook-signature': hmac,
            },
          });

          if (response.status === 200) {
            // Success: Update history record
            await prismaByCompany(companyId).webhookHistory.update({
              where: { id: historyRecord.id },
              data: {
                responseCode: response.status,
                responseBody: response.data,
                status: 'SUCCESS',
                triggeredCount: { increment: 1 },
              },
            });

            console.log(
              `Webhook fired successfully for event: ${eventName}, project: ${projectId}, endpoint: ${foundEvent.endpoint}`
            );
          } else {
            // Non-successful response: Treat as failure
            await prismaByCompany(companyId).webhookHistory.update({
              where: { id: historyRecord.id },
              data: {
                responseCode: response.status,
                responseBody: response.data,
                status: 'FAILED',
                triggeredCount: { increment: 1 },
              },
            });

            console.error(
              `Webhook fired for project ${projectId} but endpoint ${foundEvent.endpoint} returned non-2xx response: ${response.status}`
            );
          }
        } catch (error: any) {
          // Handle connection or server errors
          await prismaByCompany(companyId).webhookHistory.update({
            where: { id: historyRecord.id },
            data: {
              responseCode: error.response?.status || 500,
              responseBody: error.response?.data || error.message,
              status: 'FAILED',
              triggeredCount: { increment: 1 },
            },
          });

          console.error(
            `Error dispatching webhook for project ${projectId} to ${foundEvent.endpoint}:`,
            error
          );
        }
      }
    } catch (error) {
      console.error('Error processing webhook payload:', error);
    }
  }
}
export default new WebhookService();
