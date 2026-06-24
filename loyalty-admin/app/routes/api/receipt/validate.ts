import { StatusActive } from '@prisma/client';
import { json } from '@remix-run/node';
import type { ActionFunctionArgs } from '@remix-run/node';
import jwt from 'jsonwebtoken';
import fraudDetectionService from '~/services/FraudDetectionService';
import emailService from '~/services/email.service';
import { generateUniqueCode } from '~/utils/helpers';

import { updateReceipt } from '../../../controller/receipt';
import authenticator from '../../../services/authenticator';
import { getSession } from '../../../session';
import { prismaByCompany } from '../../../utils/db.server';
import { validateReceipt } from './utils';

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);
  const authorization = request.headers.get('authorization');
  const companyId = session.get('companyId');
  const token =
    authorization &&
      authorization.split(' ')[1] &&
      authorization.split(' ')[0] === 'Bearer'
      ? authorization.split(' ')[1]
      : null;

  if (!isAuthenticated && !token) {
    return json({ message: 'Not authenticated' }, 401);
  }

  if (token) {
    try {
      jwt.verify(token, process.env.DRIVE_API_KEY || '');
    } catch (error) {
      return json({ message: 'Not authenticated' }, 401);
    }
  }

  switch (request.method) {
    case 'POST': {
      try {
        const formData = await request.json();
        type DuplicateCode = {
          duplicatedField: string;
          source: string;
          retailerName?: string;
        };

        if (!formData.storeCode) {
          const uniqueStoreCode = generateUniqueCode(12);
          formData.storeCode = uniqueStoreCode.toUpperCase();
        }
        // console.log('uniqueStoreCode -----', uniqueStoreCode.toUpperCase())
        // formData ----- {
        //   name: 'Van Tha Bawi Uk',
        //   storeCode: '1230001',
        //   channel: 'IP',
        //   storeType: 'Test',
        //   region: 'Kuala Lumpur',
        //   address: '18 a, Jalan Sanp Peng',
        //   state: 'KUL',
        //   postcode: '55200'
        // }

        let duplicateCodes: DuplicateCode[] = [];

        if (formData.storeCode) {
          if (!companyId) {
            return json({ message: 'Company ID is missing' }, 400);
          }
          const storeCodeDuplicates = await prismaByCompany(companyId).retailer.findMany({
            where: {
              storeCode: {
                in: [formData.storeCode],
                mode: 'insensitive',
              },
            },
          });

          if (storeCodeDuplicates.length > 0) {
            duplicateCodes = [
              ...duplicateCodes,
              ...storeCodeDuplicates.map(dup => ({
                ...dup,
                duplicatedField: dup.storeCode,
                source: 'Store Code',
              })),
            ];
          }
        }

        if (!duplicateCodes.length) {
          type RetailerData = {
            name: string;
            storeCode: string;
            status: StatusActive;
            companyId: string;
            channel?: string;
            storeType?: string;
            region?: string;
            address?: string;
            state?: string;
            postcode?: string;
            campaignId?: string;
          };

          if (!companyId) {
            return json({ message: 'Company ID is missing' }, 400);
          }

          const retailerData: RetailerData = {
            name: formData.name,
            storeCode: formData.storeCode,
            status: StatusActive.ACTIVE,
            companyId: companyId,
          };

          if (formData.channel) {
            retailerData['channel'] = formData.channel;
          }
          if (formData.storeType) {
            retailerData['storeType'] = formData.storeType;
          }
          if (formData.region) {
            retailerData['region'] = formData.region;
          }
          if (formData.address) {
            retailerData['address'] = formData.address;
          }
          if (formData.state) {
            retailerData['state'] = formData.state;
          }
          if (formData.postcode) {
            retailerData['postcode'] = formData.postcode;
          }

          // console.log('retailerData -----', retailerData)

          const retailers = await prismaByCompany(companyId).retailer.create({
            data: retailerData,
          });
          if (!retailers) {
            console.log('cant create retailer');
          }
          console.log('Retailer Created from receipt modal -----', retailers);
          const isprojectIdExist = await prismaByCompany(companyId).campaign.findMany({
            where: {
              id: formData.campaignId,
            },
            select: {
              projectId: true,
            },
          });

          if (isprojectIdExist.length > 0 && isprojectIdExist[0]?.projectId) {
            const projectId = isprojectIdExist[0]?.projectId;
            if (!projectId) {
              throw new Error('Missing projectId');
            }
            const projectRetailer = await prismaByCompany(
              companyId
            ).projectRetailers.findMany({
              where: {
                projectId,
                deletedAt: null,
              },
            });
            if (projectRetailer.length > 0) {
              const projectRetailerCreate = await prismaByCompany(
                companyId
              ).projectRetailers.create({
                data: {
                  projectId,
                  retailerId: retailers.id,
                },
              });
              console.info(
                'Project Retailer created: ',
                projectRetailerCreate ?? 'No data'
              );
            }
          }

          return json({
            success: true,
            message: 'Successfully, added a new retailer!',
            data: retailers,
          });
        } else {
          return json({
            success: false,
            data: 0,
            message: `Already exist! Duplicate Store Code: Please submit again! ${duplicateCodes
              .map(each => each.duplicatedField)
              .join(', ')}`,
          });
        }
      } catch (error) {
        console.error('Error handling file upload:', error);
        return json({ success: false, data: 0, message: 'Upload failed!' });
      }
    }

    case 'PATCH': {
      try {
        const body = await request.json();
        // after approved and reject , receipt status should not be updated
        // if (body.status === 'APPROVED' || body.status === 'REJECTED') {
        //   const guardReturn = await validateReceiptGuard(body);
        //   if (guardReturn !== null) {
        //     return guardReturn;
        //   }
        // }

        console.log('updateReceipt body', body)
        let data: {
          success?: boolean
          message?: string
          receiptUpdated?: boolean
          [key: string]: any
        } = {}
        if (body.status === 'REJECTED') {
          data = JSON.parse(JSON.stringify(body))
        } else if (body.status === 'APPROVED' && body.receiptUpdated && body.receiptUpdated === true) {
          data = JSON.parse(JSON.stringify(body))
        } else {
          data = await updateReceipt(body)
        }
        if (data && data.message && !data.success) {
          return json(
            {
              success: false,
              message: 'Server error.',
            },
            200
          );
        }

        if (body.status === 'APPROVED' || body.status === 'REJECTED') {
          if (body.status === 'APPROVED' && !body.receiptUpdated) {
            body.remark = data[0].remark;
          }
          const dataApprove = await validateReceipt(body);

          console.log('dataApprove ---------', dataApprove);

          // fraud detection
          if (body.status === 'APPROVED')
            fraudDetectionService.detectReceiptFraud(
              body.companyId,
              body.comUserId,
              body.id
            );

          // send sfmc notification
          emailService.sendEmailFromSFMC(
            body.companyId,
            body.comUserId,
            body.status === 'APPROVED' ? 'receiptApprove' : 'receiptReject',
            { rejectReason: body.reason, campaignEntryId: body.campaignEntryId }
          );

          return json(dataApprove, 200);
        } else {
          return json(
            {
              success: true,
              message: `Receipt was ${body.status} successfully!`,
              data: {
                ...data,
                message: `Receipt was ${body.status} successfully!`,
              },
            },
            200
          );
        }
      } catch (error) {
        console.log('error ----------', error);
        let errorMessage = 'Server error.';
        if (error instanceof Error) {
          errorMessage = error.message;
        }
        return json(
          {
            success: false,
            message: errorMessage,
          },
          200
        );
      }
    }

    case 'PUT': {
      try {
        const body = await request.json();

        // for item delivery update api
        if (body.updateDelivery) {
          console.log('receipt reward transfer update body -----', body);
          const getEntry = await prismaByCompany(body.companyId).campaignEntry.findUnique(
            {
              where: { id: body.campaignEntryId },
            }
          );
          //TODO: THIS LINE NEED TO BE CLEAR AS CAMPAIGN INPUT CAN BE NULL AND EMPTY OBJECT
          //@ts-ignore
          const updatingData = { ...getEntry.campaignInput };
          updatingData[body.voucherType] = {
            ...updatingData[body.voucherType],
            validatorId: body.validatorId,
            deliveryStatus: 'DELIVERED',
            deliveredDate: new Date(),
          };

          const data = await prismaByCompany(body.companyId).campaignEntry.update({
            where: { id: body.campaignEntryId },
            data: {
              campaignInput: updatingData,
            },
          });

          return json(
            {
              success: true,
              data: {
                ...data,
                message: 'Receipt updated successfully',
              },
            },
            200
          );
        } else {
          // normal update receipt
          console.log('receipt update body -----', body);
          const data = await updateReceipt(body);
          return json(
            {
              success: true,
              message: 'Receipt updated successfully',
              data: {
                ...data,
                message: 'Receipt updated successfully',
              },
            },
            200
          );
        }
      } catch (error) {
        let errorMessage = 'Server error.';
        if (error instanceof Error) {
          errorMessage = error.message;
        }
        return json(
          {
            success: false,
            message: errorMessage,
          },
          200
        );
      }
    }
  }
};
