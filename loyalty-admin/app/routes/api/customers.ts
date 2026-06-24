import { Prisma, PrismaClient } from '@prisma/client';
import type { ActionFunction } from '@remix-run/node';
import { json } from '@remix-run/node';

import ImageService from '../../services/ImageService';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';

const prisma = new PrismaClient();

interface CountResult {
  count: number;
}

export const action: ActionFunction = async ({ request }) => {
  switch (request.method) {
    case 'GET': {
      const session = await getSession(request.headers.get('Cookie'));
      const companyId = session.get('companyId');

      try {
        const data = await request.json();

        let { page, pageSize } = data.pagination ?? {};

        if (!page) page = 1;
        if (!pageSize) pageSize = 100;

        const paginationParams = {
          take: Number(pageSize),
          skip: (Number(page) - 1) * Number(pageSize),
        };

        const whereParams = {
          ...data.query,
        };

        // Execute raw SQL query to get total count
        const totalQueryResult = await prisma.$queryRaw<CountResult[]>`
          SET app.current_company_id to ${companyId}
          SELECT COUNT(*) as count
          FROM CompanyUser
          WHERE ${Prisma.sql(whereParams)}`;

        const total = totalQueryResult[0]?.count || 0;

        // Execute raw SQL query to get paginated data
        const result = await prisma.$queryRaw`
          SELECT *
          FROM CompanyUser
          WHERE ${Prisma.sql(whereParams)}
          ORDER BY createdAt DESC
          LIMIT ${paginationParams.take}
          OFFSET ${paginationParams.skip}
        `;

        return {
          data: result,
          page: Number(page),
          pageSize: Number(pageSize),
          total,
        };
      } catch (error) {
        console.error('Error handling file upload:', error);
        return json({ success: false, data: null, error: 'File upload failed' });
      } finally {
        await prisma.$disconnect();
      }
    }
    case 'POST': {
      const session = await getSession(request.headers.get('Cookie'));

      const companyId = session.get('companyId');

      if (!companyId) throw new Response('Invalid Company ID', { status: 401 });

      const formData = await request.formData();
      const file = formData.get('imageData');

      if (!file) {
        return json({ success: false, error: 'Image file is required.' });
      }

      const companyUserId = formData.get('companyUserId')?.toString();
      const campaignId = formData.get('campaignId')?.toString();

      if (!companyUserId || !campaignId) {
        return json({
          success: false,
          error: 'Company User ID and Campaign ID are required.',
        });
      }

      try {
        const result = await ImageService.userUploadImage(
          companyId,
          companyUserId,
          campaignId,
          formData
        );

        return json({
          success: true,
          url: result.data.key,
        });
      } catch (error) {
        console.error('Error uploading file:', error);
        return json({ success: false, error: 'Error uploading file.' });
      }
    }
    case 'PATCH': {
      const session = await getSession(request.headers.get('Cookie'));
      const companyId = session.get('companyId');

      const data = await request.json();

      if (data.action === 'updateUsedDate') {
        const { rewardInstanceId, usedAt } = data;

        try {
          if (!companyId) {
            throw new Error('Company ID is required');
          }
          const result = await prismaByCompany(companyId).rewardInstance.update({
            where: { id: rewardInstanceId },
            data: {
              usedAt: new Date(usedAt),
            },
          });

          return json({
            success: true,
            message: 'Used date updated successfully',
            data: result,
          });
        } catch (error) {
          console.error('Error updating used date:', error);
          return json(
            {
              success: false,
              error: 'Failed to update used date',
              details: error instanceof Error ? error.message : 'Unknown error',
            },
            { status: 500 }
          );
        }
      }

      const receiptId = data.receiptId;
      const imageUrl = data.imageUrl;

      if (receiptId && imageUrl) {
        try {
          if (!companyId) throw new Response('Invalid Company ID', { status: 401 });
          const result = await prismaByCompany(companyId).receipt.update({
            where: { id: receiptId },
            data: {
              imageKey: imageUrl,
            },
          });
          console.log('result', result);
          return json({
            success: true,
            url: result.imageKey,
          });
        } catch (error) {
          console.error('Error uploading file:', error);
          return json({ success: false, error: 'Error uploading file.' });
        }
      }

      return json(
        {
          success: false,
          error: 'Invalid PATCH request - missing required data',
        },
        { status: 400 }
      );
    }

    default:
      return json(
        {
          success: false,
          error: 'Method not allowed',
        },
        { status: 405 }
      );
  }
};
