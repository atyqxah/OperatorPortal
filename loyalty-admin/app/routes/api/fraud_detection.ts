import { FraudcaseStatus, StatusActive } from '@prisma/client';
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
      // todo get user and check status if still suspended then popup to update the status
      try {
        if (!companyId) throw new Response('Invalid Company ID', { status: 401 });

        const fraudCase = await prismaByCompany(companyId).fraudcase.update({
          where: {
            id: data.fraudId,
          },
          data: {
            status: data.status,
            remark: {
              push: data.remarks,
            },
          },
        });

        const companyUserData = await prismaByCompany(companyId).companyUser.findUnique({
          where: {
            id: data.comUserId,
          },
          select: {
            id: true,
            status: true,
          },
        });

        // create user status update activity
        await prismaByCompany(companyId).activity.create({
          data: {
            activity: `OPERATOR_UPDATE_FRAUD_STATUS_TO_${data.status}`,
            metadata: {
              updatedBy: validatorId,
              type: 'FRAUD_STATUS_UPDATE',
            },
            comUserId: data.comUserId,
            companyId,
          },
        });

        return json({
          message: 'Fraud status updated successfully',
          success: true,
          fraudCase: fraudCase,
          suspended:
            data.status === FraudcaseStatus.RESOLVED &&
            companyUserData?.status === StatusActive.SUSPENDED
              ? companyUserData
              : null,
        });
      } catch (error) {
        console.error('Error in updateCustomerStatus: -------', error);
        const errorMessage =
          error instanceof Error ? error.message : 'Failed to update user status.';
        return json({
          message: errorMessage,
          success: false,
        });
      }
    }
  }
};
