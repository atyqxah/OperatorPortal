import { ActionFunctionArgs, json } from '@remix-run/node';

import { getCampaignEntriesForItemDelivery } from '../../controller/receipt';
import authenticator from '../../services/authenticator';
import { triggerSleekflowSendMessageUserAndRetailer } from '../../services/sleekflowAndWhatsapp';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);

  if (!isAuthenticated) {
    return json({ message: 'Not authenticated', success: false });
  }

  switch (request.method) {
    case 'POST': {
      try {
        const resBody = await request.json();
        const data = await getCampaignEntriesForItemDelivery(resBody);
        return {
          success: true,
          data,
        };
      } catch (error) {
        return {
          success: false,
          data: null,
          message: 'Server error while fetching the data.',
        };
      }
    }

    case 'PATCH': {
      const resBody = await request.json();
      console.log('/api/order resBody ----', resBody);

      try {
        const orderUpdateData: any = {
          status: resBody.actionStatus,
        };

        if (resBody.remark !== undefined && resBody.remark !== null) {
          // Load existing remarks so we can merge instead of replacing
          const existingOrderForRemark = await prismaByCompany(
            resBody.companyId
          ).order.findUnique({
            where: { id: resBody.id },
            select: { remark: true },
          });

          const normalize = (v: any): string[] => {
            if (v === undefined || v === null) return [];
            if (Array.isArray(v)) {
              return v
                .flat(Infinity)
                .map(x => {
                  if (typeof x === 'string') return x.trim();
                  if (x && typeof x === 'object' && 'value' in x)
                    return String(x.value).trim();
                  return String(x).trim();
                })
                .filter(Boolean);
            }
            if (typeof v === 'string') return [v.trim()].filter(Boolean);
            if (typeof v === 'object' && 'value' in v)
              return [String(v.value).trim()].filter(Boolean);
            return [];
          };

          const incomingArr = normalize(resBody.remark);
          const existingArr = normalize(existingOrderForRemark?.remark);

          // prepend incoming so latest remark is at index 0
          const mergedRemarks = [...incomingArr, ...existingArr];

          if (mergedRemarks.length > 0) {
            orderUpdateData.remark = mergedRemarks;
          }
        }

        if (resBody.address) {
          const a = resBody.address;
          orderUpdateData.address = {
            upsert: {
              create: {
                line1: a.line1 || '',
                line2: a.line2 || '',
                city: a.city || '',
                postcode: a.postcode || '',
                state: a.state ?? null,
                name: a.name || '',
                phone: a.phone || '',
                comUserId: a.comUserId || '',
                companyId: resBody.companyId || '',
                isActive: true,
                isDefault: !!a.isDefault,
              },
              update: {
                line1: a.line1 || '',
                line2: a.line2 || '',
                city: a.city || '',
                postcode: a.postcode || '',
                state: a.state ?? null,
                name: a.name || '',
                phone: a.phone || '',
              },
            },
          };

          orderUpdateData.addressSnaphot = {
            phone: a.phone || '',
            name: a.name || '',
            line1: a.line1 || '',
            line2: a.line2 || '',
            city: a.city || '',
            postcode: a.postcode || '',
            state: a.state ?? null,
          };
        }

        // Handle dimensions and weight in parcelDetails
        if (
          resBody.dimensions ||
          resBody.weight ||
          resBody.extendedField ||
          resBody.trackingCode
        ) {
          const existingOrder = await prismaByCompany(resBody.companyId).order.findUnique(
            {
              where: { id: resBody.id },
              select: { extendedField: true },
            }
          );

          const currentExtendedField =
            existingOrder?.extendedField &&
            typeof existingOrder.extendedField === 'object' &&
            existingOrder.extendedField !== null
              ? (existingOrder.extendedField as Record<string, any>)
              : {};

          // Start with current extendedField
          const updatedExtendedField = { ...currentExtendedField };

          // Initialize parcelDetails - keep existing if present, otherwise create new
          let updatedParcelDetails = {};
          if (
            currentExtendedField.parcelDetails &&
            typeof currentExtendedField.parcelDetails === 'object'
          ) {
            updatedParcelDetails = { ...currentExtendedField.parcelDetails };
          }

          // Handle direct dimensions/weight from request
          if (resBody.dimensions) {
            Object.assign(updatedParcelDetails, resBody.dimensions);
          }
          if (resBody.weight) {
            Object.assign(updatedParcelDetails, { weight: resBody.weight });
          }

          // Handle extendedField from request
          if (resBody.extendedField && typeof resBody.extendedField === 'object') {
            const requestExtendedField = resBody.extendedField as Record<string, any>;

            // Merge other fields from request (except parcelDetails)
            Object.keys(requestExtendedField).forEach(key => {
              if (key !== 'parcelDetails') {
                updatedExtendedField[key] = requestExtendedField[key];
              }
            });

            // Handle parcelDetails from request - simple flat object merge
            if (
              requestExtendedField.parcelDetails &&
              typeof requestExtendedField.parcelDetails === 'object'
            ) {
              Object.assign(updatedParcelDetails, requestExtendedField.parcelDetails);
            }
          }

          // Handle trackingCode - add to posLajuData
          if (resBody.trackingCode) {
            // Initialize posLajuData if it doesn't exist
            if (
              !updatedExtendedField.posLajuData ||
              typeof updatedExtendedField.posLajuData !== 'object'
            ) {
              updatedExtendedField.posLajuData = {};
            }

            updatedExtendedField.posLajuData.tracking_no = resBody.trackingCode;
          }

          // Only set parcelDetails if we have actual data
          if (Object.keys(updatedParcelDetails).length > 0) {
            updatedExtendedField.parcelDetails = updatedParcelDetails;
          }

          orderUpdateData.extendedField = updatedExtendedField;
        }

        if (resBody.isShipped) {
          orderUpdateData.isShipped = resBody.isShipped;
        }
        
        // Update parent order first
        await prismaByCompany(resBody.companyId).order.update({
          where: { id: resBody.id },
          data: orderUpdateData,
        });

        if (
          resBody.childrenOrderIds &&
          Array.isArray(resBody.childrenOrderIds) &&
          resBody.childrenOrderIds.length > 0
        ) {
          try {
            await prismaByCompany(resBody.companyId).order.updateMany({
              where: { id: { in: resBody.childrenOrderIds } },
              data: {
                status: resBody.actionStatus,
              },
            });
          } catch (childError) {
            console.error('Error updating children orders:', childError);
            throw new Error(`Failed to update children orders: ${childError}`);
          }
        }

        if (resBody.modifiedBy && resBody.itemsArr) {
          await prismaByCompany(resBody.companyId).orderItem.updateMany({
            where: { id: { in: resBody.itemsArr.map((i: any) => i.id) } },
            data: {
              fullfilledBy: resBody.modifiedBy,
            },
          });
        }

        // Update dimensions/weight for each order item
        if (resBody.itemsArr) {
          for (const item of resBody.itemsArr) {
            // Update for multiple items
            if (item.shopItemData) {
              await prismaByCompany(resBody.companyId).orderItem.update({
                where: { id: item.id },
                data: {
                  shopItemData: item.shopItemData,
                },
              });
            }

            // For single items
            if (item.shopItem?.id && item.shopItem?.info) {
              await prismaByCompany(resBody.companyId).shopItem.update({
                where: { id: item.shopItem.id },
                data: {
                  info: item.shopItem.info,
                },
              });
            }
          }
        }

        // Trigger messaging for shipped orders (not completed)
        if (resBody.isShipped && resBody.actionStatus != 'COMPLETED') {
          triggerSleekflowSendMessageUserAndRetailer(resBody);
        }

        if (resBody.actionStatus === 'COMPLETED') {
          if (resBody.itemsArr) {
            for (const item of resBody.itemsArr) {
              const updateData = {
                fullfilledBy: resBody.validatorId,
                fullfilledAt: new Date(),
              };
              await prismaByCompany(resBody.companyId).orderItem.update({
                where: { id: item.id },
                data: updateData,
              });
            }
          }
          triggerSleekflowSendMessageUserAndRetailer(resBody);
        }

        return json({
          success: true,
          data: resBody,
        });
      } catch (error) {
        console.error('Error in updateOrder:', error);
        return json({
          message: 'Server error while updating the data.',
          success: false,
        });
      }
    }
  }
};
