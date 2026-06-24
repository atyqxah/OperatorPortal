import {
  createTierByCompanyId,
  softDeleteTierByCompanyId,
  updateTierByCompanyId,
} from '../controller/tier.controller';
import { filterFormData } from '../utils/apiHelper';
import { successResponse } from '../utils/apiResponse';

const defineFormData = body => {
  const { name, level, minUnits, multiplier, companyId, isActive } = body;

  let formData = {
    name,
    level,
    minUnits,
    multiplier,
    companyId,
    isActive,
  };

  if (body?.id) {
    formData = { ...formData, id: body.id };
  }

  return filterFormData(formData);
};

const API_NAME = 'Tier';

export const action = async ({ request }) => {
  switch (request.method) {
    case 'POST': {
      const body = await request.json();
      const { companyId } = body;
      const formData = defineFormData(body);

      return successResponse(
        await createTierByCompanyId(companyId, formData),
        `Create ${API_NAME} successful.`
      );
    }
    case 'PUT': {
      const body = await request.json();
      const { companyId } = body;
      const formData = defineFormData(body);

      return successResponse(
        await updateTierByCompanyId(companyId, formData),
        `Update ${API_NAME} successful.`
      );
    }
    case 'PATCH': {
      const body = await request.json();
      const { companyId } = body;
      const formData = defineFormData(body);

      return successResponse(
        await updateTierByCompanyId(companyId, formData),
        `Update ${API_NAME} successful.`
      );
    }
    case 'DELETE': {
      const body = await request.json();
      const { companyId, id } = body;

      return successResponse(
        await softDeleteTierByCompanyId(companyId, id),
        `Delete ${API_NAME} successful.`
      );
    }
  }
};
