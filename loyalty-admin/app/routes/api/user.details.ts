import { json } from '@remix-run/node';
import type { ActionFunction } from '@remix-run/node';
import { compare } from 'bcryptjs';

import { prismaByCompany } from '../../utils/db.server';

export const action: ActionFunction = async ({ request }) => {
  switch (request.method) {
    case 'POST': {
      try {
        const data = await request.json();

        const user = await prismaByCompany(data.companyId).companyUser.findFirst({
          where: {
            email: data.email,
          },
        });

        if (!user || user === null) {
          return json({ success: false, data: null, message: 'User not found' });
        }

        if (!user.password) {
          return json({ message: 'Invalid email or password' }, 200);
        }

        const passwordValid = await compare(data.password, user.password);

        if (!passwordValid) {
          return json({ message: 'Invalid email or password' }, 200);
        }

        return json({ success: true, data: user });
      } catch (error) {
        console.error('User not found', error);
        return json({ success: false, data: null, message: 'User not found' });
      }
    }
  }
};
