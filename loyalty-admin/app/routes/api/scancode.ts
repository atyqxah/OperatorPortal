import { ActionFunctionArgs, json } from '@remix-run/node';

import { createBulkScanCode } from '../../controller/scancode.controller';
import authenticator from '../../services/authenticator';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';

const defineFormData = (body: {
  companyId: string;
  code: string;
  isScaned: boolean;
  campaignId: string;
  label: string;
}) => {
  const { companyId, code, isScaned, campaignId, label } = body;

  const formData = {
    code,
    isScaned,
    campaignId,
    companyId,
    label,
  };

  const filterFormData = Object.fromEntries(
    Object.entries(formData).filter(([_, value]) => value !== undefined)
  );

  return filterFormData;
};

interface RequestData {
  companyId: string;
  comUserId: string;
}

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);

  if (!isAuthenticated) {
    return json({ message: 'Not authenticated' }, 401);
  }

  switch (request.method) {
    case 'POST': {
      const body = await request.json();
      const { companyId, codes } = body;

      console.log('body ------', body);

      const formData = defineFormData(body);

      // for (let i = 0; i < maxNumber; i++)
      const formDataArray: { [k: string]: any }[] = [];

      codes.forEach((code: string) => {
        formDataArray.push({ ...formData, code });
      });

      /* for (let index = 0; index < maxNumber; index++) {
        formDataArray.push(formData)
      } */
      let newRecord: any;

      newRecord = await createBulkScanCode(companyId, formDataArray);

      console.log('newRecord ------', newRecord?.count);
      return json(newRecord, 200);
    }
    case 'PATCH': {
      try {
        const data: RequestData = await request.json();
        const { companyId, comUserId } = data;
        if (!companyId || !comUserId) {
          return json(
            { success: false, message: 'Missing required parameters' },
            { status: 400 }
          );
        }

        const scans = await prismaByCompany(companyId).scancodeEntry.findMany({
          where: {
            companyId,
            comUserId,
          },
          orderBy: {
            createdAt: 'desc',
          },
        });

        const rewardIds: string[] = scans.flatMap(scan => scan.selectedRewardIds);

        const rewards = await prismaByCompany(companyId).reward.findMany({
          where: {
            id: { in: rewardIds },
          },
        });

        const responseData = scans.map(scan => {
          const rewardId = scan.selectedRewardIds[0];
          const reward = rewards.find(r => r.id === rewardId);
          return { ...scan, reward };
        });

        return json({ success: true, data: responseData });
      } catch (error) {
        console.error('Error fetching scan code history:', error);
        return json({ error: 'Internal Server Error' }, { status: 500 });
      }
    }
    default:
      return json({ error: 'Method Not Allowed' }, { status: 405 });
  }
};
