import { ActionFunctionArgs, json } from '@remix-run/node';

import receiptService from '../../../services/ReceiptService';
import authenticator from '../../../services/authenticator';
import { getSession } from '../../../session';

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);
  if (!isAuthenticated) {
    return json({ message: 'Not authenticated' }, 401);
  }

  switch (request.method) {
    case 'POST': {
      const body = await request.json();
      const { companyId, campaignId, campaignEntryId, reason, validatorId, receiptId } = body;

      if (!companyId || !campaignId || !campaignEntryId || !validatorId || !receiptId) {
        return json(
          {
            success: false,
            message: 'Missing required parameters',
          },
          400
        );
      }

      const res = await receiptService.rejectReceiptAndEntry({
        companyId,
        campaignId,
        campaignEntryId,
        reason,
        validatorId,
        receiptId,
      });

      if (res.success) {
        return json(res, 200);
      } else {
        return json(res, 400);
      }
    }
  }
};
