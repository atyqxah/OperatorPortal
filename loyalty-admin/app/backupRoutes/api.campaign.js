import { json } from '@remix-run/node';

import { createCampaign, deleteCampaign, updateCampaign } from '../controller/campaign';

const defineFormData = body => {
  const {
    name,
    description,
    imageUrl,
    isActive,
    startAt,
    endAt,
    type,
    // cOptionType,
    rewardDecision,
    rewardId,
    config,
    skuIds,
    companyId,
  } = body;

  const formData = {
    name,
    description,
    imageUrl,
    isActive,
    startAt: startAt ? new Date(startAt) : undefined,
    endAt: endAt ? new Date(endAt) : undefined,
    type,
    // cOptionType,
    rewardDecision,
    rewardId: rewardId ?? null,
    config,
    skuIds,
    companyId,
  };

  // console.log(formData)
  // reward_id: undefined
  const filterFormData = Object.fromEntries(
    Object.entries(formData).filter(([_, value]) => value !== undefined)
  );
  // console.log(filterFormData)
  return filterFormData;
};

export const action = async ({ request }) => {
  switch (request.method) {
    case 'POST': {
      const body = await request.json();
      const { companyId } = body;
      const formData = defineFormData(body);

      const newRecord = await createCampaign(companyId, formData);
      return json(newRecord, 200);
    }
    case 'PUT': {
      const body = await request.json();
      const { companyId, id } = body;
      const formData = defineFormData(body);

      await updateCampaign(companyId, id, formData);
      return json({ success: true }, 200);
    }
    case 'PATCH': {
      /* handle "PATCH" */
    }
    case 'DELETE': {
      const body = await request.json();
      const { companyId, id } = body;

      const formData = {
        isActive: false,
      };

      await deleteCampaign(companyId, id, formData);
      return json({ success: true }, 200);
    }
  }
};
