import { json } from '@remix-run/node';
import type { ActionFunction } from '@remix-run/node';

import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';

export const action: ActionFunction = async ({ request }) => {
  switch (request.method) {
    case 'PATCH': {
      const session = await getSession(request.headers.get('Cookie'));
      const companyId = session.get('companyId');
      const validatorId = session.get('adminUserId');

      const data = await request.json();
      console.log('API: DATA', data);

      let payload: any = {};

      if (data.name || data.email || data.phone) {
        if (data.name && data.name.trim() !== '') payload.name = data.name;
        if (data.email && data.email.trim() !== '') payload.email = data.email;
        if (data.phone && data.phone.trim() !== '') payload.phone = data.phone;

        if (data.registerSource && typeof data.registerSource === 'object') {
          payload.registerSource = data.registerSource;
        }
      } else if (data.status) {
        payload.status = data.status;
      }
      // Handle any other field updates dynamically
      else {
        const excludeFields = ['comUserId', 'companyId', 'adminUserId'];

        Object.keys(data).forEach(key => {
          if (!excludeFields.includes(key)) {
            payload[key] = data[key];
          }
        });
      }

      console.log('API: PAYLOAD', payload);

      try {
        if (!companyId) throw new Response('Invalid Company ID', { status: 401 });
        if (!data.comUserId) throw new Response('User ID is required', { status: 400 });

        if (Object.keys(payload).length === 0) {
          throw new Response('No fields to update', { status: 400 });
        }

        const userData = await prismaByCompany(companyId).companyUser.update({
          where: {
            id: data.comUserId,
          },
          data: payload,
        });

        // Create activity log for the update
        const activityType = data.status ? 'USER_STATUS_UPDATE' : 'USER_DETAILS_UPDATE';
        const activityMessage = data.status
          ? `OPERATOR_UPDATE_USER_STATUS_TO_${data.status}`
          : 'OPERATOR_UPDATE_USER_DETAILS';

        await prismaByCompany(companyId).activity.create({
          data: {
            activity: activityMessage,
            metadata: {
              updatedBy: validatorId,
              type: activityType,
              updatedFields: Object.keys(payload),
              remark: data.remarks || null,
            },
            comUserId: data.comUserId,
            companyId,
          },
        });

        return json({
          message: data.status
            ? 'User status updated successfully'
            : 'User details updated successfully',
          success: true,
          userData: userData,
        });
      } catch (error) {
        console.error('Error in updateCustomer: -------', error);

        if (error instanceof Error && error.message.includes('Unique constraint')) {
          return json({
            message: 'Email or phone number already exists',
            success: false,
          });
        }

        const errorMessage =
          error instanceof Error ? error.message : 'Failed to update user.';
        return json({
          message: errorMessage,
          success: false,
        });
      }
    }
  }
};
