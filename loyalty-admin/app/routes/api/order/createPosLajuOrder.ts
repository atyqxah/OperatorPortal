import { ActionFunctionArgs, json } from '@remix-run/node';
import { validateCreateOrderPayload } from '~/controller/order/validation';

import { createOrder } from '../../../controller/order';
import authenticator from '../../../services/authenticator';
import { getSession } from '../../../session';

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);
  const comUserId = session.get('comUserId');

  if (!isAuthenticated) {
    return json({ message: 'Authentication required' }, 401);
  }
  if (!comUserId) {
    return json({ message: 'User ID missing' }, 401);
  }

  switch (request.method) {
    case 'POST': {
      try {
        const body = await request.json();
        const errors = validateCreateOrderPayload(body);
        if (errors.length) {
          return json(
            {
              success: false,
              message: 'Validation failed',
              errors,
            },
            { status: 400 }
          );
        }

        const { companyId, ...orderData } = body;
        console.log('Creating order for companyId:', { companyId });

        const result = await createOrder(companyId, orderData, comUserId);

        return json({ success: true, data: result });
      } catch (error) {
        console.error('Error creating order:', error);
        return json(
          {
            success: false,
            data: null,
            message:
              error instanceof Error
                ? error.message
                : 'Server error while creating the data.',
          },
          { status: 500 }
        );
      }
    }
  }
  return json({ success: false, message: 'Method not allowed' }, { status: 405 });
};
