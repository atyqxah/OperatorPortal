import type { JsonBody } from 'aws-sdk/clients/wafv2';

import ApiService from '../services/ApiService';

export const logActivity = async (activityMessage: string, metaData?: JsonBody) => {
  let userActivity;
  if (metaData) {
    userActivity = {
      activity: activityMessage,
      metaData: metaData ? metaData : null,
    };
  } else {
    userActivity = {
      activity: activityMessage,
    };
  }

  try {
    await ApiService.post(`/api/user/activity`, userActivity);
  } catch (error) {
    console.error('Error posting user activity', error);
  }

  return null;
};
