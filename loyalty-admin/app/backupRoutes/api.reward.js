import { json } from '@remix-run/node';

import { createReward, updateReward } from '../controller/reward';
import { generateUniqueCode } from '../utils/helpers';

const defineFormData = body => {
  const {
    companyId,
    name,
    shortCode,
    qtyMax,
    type,
    rewardValue,
    isStatic,
    isActive,
    expiredAt,
  } = body;

  const formData = {
    companyId,
    name,
    shortCode,
    qtyMax,
    type,
    rewardValue,
    isStatic,
    isActive,
    expiredAt: expiredAt ? new Date(expiredAt) : null,
  };

  return Object.fromEntries(
    Object.entries(formData).filter(([_, value]) => value !== null)
  );
};

async function createRewardWithRetry(companyId, formData) {
  let retries = 3;

  while (retries > 0) {
    try {
      const newRecord = await createReward(companyId, formData);
      return newRecord;
    } catch (error) {
      if (error.code !== 'P2002') {
        throw error;
      }
    }

    formData.shortCode = generateUniqueCode(7);
    retries--;
  }

  return {
    success: false,
    message: 'Failed to create reward after 3 retries',
  };
}

export const action = async ({ request }) => {
  switch (request.method) {
    case 'POST': {
      const body = await request.json();
      const { companyId } = body;
      const formData = defineFormData(body);
      formData.shortCode = generateUniqueCode(7);

      const newRecord = await createRewardWithRetry(companyId, formData);

      return json(newRecord, 200);
    }
    case 'PUT': {
      const body = await request.json();
      const { companyId, id } = body;
      const formData = defineFormData(body);

      await updateReward(companyId, id, formData);
      return json({ success: true }, 200);
    }

    case 'DELETE': {
      const body = await request.json();
      const { companyId, id } = body;

      const formData = {
        isActive: false,
      };

      await updateReward(companyId, id, formData);
      return json({ success: true }, 200);
    }
  }
};
