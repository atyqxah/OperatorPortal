import { Order, Statuses } from '@prisma/client';
import { s3Service } from '~/services/s3.service';
import { FulfillmentConfig, GroupedOrder, OrderEntry } from '~/types/order';
import { prismaByCompany } from '~/utils/db.server';

// Helper function to download file from URL and upload to S3
async function downloadAndUploadToS3(
  url: string,
  fileName: string,
  companyId: string
): Promise<{ key: string; url: string; posLajuUrl: string }> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to download file from ${url}: ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Get content type from response or infer from file extension
    const contentType =
      response.headers.get('content-type') || getContentTypeFromExtension(fileName);

    const result = await s3Service.uploadBufferFile(
      fileName,
      buffer,
      contentType,
      companyId
    );

    return { key: result.key, url: result.url, posLajuUrl: url };
  } catch (error) {
    console.error(`Error downloading and uploading file ${fileName}:`, error);
    throw error;
  }
}

// Helper function to get content type from file extension
function getContentTypeFromExtension(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase();
  switch (extension) {
    case 'pdf':
      return 'application/pdf';
    case 'jpeg':
    case 'jpg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'zpl':
      return 'text/plain';
    default:
      return 'application/octet-stream';
  }
}

export async function getFulfillmentConfiguration(): Promise<FulfillmentConfig> {
  const companyId = process.env.TDG_COMPANY_ID;
  const projectId = process.env.FULFILLMENT_PROJECT_ID;

  if (!companyId || !projectId) {
    console.error('Missing companyId or projectId');
    throw new Error('Missing companyId or projectId');
  }

  const config = await prismaByCompany(companyId).dynamicContent.findFirst({
    where: {
      companyId,
      projectId,
      key: 'FULFILLMENT',
      category: 'CONFIGURATION',
    },
  });

  if (!config?.content) {
    console.warn('No valid fulfillment configuration found');
    throw new Error('No valid fulfillment configuration found');
  }

  return config.content as unknown as FulfillmentConfig;
}

