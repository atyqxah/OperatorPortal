import { Order } from '@prisma/client';
import { createPosLajuOrder, getPosLajuToken } from '~/services/posLajuService';
import {
  OrderData,
  OrderWithRelations,
  ParcelData,
  ReceiverData,
  createOrderRequestBody,
  getItemDeliveryRequestBody,
} from '~/types/order';

import {
  attachMissingParentsAndChildren,
  getFulfillmentConfiguration,
  getOrders,
  groupProcessingOrders,
  updateOrderData,
} from './service';
import { validateOrderReceiver } from './validation';

export async function createOrder(
  companyId: string,
  body: createOrderRequestBody,
  comUserId: string
): Promise<Order> {
  console.log('Creating order for companyId:', { companyId, body });

  try {
    const {
      parcel_details,
      parentOrderId,
      childrenOrderIds,
      remark,
      isInsured,
      insuranceAmount,
    } = body;
    const token = await getPosLajuToken(companyId);
    const baseFulfillmentConfig = await getFulfillmentConfiguration();
    const fulfillmentConfig = (isInsured && insuranceAmount)
      ? {
          ...baseFulfillmentConfig,
          added_services: [
            {
              added_code: 'INS',
              amount: insuranceAmount,
            },
          ],
        }
      : baseFulfillmentConfig;
    const orderIds = [parentOrderId, ...(childrenOrderIds || [])];
    const orderData = await getOrders(companyId, { orderIds });

    const orderItemIds = orderData.flatMap(order =>
      order.orderItem.map((item: { id: string }) => item.id)
    );

    const allValidationErrors: string[] = [];
    orderData.forEach((order: any, idx: number) => {
      const errors = validateOrderReceiver(order);
      if (errors.length) {
        allValidationErrors.push(`Order[${idx}]: ${errors.join(', ')}`);
      }
    });

    if (allValidationErrors.length) {
      console.error('Order validation errors found:', allValidationErrors);
      throw new Error(`Order validation failed: ${allValidationErrors.join('; ')}`);
    }

    const validatedOrderData = orderData as Required<OrderWithRelations[]>;

    const firstOrder = validatedOrderData[0];

    const addressObj = (firstOrder?.address ?? firstOrder?.addressSnaphot) as {
      name: string;
      phone?: string;
      line1: string;
      line2?: string;
      city: string;
      state: string;
      postcode: string;
    };

    const receiverData: ReceiverData = {
      name: (addressObj?.name as string) ?? firstOrder.companyUser.name,
      phone_number: (addressObj?.phone as string) ?? firstOrder.companyUser.phone,
      email: firstOrder.companyUser?.email ?? 'test@example.com',
      address: {
        address1: [addressObj.line1, addressObj.line2].filter(Boolean).join(' '),
        city: addressObj.city,
        state: addressObj.state,
        address_type: 'Home',
        country: 'MY',
        postcode: addressObj.postcode,
      },
    };

    // Combine all orderItems from all orders
    const allOrderItems = orderData.flatMap((order: any) => order.orderItem);

    // Map to itemDetails
    const itemDetails = allOrderItems.map((item: any) => ({
      item_description: item.shopItem.name,
      quantity: item.qty,
      hscode: '',
      value: parseFloat(item.price.toFixed(2)),
    }));

    console.log('Item details for Pos Laju:', itemDetails);

    const parcelDetails: ParcelData[] = [
      {
        weight: parcel_details.weight,
        length: parcel_details.length,
        width: parcel_details.width,
        height: parcel_details.height,
        item_count: allOrderItems.length,
        parcel_notes: parcel_details.parcel_notes,
        details: itemDetails,
      },
    ];

    const massagedOrderData: OrderData = {
      receiver: receiverData,
      parcel_details: parcelDetails,
    };

    const fullOrderData = {
      ...massagedOrderData,
      ...fulfillmentConfig,
    };

    console.log('Full order data to be sent to Pos Laju:', fullOrderData);

    const posLajuRes = await createPosLajuOrder(token, fullOrderData);

    const updatedOrderData = await updateOrderData(
      companyId,
      parentOrderId,
      posLajuRes,
      orderData,
      orderItemIds,
      comUserId,
      parcelDetails,
      childrenOrderIds,
      remark,
      isInsured,
      insuranceAmount
    );

    return updatedOrderData;
  } catch (error) {
    console.error('Error creating order:', error);
    throw new Error(
      `Failed to create order. ${error instanceof Error ? error.message : ''}`
    );
  }
}

export async function getItemDelivery(
  companyId: string,
  body: getItemDeliveryRequestBody
): Promise<any | null> {
  const { startAt, endAt, status } = body;

  try {
    const orderEntries = await getOrders(companyId, { startAt, endAt, status });

    const processingGroupOrders = groupProcessingOrders(orderEntries);
    const otherGroupOrders = await attachMissingParentsAndChildren(
      companyId,
      orderEntries,
      processingGroupOrders
    );
    const allGroupedOrders = [...processingGroupOrders, ...otherGroupOrders];
    // // Merge groups by parent id to avoid duplicates (parents may appear from multiple grouping steps)
    // const groupedById = new Map<string, any>();
    // for (const g of allGroupedOrders) {
    //   const existing = groupedById.get(g.id);
    //   if (!existing) {
    //     groupedById.set(g.id, {
    //       ...g,
    //       children: Array.isArray(g.children) ? [...g.children] : [],
    //     });
    //   } else {
    //     // merge children, avoid duplicates by child id
    //     const combined = [...(existing.children || []), ...(g.children || [])];
    //     const childMap = new Map<string, any>();
    //     for (const c of combined) childMap.set(c.id, c);
    //     existing.children = Array.from(childMap.values());
    //   }
    // }

    // const deduped = Array.from(groupedById.values());
    // return deduped;
    return allGroupedOrders;
  } catch (error) {
    console.error('Error getting order:', error);
    throw new Error(
      `Failed to get order. ${error instanceof Error ? error.message : ''}`
    );
  }
}
