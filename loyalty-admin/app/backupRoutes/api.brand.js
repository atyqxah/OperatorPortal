// import { MQChannel, connectQueue } from '../utils/rabbitmq.server'
import { json } from '@remix-run/node';

import { getBrands } from '../controller/brand';
import { getSession } from '../session';
import { prismaByCompany } from '../utils/db.server';

export async function loader({ request }) {
  // const companyId = params.companyId
  // console.log('api.brand.loader')
  const data = await getBrands('0b54dfd3-5e69-48eb-a3f6-2a6f2bc34060');
  return json(data);
}

export const action = async ({ request }) => {
  // console.log('request', request)

  switch (request.method) {
    case 'PATCH': {
      const session = await getSession(request.headers.get('Cookie'));
      const companyId = session.get('companyId');

      try {
        const data = await request.json();
        console.log('data -------', data);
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
  }
};
