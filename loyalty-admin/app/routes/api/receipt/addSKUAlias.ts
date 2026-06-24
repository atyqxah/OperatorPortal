import type { ActionFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { prismaByCompany } from '~/utils/db.server';

import { getSession } from '../../../session';

type SKUInfo = { alias?: string[]; [key: string]: any };

export const action = async ({ request }: ActionFunctionArgs) => {
  console.log('Received request to add SKU alias');
  if (request.method !== 'POST') {
    return json({ success: false, message: 'Error: Method not allowed' });
  }

  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  if (!companyId) {
    return json({ success: false, message: 'Error: Invalid Company ID' });
  }

  try {
    const data = await request.json();

    const { skuAlias, skuId } = data;

    const sku = await prismaByCompany(companyId).sku.findUnique({
      where: { id: skuId },
    });

    if (!sku) {
      console.error('Error: SKU not found');
      return json({ success: false, message: 'Error: SKU not found' });
    }

    const currentInfo: SKUInfo = sku.info ?? {};
    const currentAlias = currentInfo.alias ?? [];

    if (currentAlias.includes(skuAlias)) {
      return json({ success: false, message: 'Alias already exists for this SKU.' });
    }

    const updatedSku = await prismaByCompany(companyId).sku.update({
      where: { id: skuId },
      data: {
        info: {
          ...currentInfo,
          alias: [...currentAlias, skuAlias],
        },
      },
    });

    console.log('SKU alias added successfully:', updatedSku);

    return json({ success: true, message: 'SKU alias added successfully' });
  } catch (error) {
    console.error('Error adding SKU alias:', error);
    return json({ success: false, message: 'Error: Failed to add SKU alias' });
  }
};
