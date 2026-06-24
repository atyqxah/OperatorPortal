import { ActionFunctionArgs, json } from '@remix-run/node';

import {
  getCampaignEntries,
  getCampaignEntriesForManualTransfer,
  getCampaignEntriesForManualTransferMissionType,
} from '../../../controller/receipt';
import authenticator from '../../../services/authenticator';
import { getSession } from '../../../session';
import { getSignedUrl } from '../../../utils/aws';

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);

  if (!isAuthenticated) {
    return json({ message: 'Not authenticated' }, 401);
  }

  switch (request.method) {
    case 'POST': {
      console.log('hit here, post request ---');
      const body = await request.json();
      console.log('API POST body---', body);
      if (body.manualTransferRewards) {
        if (body.campaignType === 'MISSION') {
          const data = await getCampaignEntriesForManualTransferMissionType(body);
          return json(data, 200);
        } else {
          const data = await getCampaignEntriesForManualTransfer(body);
          return json(data, 200);
        }
      } else {
        const data = await getCampaignEntries(body);
        return json(data, 200);
      }
    }

    case 'PATCH': {
      const imageKey = await request.json();
      const imageObject = await getSignedUrl(imageKey?.imageKey);
      // console.log('imageObject', imageObject)
      if (imageObject instanceof Error) {
        return json({ message: 'Image not found.' }, 404);
      }

      return json(imageObject, 200);
    }
  }
};
