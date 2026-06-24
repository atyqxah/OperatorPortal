import { StatusReward } from '@prisma/client';
import { json } from '@remix-run/node';

import { createRewardInstance, updateRewardInstance } from '../controller/rewardInstance';

const defineFormData = body => {
  const { rewardId, companyId, rewardValue, status, isActive, expiredAt } = body;

  const formData = {
    rewardId,
    companyId,
    rewardValue,
    status,
    isActive,
    expiredAt: expiredAt ? new Date(expiredAt) : null,
  };

  return Object.fromEntries(
    Object.entries(formData).filter(([_, value]) => value !== null)
  );
};

export const action = async ({ request }) => {
  switch (request.method) {
    case 'POST': {
      const body = await request.json();
      const { companyId } = body;
      const formData = defineFormData(body);

      const newRecord = await createRewardInstance(companyId, formData);
      return json(newRecord, 200);
    }
    case 'PUT': {
      const body = await request.json();
      const { companyId, id } = body;
      const formData = defineFormData(body);

      await updateRewardInstance(companyId, id, formData);
      return json({ success: true }, 200);
    }
    case 'PATCH': {
      /* handle "PATCH" */
    }
    case 'DELETE': {
      const body = await request.json();
      const { companyId, id } = body;

      const formData = {
        deletedAt: new Date(),
      };

      await updateRewardInstance(companyId, id, formData);
      return json({ success: true }, 200);
    }
  }
};
