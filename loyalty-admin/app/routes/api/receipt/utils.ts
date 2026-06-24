import { StatusReceipt } from '@prisma/client';
import { prismaByCompany } from '~/utils/db.server';

import receiptService from '../../../services/ReceiptService';

export const validateReceiptGuard = async (body: any) => {
  const receiptData = await prismaByCompany(body.companyId).receipt.findUnique({
    where: {
      id: body.id, // receipt id
    },
    select: {
      id: true,
      status: true,
      campaignEntryId: true,
    },
  });

  if (!receiptData) {
    return {
      success: false,
      message: 'Receipt not found',
    };
  }

  if (receiptData.status === StatusReceipt.APPROVED) {
    return {
      success: false,
      message: 'Receipt is already approved.',
    };
  }

  const itemsArray = Array.isArray(body.items) ? body.items : [];
  const skuData = await prismaByCompany(body.companyId).sku.findMany({
    where: {
      companyId: body.companyId,
    },
    select: {
      id: true,
      minPrice: true,
      maxPrice: true,
      qtyMin: true,
      maxQty: true,
    },
  });

  let isRejected = false;

  itemsArray.forEach((skuItem: { id: string; price: string; quantity: string }) => {
    const skuList = skuData.find(sku => sku.id === skuItem.id);

    if (skuList) {
      if (skuList.minPrice) {
        if (Number(skuItem.price) < Number(skuList.minPrice)) {
          isRejected = true;
        }
      }

      if (skuList.maxPrice) {
        if (Number(skuItem.price) > Number(skuList.maxPrice)) {
          isRejected = true;
        }
      }

      if (skuList.qtyMin) {
        if (Number(skuItem.quantity) < skuList.qtyMin) {
          isRejected = true;
        }
      }

      if (skuList.maxQty) {
        if (Number(skuItem.quantity) > skuList.maxQty) {
          isRejected = true;
        }
      }
    }
  });

  if (isRejected) {
    return {
      success: false,
      message: 'Please check the price and qty of the items. It is not within the range.',
    };
  }

  const walletHistory = await prismaByCompany(
    receiptData.campaignEntryId
  ).walletHistory.findMany({
    where: {
      OR: [
        { sourceId: receiptData.campaignEntryId },
        { campaignEntryId: receiptData.campaignEntryId },
      ],
    },
  });
  const duplicatedWalletHistory = walletHistory.map(entry => ({
    ...entry,
    id: undefined,
    value: -entry.value,
    createdAt: new Date(),
    updatedAt: new Date(),
  }));
  // Insert duplicated entries into the database
  await prismaByCompany(receiptData.campaignEntryId).walletHistory.createMany({
    data: duplicatedWalletHistory,
  });

  return null;
};

export const validateReceipt = async (body: any) => {
  const updatedData = {
    companyId: body.companyId,
    campaignId: body.campaignId,
    campaignEntryId: body.campaignEntryId,
    receiptId: body.id,
    comUserId: body.comUserId,
    retailerId: body.retailerId,
    validatorId: body.validatorId,
  };

  if (body.status === 'APPROVED') {
    return await receiptService.approveReceiptAndReward(updatedData);
  }

  // Return this if body status is other than 'APPROVED'
  return await receiptService.rejectReceiptAndEntry({
    companyId: body.companyId,
    campaignId: body.campaignId,
    campaignEntryId: body.campaignEntryId,
    reason: body.reason,
    validatorId: body.validatorId,
    receiptId: body.id // receipt id
  });
};
