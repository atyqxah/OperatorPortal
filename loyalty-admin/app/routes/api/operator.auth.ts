import type { ActionFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { compare } from 'bcryptjs';

import { commitSession, destroySession, getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';

export const action = async ({ request }: ActionFunctionArgs) => {
  switch (request.method) {
    case 'POST': {
      try {
        const session = await getSession(request.headers.get('Cookie'));
        const data = await request.json();

        if (!data.companyId) {
          return json({ message: 'Invalid company credentials' }, 200);
        }

        const user = await prismaByCompany(data.companyId).adminUser.findFirst({
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            password: true,
            role: true,
          },
          where: {
            email: data.email.trim().toLowerCase(),
          },
        });

        if (!user) {
          return json({ message: 'Invalid email or password' }, 200);
        }
        const passwordValid = await compare(data.password, user.password);

        if (!user.password || !passwordValid) {
          return json({ message: 'Invalid email or password' }, 200);
        }

        // TODO: change all the comUserId to adminUserId
        session.set('comUserId', user?.id);
        session.set('adminUserId', user?.id);
        session.set('companyId', data?.companyId);
        session.set('isAuthenticated', true);

        const cookie = await commitSession(session);

        return json(
          { data: 'Login successful', user: user },
          {
            headers: {
              'Set-Cookie': cookie,
            },
          }
        );
      } catch (error) {
        console.log('first error ======', error);
        return json({ message: (error as Error).message }, 200);
      }
    }

    case 'PUT': {
      const session = await getSession(request.headers.get('Cookie'));
      const companyId = session.get('companyId');
      const adminUserId = session.get('adminUserId');

      if (!companyId) {
        return json({ message: 'Invalid company credentials' }, 200);
      }

      // user activity for logout
      await prismaByCompany(companyId).adminActivity.create({
        data: {
          activity: 'Logout successful at Logout Page',
          adminUser: {
            connect: { id: adminUserId },
          },
          createdAt: new Date().toISOString(),
        },
      });

      return json(
        { message: 'Logout successful', companyId },
        {
          headers: {
            'Set-Cookie': await destroySession(session),
          },
        }
      );
    }
  }
};
