import {
  ActionFunctionArgs,
  // unstable_parseMultipartFormData,
  // unstable_createMemoryUploadHandler,
  // unstable_composeUploadHandlers,
  // unstable_createFileUploadHandler,
  json,
} from '@remix-run/node';

import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';

// import { compressImage } from '../utils/helpers'

export const action = async ({ request }: ActionFunctionArgs) => {
  switch (request.method) {
    case 'PATCH': {
      const session = await getSession(request.headers.get('Cookie'));
      const companyId = session.get('companyId');

      try {
        const data = await request.json();
        // console.log('data -------', data)
        if (!companyId) throw new Response('Invalid Company ID', { status: 401 });

        const dataRes = await prismaByCompany(companyId).brand.create({
          data: {
            name: data.name,
            description: data.description,
            imageUrl: data.imageUrl,
            companyId: companyId,
          },
        });
        return json({ success: true, data: dataRes });
        // Rest of your code...
      } catch (error) {
        console.error('Error handling file upload:', error);
        return json({ success: false, data: null, error: 'File upload failed' });
      }
    }

    case 'POST': {
      const session = await getSession(request.headers.get('Cookie'));
      const companyId = session.get('companyId');

      try {
        const data = await request.json();
        if (!companyId) throw new Response('Invalid Company ID', { status: 401 });

        const dataRes = await prismaByCompany(companyId).sku.create({
          data: {
            name: data.name,
            info: data.description,
            brandId: data.brandId,
            companyId: companyId,
          },
        });
        return json({ success: true, data: dataRes });
        // Rest of your code...
      } catch (error) {
        console.error('Error handling file upload:', error);
        return json({ success: false, data: null, error: 'File upload failed' });
      }
    }
  }
};