export async function getOrders(
  companyId: string,
  options: {
    orderIds?: string[];
    startAt?: Date;
    endAt?: Date;
    status?: string;
  } = {}
): Promise<OrderEntry[]> {
  const { orderIds, startAt, endAt, status } = options;
  console.log('About to call prismaByCompany with:', companyId);
  console.log('prismaByCompany type at runtime:', typeof prismaByCompany);
  const where: any = {
    companyId,
    deletedAt: null,
  };

  // apply requiredFullfillment only for list queries (not id fetches)
  if (!orderIds || orderIds.length === 0) {
    where.orderItem = { some: { requiredFullfillment: true } };
  }

  if (orderIds && orderIds.length > 0) where.id = { in: orderIds };

  if (startAt && endAt) {
    const sDate = startAt
      ? new Date(`${startAt}T00:00:00+08:00`)
      : new Date('2023-12-01');
    const eDate = endAt ? new Date(`${endAt}T23:59:59.999+08:00`) : new Date();
    where.createdAt = { gte: sDate, lte: eDate };
  }
  if (status) {
    where.status = status as Statuses;
  }

  console.log('Querying orders with criteria:', where);

  const orders = await prismaByCompany(companyId).order.findMany({
    where,
    orderBy: { createdAt: 'asc' },
    include: {
      companyUser: {
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          registerSource: true,
        },
      },
      orderItem: {
        where: { requiredFullfillment: true },
        select: {
          id: true,
          fullfilledAt: true,
          fullfilledBy: true,
          price: true,
          qty: true,
          requiredFullfillment: true,
          shopItem: { select: { id: true, name: true, info: true } },
        },
      },
      address: {
        select: {
          id: true,
          name: true,
          phone: true,
          line1: true,
          line2: true,
          postcode: true,
          state: true,
          city: true,
        },
      },
    },
  });

  // Get all unique adminUser IDs from orderItems
  const adminUserIds = orders
    .flatMap(order => order.orderItem.map(item => item.fullfilledBy))
    .filter((id): id is string => typeof id === 'string' && id !== null);

  const uniqueAdminUserIds = Array.from(new Set(adminUserIds));

  // Fetch admin users if have IDs to fetch
  let adminUsers: { id: string; name: string }[] = [];
  if (uniqueAdminUserIds.length > 0) {
    const rawAdminUsers = await prismaByCompany(companyId).adminUser.findMany({
      where: {
        id: { in: uniqueAdminUserIds },
      },
      select: { id: true, name: true },
    });
    adminUsers = rawAdminUsers.map(user => ({
      id: user.id,
      name: user.name ?? '',
    }));
  }

  // Create a map for quick lookup
  const adminUserMap = new Map(adminUsers.map(user => [user.id, user.name]));

  // Transform orders to replace fullfilledBy ID with admin user name and generate signed URLs
  const ordersWithAdminNames: OrderEntry[] = await Promise.all(
    orders.map(async order => {
      const transformedOrder = {
        ...order,
        orderItem: order.orderItem.map(item => ({
          ...item,
          fullfilledBy: item.fullfilledBy
            ? adminUserMap.get(item.fullfilledBy) || item.fullfilledBy
            : null,
        })),
      };

      let extendedFieldObj: any = order.extendedField;

      // Generate signed URLs for consignment files if they exist
      if (extendedFieldObj?.posLajuData?.consignment) {
        const consignmentUrls: Record<string, string> = {};

        for (const [fileType, consignmentData] of Object.entries(
          extendedFieldObj.posLajuData.consignment
        )) {
          if (
            consignmentData &&
            typeof consignmentData === 'object' &&
            (consignmentData as any).key
          ) {
            try {
              const signedUrl = await s3Service.getSignedUrl(
                (consignmentData as any).key
              );
              consignmentUrls[fileType] =
                signedUrl || (consignmentData as any).posLajuUrl; // fallback to pos laju url
            } catch (error) {
              console.error(`Error generating signed URL for ${fileType}:`, error);
              consignmentUrls[fileType] = (consignmentData as any).posLajuUrl || null; // fallback to pos laju url
            }
          } else {
            consignmentUrls[fileType] = (consignmentData as any).posLajuUrl || null; // fallback to pos laju url
          }
        }

        if (Object.keys(consignmentUrls).length > 0) {
          (transformedOrder as any).consignmentUrls = consignmentUrls;
        }
      }

      // Generate signed URLs for proof of delivery files if they exist
      if (extendedFieldObj?.proofOfDelivery) {
        const proofOfDeliveryData = extendedFieldObj.proofOfDelivery;

        if (
          proofOfDeliveryData &&
          typeof proofOfDeliveryData === 'object' &&
          proofOfDeliveryData.key
        ) {
          try {
            const signedUrl = await s3Service.getSignedUrl(proofOfDeliveryData.key);
            (transformedOrder as any).proofOfDeliveryUrl =
              signedUrl || proofOfDeliveryData.posLajuPOD || null;
          } catch (error) {
            console.error('Error generating signed URL for proof of delivery:', error);
            (transformedOrder as any).proofOfDeliveryUrl =
              proofOfDeliveryData.url || proofOfDeliveryData.posLajuPOD || null;
          }
        }
      }

      return transformedOrder;
    })
  );

  // console.log('Fetched and transformed orders:', ordersWithAdminNames);

  return ordersWithAdminNames;
}

