import { ActionFunctionArgs, json } from '@remix-run/node';

import { getItemDelivery } from '../../../controller/order';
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
      try {
        const body = await request.json();

        const { companyId, ...filterData } = body;

        if (!companyId || typeof companyId !== 'string') {
          return json(
            {
              success: false,
              message: 'Validation failed',
              errors: ['companyId is required (string)'],
            },
            { status: 400 }
          );
        }

        const data = await getItemDelivery(companyId, filterData);
        return json({ success: true, data });
      } catch (error) {
        console.error('Error retrieving poslaju delivery:', error);
        return json(
          {
            success: false,
            data: null,
            message: 'Server error while retrieving poslaju delivery data.',
          },
          { status: 500 }
        );
      }
    }
  }
  return json({ success: false, message: 'Method not allowed' }, { status: 405 });
};
