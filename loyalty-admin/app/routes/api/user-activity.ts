import { ActionFunctionArgs, json } from '@remix-run/node';

import { getSession } from '../../session.js';
import { prismaByCompany } from '../../utils/db.server.js';

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const adminUserId = session.get('adminUserId');

  switch (request.method) {
    case 'POST': {
      try {
        const data = await request.json();
        if (!companyId) {
          return json({ message: 'Invalid company credentials' }, 200);
        }

        await prismaByCompany(companyId).adminActivity.create({
          data: {
            activity: data?.activity,
            metadata: data?.metaData,
            createdAt: new Date(),
            adminUser: adminUserId ? { connect: { id: adminUserId } } : undefined,
          },
        });

        return null;
      } catch (error) {
        console.log(error);
      }
    }
  }
};