export async function updateOrderData(
  companyId: string,
  parentOrderId: string,
  posLajuData: any,
  existingOrders: OrderEntry[],
  orderItemIds: string[],
  comUserId: string,
  parcelDetails: any,
  childrenOrderIds?: string[],
  remark?: string,
  isInsured?: boolean,
  insuranceAmount?: string
): Promise<Order> {
  const { tracking_url, ...rest } = posLajuData;
  const existingParent = existingOrders.find(o => o.id === parentOrderId);
  const existingRemarks = existingParent?.remark || [];

  // Process consignment files and upload to S3
  let processedPosLajuData = { ...rest };
  if (rest.consignment) {
    console.log('Processing consignment files for S3 upload...');
    try {
      const consignmentS3Urls: any = {};

      // Upload each consignment file to S3
      if (rest.consignment.jpeg) {
        const fileName = `consignment-${rest.tracking_no}-label.jpeg`;
        consignmentS3Urls.jpeg = await downloadAndUploadToS3(
          rest.consignment.jpeg,
          fileName,
          companyId
        );
      }

      if (rest.consignment.pdf) {
        const fileName = `consignment-${rest.tracking_no}-label.pdf`;
        consignmentS3Urls.pdf = await downloadAndUploadToS3(
          rest.consignment.pdf,
          fileName,
          companyId
        );
      }

      if (rest.consignment.zpl) {
        const fileName = `consignment-${rest.tracking_no}-label.zpl`;
        consignmentS3Urls.zpl = await downloadAndUploadToS3(
          rest.consignment.zpl,
          fileName,
          companyId
        );
      }

      // Replace consignment URLs with S3 URLs
      processedPosLajuData = {
        ...rest,
        consignment: consignmentS3Urls,
      };

      console.log('Successfully uploaded consignment files to S3:', consignmentS3Urls);
    } catch (error) {
      console.error('Error uploading consignment files to S3:', error);
      // Continue with original URLs if S3 upload fails
      console.log('Continuing with original consignment URLs');
    }
  }

  const body = {
    status: Statuses.READY_FOR_PICKUP,
    isShipped: false,
    shippingUrl: tracking_url,
    ...(remark && { remark: [remark, ...existingRemarks] }),
  };

  // Prepare extendedField data for parent
  const parentExtended: any = {
    posLajuData: processedPosLajuData,
  };

  if (
    childrenOrderIds &&
    Array.isArray(childrenOrderIds) &&
    childrenOrderIds.length > 0
  ) {
    parentExtended.isParent = true;
    parentExtended.childrenOrderIds = childrenOrderIds;
  }

  const existingExtendedField = existingParent?.extendedField ?? {};
  const parentBody = {
    ...body,
    extendedField: {
      ...existingExtendedField,
      ...parentExtended,
      parcelDetails,
      ...(isInsured && insuranceAmount && { insurance: { amount: insuranceAmount } }),
    },
  };

  // Prepare extendedField data for children
  const childrenBody = {
    ...body,
    extendedField: {
      isChild: true,
      parentOrderId,
      posLajuData: processedPosLajuData,
      parcelDetails,
      ...(isInsured && insuranceAmount && { insurance: { amount: insuranceAmount } }),
    },
  };

  try {
    const operations: any[] = [
      prismaByCompany(companyId).order.update({
        where: { id: parentOrderId },
        data: parentBody,
      }),

      prismaByCompany(companyId).orderItem.updateMany({
        where: { id: { in: orderItemIds } },
        data: {
          fullfilledBy: comUserId,
        },
      }),
    ];

    // Only update children when childrenOrderIds is provided and non-empty
    let updatedChildrenOrder: any = null;
    if (
      childrenOrderIds &&
      Array.isArray(childrenOrderIds) &&
      childrenOrderIds.length > 0
    ) {
      const existingChildrenMap = new Map<string, any>();
      existingOrders
        .filter(o => childrenOrderIds.includes(o.id))
        .forEach(c => existingChildrenMap.set(c.id, c.extendedField ?? {}));

      for (const childId of childrenOrderIds) {
        const existingExtendedField = existingChildrenMap.get(childId) ?? {};
        const childExtendedField = {
          ...existingExtendedField,
          ...childrenBody.extendedField,
        };

        operations.push(
          prismaByCompany(companyId).order.update({
            where: { id: childId },
            data: { ...body, extendedField: childExtendedField },
          })
        );
      }
    }

    const results = await prismaByCompany(companyId).$transaction(operations);

    const updatedParentOrder = results[0];
    updatedChildrenOrder = results.length > 1 ? results.slice(1) : null;

    if (!updatedParentOrder) {
      throw new Error('Failed to update parent order with Pos Laju data');
    }

    if (childrenOrderIds && childrenOrderIds.length > 0 && !updatedChildrenOrder) {
      throw new Error('Failed to update children orders with Pos Laju data');
    }

    const updatedChildrenOrderIds = Array.isArray(updatedChildrenOrder)
      ? updatedChildrenOrder.map((c: any) => c.id)
      : [];

    console.log('Successfully updated orders with Pos Laju data', {
      updatedParentOrder,
      updatedChildrenOrderIds,
    });

    return updatedParentOrder;
  } catch (error) {
    console.error('Error updating orders with Pos Laju data:', error);
    throw new Error('Failed to update orders with Pos Laju data');
  }
}

// This function groups orders that are in PROCESSING or PENDING status and not yet shipped
// It groups by status + companyUser.id + address.id, skipping if address id is missing
// In other words, only group orders that have the same status, user, address and all is not shipped yet
// Each group is sorted by createdAt ascending, with the oldest as parent and rest as children
export function groupProcessingOrders(orderEntries: OrderEntry[]): GroupedOrder[] {
  const processingOrders = orderEntries.filter(
    o =>
      (o.status === 'PROCESSING' ||
        o.status === 'PENDING' ||
        o.status === 'IN_REVIEW' ||
        o.status === 'CANCELLED') &&
      (o.isShipped === false || o.isShipped === null)
  );

  // Group by status + companyUser.id + address.id, skip if address id is missing
  const groups: { [key: string]: OrderEntry[] } = {};
  for (const order of processingOrders) {
    const addressId =
      order.address?.id ?? order.addressSnaphot?.id ?? order.addressSnapshot?.id;
    if (!addressId || !order.companyUser?.id) continue;
    const key = `${order.status}_${order.companyUser.id}_${addressId}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(order);
  }

  // Format as parent/children
  const result: GroupedOrder[] = [];
  for (const group of Object.values(groups)) {
    if (group.length > 0) {
      // Sort by createdAt ascending (oldest first)
      group.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      const [parent, ...children] = group;
      result.push({
        ...parent,
        children: children.map(child => ({
          id: child.id,
          createdAt: child.createdAt,
          total: child.total,
          orderItem: child.orderItem,
        })),
      });
    }
  }
  return result;
}

// This function groups orders by parent/child relationships based on extendedField
// It excludes orders that are already part of processingGroupOrders to avoid duplication
// Parents are identified by extendedField.isParent and children by extendedField.isChild
// Each group is sorted by createdAt ascending, with the oldest as parent and rest as children
// In other words, this function handles all other orders that are not in processing/pending status and it combine them by parent/child relationship
export function groupOrdersByParentChild(
  orderEntries: OrderEntry[],
  processingGroupOrders: GroupedOrder[]
): GroupedOrder[] {
  const processingIds = new Set(
    processingGroupOrders.flatMap(g => [g.id, ...g.children.map(c => c.id)])
  );

  const filteredOrders = orderEntries.filter(o => !processingIds.has(o.id));
  const parentMap: { [key: string]: OrderEntry } = {};
  const childrenMap: { [key: string]: OrderEntry[] } = {};
  const soloOrders: OrderEntry[] = [];

  for (const order of filteredOrders) {
    const ext = order.extendedField;
    if (ext?.isParent && Array.isArray(ext.childrenOrderIds)) {
      parentMap[order.id] = order;
      childrenMap[order.id] = [];
    } else if (ext?.isChild && ext.parentOrderId) {
      if (!childrenMap[ext.parentOrderId]) childrenMap[ext.parentOrderId] = [];
      childrenMap[ext.parentOrderId].push(order);
    } else {
      // No parent/child info, treat as solo
      soloOrders.push(order);
    }
  }

  const result: GroupedOrder[] = [];
  for (const parentId of Object.keys(parentMap)) {
    const parent = parentMap[parentId];
    const children = childrenMap[parentId] || [];
    children.sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    result.push({
      ...parent,
      children: children.map(child => ({
        id: child.id,
        createdAt: child.createdAt,
        total: child.total,
        orderItem: child.orderItem,
      })),
    });
  }

  for (const solo of soloOrders) {
    result.push({
      ...solo,
      children: [],
    });
  }
  return result;
}

// This function ensures that all parent and child orders are included in the grouped results
// Missing parents and children can happen if orders are filtered out by date/status criteria
// It fetches any missing parents referenced by children and any missing children referenced by parents
// It attaches children to their respective parents and adds missing parents as separate groups
// The final result includes all grouped orders with complete parent-child relationships
export async function attachMissingParentsAndChildren(
  companyId: string,
  orderEntries: OrderEntry[],
  processingGroupOrders: GroupedOrder[]
): Promise<GroupedOrder[]> {
  // Step 1: Group as usual
  let otherGroupOrders = groupOrdersByParentChild(orderEntries, processingGroupOrders);

  // Build a set of parent groups we already have
  const allGroups = [...otherGroupOrders];

  // Step 2: Find missing parent IDs referenced by children (consider all orders)
  const presentParentIds = new Set(allGroups.map(g => g.id));
  const missingParentIds: string[] = [];
  for (const order of orderEntries) {
    const ext = order.extendedField;
    if (ext?.isChild && ext.parentOrderId && !presentParentIds.has(ext.parentOrderId)) {
      missingParentIds.push(ext.parentOrderId);
    }
  }

  // Step 3: Find missing children IDs referenced by parents
  const presentChildIds = new Set<string>();
  allGroups.flatMap(g => g.children).forEach(c => presentChildIds.add(c.id));
  orderEntries.forEach(o => {
    if (o.extendedField?.isChild) presentChildIds.add(o.id);
  });

  const missingChildrenIds: string[] = [];
  // iterate over parents in allGroups AND parents found inside orderEntries (defensive)
  const parentsToCheck = allGroups
    .filter(g => g.extendedField?.isParent)
    .concat(
      orderEntries
        .filter(o => o.extendedField?.isParent && !allGroups.some(g => g.id === o.id))
        .map(o => ({ ...o, children: [] })) // Ensure each has a children property
    );

  for (const parent of parentsToCheck) {
    const ext = parent.extendedField;
    if (ext?.isParent && Array.isArray(ext.childrenOrderIds)) {
      const absentChildIds = ext.childrenOrderIds.filter(
        (id: string) => !presentChildIds.has(id)
      );
      if (absentChildIds.length) missingChildrenIds.push(...absentChildIds);
    }
  }

  // dedupe ids
  const uniqueMissingParentIds = Array.from(new Set(missingParentIds));
  const uniqueMissingChildrenIds = Array.from(new Set(missingChildrenIds));

  // Step 4: Fetch missing parents
  let missingParents: OrderEntry[] = [];
  if (uniqueMissingParentIds.length > 0) {
    missingParents = await getOrders(companyId, { orderIds: uniqueMissingParentIds });
  }

  // Step 5: Fetch missing children
  let missingChildrenOrders: OrderEntry[] = [];
  if (uniqueMissingChildrenIds.length > 0) {
    missingChildrenOrders = await getOrders(companyId, {
      orderIds: uniqueMissingChildrenIds,
    });
  }

  // Step 6: Attach missing children to their parent group
  for (const group of allGroups) {
    const ext = group.extendedField;
    if (ext?.isParent && Array.isArray(ext.childrenOrderIds)) {
      const childrenToAdd = missingChildrenOrders.filter(child =>
        ext.childrenOrderIds.includes(child.id)
      );
      // only add children that are not already present
      const existingChildIds = new Set(group.children.map(c => c.id));
      for (const child of childrenToAdd) {
        if (!existingChildIds.has(child.id)) {
          group.children.push({
            id: child.id,
            createdAt: child.createdAt,
            total: child.total,
            orderItem: child.orderItem,
          });
        }
      }
    }
  }

  // Step 7: Attach children to missing parents and add to result
  for (const parent of missingParents) {
    const ext = parent.extendedField;
    let children: OrderEntry[] = [];
    if (ext?.childrenOrderIds && Array.isArray(ext.childrenOrderIds)) {
      children = [
        ...orderEntries.filter(
          o => o.extendedField?.isChild && o.extendedField.parentOrderId === parent.id
        ),
        ...missingChildrenOrders.filter(o => ext.childrenOrderIds.includes(o.id)),
      ];
    }
    otherGroupOrders.push({
      ...parent,
      children: children.map(child => ({
        id: child.id,
        createdAt: child.createdAt,
        total: child.total,
        orderItem: child.orderItem,
      })),
    });
  }

  return otherGroupOrders;
}
