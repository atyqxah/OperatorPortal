import { useEffect, useState } from 'react';

import {
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  FileImageOutlined,
  FileSearchOutlined,
  InfoCircleOutlined,
  LoadingOutlined,
  MinusOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { json } from '@remix-run/node';
import {
  useLoaderData,
  useNavigate,
  useNavigation,
  useOutletContext,
} from '@remix-run/react';
import {
  Button,
  DatePicker,
  Dropdown,
  Input,
  Select,
  Spin,
  Table,
  Tag,
  message,
} from 'antd';
import moment from 'moment';

import ItemDeliveryActionModal from '../../components/ItemDeliveryActionModal';
import OpenAIRemarkModal from '../../components/OpenAIRemarkModal';
import { getItemDelivery } from '../../controller/order';
import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import {
  excelExport,
  filterByValue,
  headersItemsDelivery,
  itemDeliveryStatus,
  sorterFunc,
} from '../../utils/helpers';
import { logActivity } from '../../utils/userActivity';

const { UserPermissionNames } = require('../../consts/permissions');
const { RangePicker } = DatePicker;

const renderOrdersData = groupedOrders => {
  if (!groupedOrders) return [];
  const allData = [];

  groupedOrders.forEach((group, idx) => {
    const processOrder = orderEntry => {
      const companyUser = orderEntry?.companyUser;

      const remarkArray = Array.isArray(orderEntry?.remark)
        ? orderEntry.remark
        : orderEntry?.remark
          ? [orderEntry.remark]
          : [];
      const latestRemark =
        remarkArray && remarkArray.length
          ? typeof remarkArray[0] === 'string'
            ? remarkArray[0]
            : (remarkArray[0]?.value ?? String(remarkArray[0]))
          : '';

      const items = orderEntry?.orderItem
        ?.filter(eachData => eachData.requiredFullfillment)
        .map((each, idx) => {
          return {
            ...each,
            name: each.shopItem?.name,
            shopItem: each.shopItem,
            isParentItem: true,
          };
        });

      if (!items || items.length === 0) return null;

      return {
        id: orderEntry.id,
        companyUser: companyUser?.name || '',
        phone: companyUser?.phone || '',
        email: companyUser?.email || '',
        itemsArr: items,
        items: items,
        currency: orderEntry.currency,
        address: {
          line1: orderEntry.address?.line1 || orderEntry.addressSnaphot?.line1 || '',
          line2: orderEntry.address?.line2 || orderEntry.addressSnaphot?.line2 || '',
          postcode:
            orderEntry.address?.postcode || orderEntry.addressSnaphot?.postcode || '',
          city: orderEntry.address?.city || orderEntry.addressSnaphot?.city || '',
          state: orderEntry.address?.state || orderEntry.addressSnaphot?.state || '',
          name: orderEntry.address?.name || orderEntry.addressSnaphot?.name || '',
          phone: orderEntry.address?.phone || orderEntry.addressSnaphot?.phone || '',
        },
        status: orderEntry.status,
        remark: latestRemark,
        fullRemark: remarkArray,
        total: orderEntry.total,
        isShipped: orderEntry.isShipped,
        trackingCode: orderEntry.extendedField?.posLajuData?.tracking_no || '',
        shippingUrl: orderEntry.shippingUrl,
        shipping: orderEntry?.extendedField?.posLajuData?.estimated_cost
          ? parseFloat(orderEntry.extendedField.posLajuData.estimated_cost).toFixed(2)
          : null,
        deliveredAt:
          items.length && items[0].fullfilledAt
            ? moment(items[0].fullfilledAt).format('DD/MM/YYYY')
            : null,
        modifiedBy: items.length && items[0].fullfilledBy ? items[0].fullfilledBy : null,
        modifiedAt: moment(orderEntry.updatedAt).format('DD/MM/YYYY'),
        createdAt: moment(orderEntry.createdAt).format('DD/MM/YYYY'),
        companyId: orderEntry.companyId,
        comUserId: orderEntry.comUserId,
        retailerId: orderEntry.addressSnaphot?.comUserId,
        recipientName: orderEntry.address?.name,
        recipientPhone: orderEntry.address?.phone,
        isParent: !!orderEntry.extendedField?.childrenOrderIds?.length,
        groupId: orderEntry.id,
        extendedField: orderEntry.extendedField,
        consignmentUrls: orderEntry.consignmentUrls,
        proofOfDeliveryUrl: orderEntry.proofOfDeliveryUrl,
      };
    };

    const parentOrder = processOrder(group);
    if (parentOrder) {
      // Keep separate parent and children data instead of combining
      if (group.children && Array.isArray(group.children)) {
        // Process children orders separately
        const childrenOrders = group.children.map(childOrder => {
          const childItems = childOrder?.orderItem
            ?.filter(eachData => eachData.requiredFullfillment)
            .map((each, idx) => {
              return {
                ...each,
                name: each.shopItem?.name,
                shopItem: each.shopItem,
                isParentItem: false,
              };
            });

          // keep full remark for modal; table shows only latest
          const childRemarkArray = Array.isArray(childOrder?.remark)
            ? childOrder.remark
            : childOrder?.remark
              ? [childOrder.remark]
              : [];
          const childLatestRemark =
            childRemarkArray && childRemarkArray.length
              ? typeof childRemarkArray[0] === 'string'
                ? childRemarkArray[0]
                : (childRemarkArray[0]?.value ?? String(childRemarkArray[0]))
              : '';

          return {
            id: childOrder.id,
            companyUser: childOrder.companyUser?.name || '',
            phone: childOrder.companyUser?.phone || '',
            email: childOrder.companyUser?.email || '',
            itemsArr: childItems || [],
            items: childItems || [],
            currency: childOrder.currency,
            address: {
              line1: childOrder.address?.line1 || childOrder.addressSnaphot?.line1 || '',
              line2: childOrder.address?.line2 || childOrder.addressSnaphot?.line2 || '',
              postcode:
                childOrder.address?.postcode || childOrder.addressSnaphot?.postcode || '',
              city: childOrder.address?.city || childOrder.addressSnaphot?.city || '',
              state: childOrder.address?.state || childOrder.addressSnaphot?.state || '',
              name: childOrder.address?.name || childOrder.addressSnaphot?.name || '',
              phone: childOrder.address?.phone || childOrder.addressSnaphot?.phone || '',
            },
            status: childOrder.status,
            remark: childLatestRemark,
            fullRemark: childRemarkArray,
            total: childOrder.total,
            createdAt: moment(childOrder.createdAt).format('DD/MM/YYYY'),
            extendedField: childOrder.extendedField,
            deliveredAt:
              childItems && childItems.length && childItems[0].fullfilledAt
                ? moment(childItems[0].fullfilledAt).format('DD/MM/YYYY')
                : null,
            modifiedBy:
              childItems && childItems.length && childItems[0].fullfilledBy
                ? childItems[0].fullfilledBy
                : null,
            modifiedAt: moment(childOrder.updatedAt).format('DD/MM/YYYY'),
          };
        });

        // Store separate parent and children data
        parentOrder.separateChildren = childrenOrders;
        parentOrder.separateParent = {
          id: parentOrder.id,
          companyUser: parentOrder.companyUser,
          phone: parentOrder.phone,
          email: parentOrder.email,
          itemsArr: parentOrder.itemsArr,
          items: parentOrder.itemsArr,
          allItemsForEdit: parentOrder.itemsArr,
          currency: parentOrder.currency,
          address: parentOrder.address,
          status: parentOrder.status,
          remark: parentOrder.remark,
          total: parentOrder.total,
          createdAt: parentOrder.createdAt,
          extendedField: parentOrder.extendedField,
        };

        // For display in table, still combine items for visualization
        const combinedItemsMap = new Map();
        let parentItemsCount = 0;

        // Process parent items
        parentOrder.itemsArr.forEach(item => {
          const key = `${item.shopItem?.id || item.name}`;
          if (combinedItemsMap.has(key)) {
            const existingItem = combinedItemsMap.get(key);
            existingItem.qty += item.qty;
          } else {
            combinedItemsMap.set(key, { ...item, isParentItem: true });
            parentItemsCount++;
          }
        });

        const allDates = [parentOrder.createdAt];
        let combinedTotal = parseFloat(parentOrder.total) || 0;
        const alldeliveredDates = parentOrder.deliveredAt
          ? [parentOrder.deliveredAt]
          : [];
        const orderCount = 1 + group.children.length;

        group.children.forEach(childOrder => {
          const childItems = childOrder?.orderItem
            ?.filter(eachData => eachData.requiredFullfillment)
            .map((each, idx) => {
              return {
                ...each,
                name: each.shopItem?.name,
                shopItem: each.shopItem,
                isParentItem: false,
              };
            });

          if (childItems && childItems.length > 0) {
            childItems.forEach(item => {
              const key = `${item.shopItem?.id || item.name}`;
              if (combinedItemsMap.has(key)) {
                const existingItem = combinedItemsMap.get(key);
                existingItem.qty += item.qty;
              } else {
                combinedItemsMap.set(key, { ...item, isParentItem: false });
              }
            });
          }

          // Collect unique dates and totals
          const childCreatedDate = moment(childOrder.createdAt).format('DD/MM/YYYY');
          if (!allDates.includes(childCreatedDate)) {
            allDates.push(childCreatedDate);
          }
          combinedTotal += parseFloat(childOrder.total) || 0;

          if (childItems && childItems.length && childItems[0].fullfilledAt) {
            const childDeliveredDate = moment(childItems[0].fullfilledAt).format(
              'DD/MM/YYYY'
            );
            if (!alldeliveredDates.includes(childDeliveredDate)) {
              alldeliveredDates.push(childDeliveredDate);
            }
          }
        });

        const combinedItems = Array.from(combinedItemsMap.values());

        // Update with combined data for table display
        parentOrder.allItemsForEdit = combinedItems;
        parentOrder.parentItemsCount = parentItemsCount;
        parentOrder.total = combinedTotal;
        parentOrder.orderCount = orderCount;
        parentOrder.createdAt = allDates.join(', ');
        parentOrder.deliveredAt =
          alldeliveredDates.length > 0 ? alldeliveredDates.join(', ') : null;

        // Keep original children reference for compatibility
        parentOrder.children = group.children;
      } else {
        // If no children, use parent items only
        parentOrder.allItemsForEdit = parentOrder.itemsArr;
        parentOrder.parentItemsCount = parentOrder.itemsArr.length;
        parentOrder.separateParent = {
          id: parentOrder.id,
          companyUser: parentOrder.companyUser,
          phone: parentOrder.phone,
          email: parentOrder.email,
          itemsArr: parentOrder.itemsArr,
          items: parentOrder.itemsArr,
          allItemsForEdit: parentOrder.itemsArr,
          currency: parentOrder.currency,
          address: parentOrder.address,
          status: parentOrder.status,
          remark: parentOrder.remark,
          total: parentOrder.total,
          createdAt: parentOrder.createdAt,
          extendedField: parentOrder.extendedField,
        };
        parentOrder.separateChildren = [];
      }

      allData.push(parentOrder);
    }
  });

  return allData;
};

export const loader = async ({ params, request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const validatorId = session.get('adminUserId');

  if (!companyId) {
    return { logout: true };
  }

  const company = await prismaByCompany(companyId).company.findUnique({
    where: { id: companyId },
    select: { name: true },
  });

  const url = new URL(request.url);
  const status = url.searchParams.get('status') || 'PROCESSING';
  const startAt = url.searchParams.get('startAt') || '';
  const endAt = url.searchParams.get('endAt') || '';

  const queryData = {
    status,
    ...(startAt && { startAt }),
    ...(endAt && { endAt }),
  };

  const groupedOrders = await getItemDelivery(companyId, queryData);
  const orderData = renderOrdersData(groupedOrders);

  return json({
    success: true,
    companyId: companyId,
    companyName: company?.name || 'Poslaju Delivery',
    validatorId: validatorId,
    loader: false,
    orderEntriesRes: orderData,
    filters: { status, startAt, endAt },
  });
};

export default function ItemDeliveryManagement() {
  const { permissions } = useOutletContext();
  const { error, companyId, companyName, validatorId, loader, orderEntriesRes, filters } =
    useLoaderData();
  const navigate = useNavigate();
  const navigation = useNavigation();

  const [orderEntries, setOrderEntries] = useState(orderEntriesRes);

  const [rowsData, setRowsData] = useState({
    rows: [],
    columns: headersItemsDelivery,
  });

  const [universalSearchText, setUniversalSearchText] = useState('');
  const [searchText, setSearchText] = useState('');
  const [initialRowsData, setInitialRowsData] = useState([]);

  const [orderEntry, setCurrentOrderEntry] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [filterStatus, setFilterStatus] = useState(filters?.status || '');
  const [displayStatus, setDisplayStatus] = useState(filters?.status || '');

  const [startDate, setStartDate] = useState(
    filters?.startAt ? moment(filters.startAt) : ''
  );
  const [endDate, setEndDate] = useState(filters?.endAt ? moment(filters.endAt) : '');
  const [loading, setLoading] = useState(false);
  const [excelHeaders, setExcelHeaders] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedJson, setSelectedJson] = useState(null);
  const [isViewMode, setIsViewMode] = useState(false);
  const [viewPermissions, setViewPermissions] = useState({
    canViewPending: false,
    canViewProcessing: false,
    canViewReadyForPickUp: false,
    canViewPendingDelivery: false,
    canViewDelivered: false,
    canViewIssues: false,
    canViewCancelled: false,
  });
  const [editPermissions, setEditPermissions] = useState({
    canEditPending: false,
    canEditProcessing: false,
    canEditReadyForPickUp: false,
    canEditIssues: false,
  });

  useEffect(() => {
    if (permissions && permissions.length) {
      setViewPermissions({
        canViewPending: permissions.includes(UserPermissionNames.CAN_VIEW_PENDING),
        canViewProcessing: permissions.includes(UserPermissionNames.CAN_VIEW_PROCESSING),
        canViewReadyForPickUp: permissions.includes(
          UserPermissionNames.CAN_VIEW_READY_FOR_PICK_UP
        ),
        canViewPendingDelivery: permissions.includes(
          UserPermissionNames.CAN_VIEW_PENDING_DELIVERY
        ),
        canViewDelivered: permissions.includes(UserPermissionNames.CAN_VIEW_DELIVERED),
        canViewIssues: permissions.includes(UserPermissionNames.CAN_VIEW_ISSUES),
        canViewCancelled: permissions.includes(UserPermissionNames.CAN_VIEW_CANCELLED),
      });
      setEditPermissions({
        canEditPending: permissions.includes(UserPermissionNames.CAN_EDIT_PENDING),
        canEditProcessing: permissions.includes(UserPermissionNames.CAN_EDIT_PROCESSING),
        canEditReadyForPickUp: permissions.includes(
          UserPermissionNames.CAN_EDIT_READY_FOR_PICK_UP
        ),
        canEditIssues: permissions.includes(UserPermissionNames.CAN_EDIT_ISSUES),
      });
    }
  }, [permissions]);

  const canViewOrderByStatus = status => {
    const statusPermissionMap = {
      PENDING: viewPermissions?.canViewPending,
      PROCESSING: viewPermissions?.canViewProcessing,
      READY_FOR_PICKUP: viewPermissions?.canViewReadyForPickUp,
      PENDING_DELIVERY: viewPermissions?.canViewPendingDelivery,
      COMPLETED: viewPermissions?.canViewDelivered,
      IN_REVIEW: viewPermissions?.canViewIssues,
      CANCELLED: viewPermissions?.canViewCancelled,
    };
    return statusPermissionMap[status] || false;
  };

  const canEditOrderByStatus = status => {
    const statusPermissionMap = {
      PENDING: editPermissions?.canEditPending,
      PROCESSING: editPermissions?.canEditProcessing,
      READY_FOR_PICKUP: editPermissions?.canEditReadyForPickUp,
      IN_REVIEW: editPermissions?.canEditIssues,
    };
    return statusPermissionMap[status] || false;
  };

  const getReport = (receipt, idx, viewMode = false) => {
    setCurrentOrderEntry(prev => ({ ...receipt }));
    setCurrentIndex(idx);
    setIsViewMode(viewMode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    setLoading(loader);
  }, [loader]);

  useEffect(() => {
    setOrderEntries(orderEntriesRes);
  }, [orderEntriesRes]);

  useEffect(() => {
    if (filters) {
      setFilterStatus(filters.status || '');
      setDisplayStatus(filters.status || '');
      setStartDate(filters.startAt ? moment(filters.startAt) : '');
      setEndDate(filters.endAt ? moment(filters.endAt) : '');
    }
  }, [filters]);

  const handleViewOrderInfo = orderData => {
    const remarkArray = Array.isArray(orderData.fullRemark)
      ? orderData.fullRemark
      : Array.isArray(orderData.remark)
        ? orderData.remark
        : orderData.remark
          ? [orderData.remark]
          : [];

    setSelectedJson({
      remark: remarkArray,
      additionalData: orderData.extendedField,
    });
    setIsModalOpen(true);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    setSelectedJson(null);
  };

  const downloadLabel = (orderData, format) => {
    const consignmentUrl = orderData?.consignmentUrls?.[format];
    if (consignmentUrl) {
      window.open(consignmentUrl, '_blank');
      // Use QR instead of format name for user-facing messages
      const displayFormat = format === 'jpeg' ? 'QR' : format.toUpperCase();
      const activityMessage = `Downloaded ${displayFormat} label for order ${orderData.id}.`;
      logActivity(activityMessage);
    } else {
      // Use QR instead of format name for user-facing messages
      const displayFormat = format === 'jpeg' ? 'QR' : format.toUpperCase();
      message.error(`${displayFormat} label not available for this order.`);
    }
  };

  const createLabelDropdownMenu = orderData => {
    const items = [
      { key: 'pdf', label: 'PDF', onClick: () => downloadLabel(orderData, 'pdf') },
      {
        key: 'jpeg',
        label: 'QR',
        onClick: () => downloadLabel(orderData, 'jpeg'),
      },
    ];
    return { items };
  };

  useEffect(() => {
    if (error) {
      message.error(error);
    }
  }, [error]);

  const getFilteredColumns = (columns, currentStatus) => {
    return columns
      .filter(column => {
        const isAction =
          column.dataIndex === 'action' ||
          column.key === 'action' ||
          (column.title &&
            typeof column.title === 'string' &&
            /action/i.test(column.title));

        // Hide isShipped for all statuses
        if (column.dataIndex === 'isShipped') {
          return false;
        }

        // Hide tracking number for PENDING and PROCESSING statuses
        if (
          column.dataIndex === 'trackingCode' &&
          (currentStatus === 'PENDING' || currentStatus === 'PROCESSING')
        ) {
          return false;
        }

        // Hide shipping URL and shipping fee for PENDING and PROCESSING statuses
        if (
          (column.dataIndex === 'shippingUrl' || column.dataIndex === 'shipping') &&
          (currentStatus === 'PENDING' || currentStatus === 'PROCESSING')
        ) {
          return false;
        }

        // Show last modified and last modified by unless status COMPLETED or PENDING
        if (column.dataIndex === 'modifiedAt' || column.dataIndex === 'modifiedBy') {
          return currentStatus !== 'COMPLETED' && currentStatus !== 'PENDING';
        }

        // Show delivered date only for status COMPLETED
        if (column.dataIndex === 'deliveredAt') {
          return currentStatus === 'COMPLETED';
        }

        return true;
      })
      .map(col => ({ ...col }));
  };

  const toggleExpanded = (record, e) => {
    e.stopPropagation();
    const newExpandedState = !record.expanded;

    setRowsData(prev => ({
      ...prev,
      rows: prev.rows.map(row =>
        row.key === record.key ? { ...row, expanded: newExpandedState } : row
      ),
    }));

    // Also update initialRowsData to keep consistency
    setInitialRowsData(prev =>
      prev.map(row =>
        row.key === record.key ? { ...row, expanded: newExpandedState } : row
      )
    );
  };

  useEffect(() => {
    const headerArr = [];
    const addSorter = headersItemsDelivery.map(head => {
      if (head.dataIndex === 'action') {
        return {
          ...head,
          fixed: 'right',
        };
      }

      if (head.dataIndex === 'companyUser') {
        return {
          ...head,
          sorter: (a, b) => sorterFunc(a, b, head),
          render: (text, record) => {
            const shouldShowToggle =
              record.children &&
              Array.isArray(record.children) &&
              record.children.length > 0 &&
              !record.isChildOrder &&
              record.orderCount > 1;

            return (
              <div>
                <span>{text}</span>
                {shouldShowToggle ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                      padding: '4px 0',
                      borderRadius: '4px',
                      transition: 'background-color 0.2s',
                    }}
                    onClick={e => toggleExpanded(record, e)}
                    onMouseEnter={e => {
                      e.currentTarget.style.backgroundColor = '#f0f8ff';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    {record.expanded ? (
                      <MinusOutlined
                        style={{
                          color: '#0958D9',
                          background: '#EAF5FF',
                          borderRadius: '100%',
                          fontSize: '8px',
                          padding: '2px',
                        }}
                      />
                    ) : (
                      <PlusOutlined
                        style={{
                          color: '#0958D9',
                          background: '#EAF5FF',
                          borderRadius: '100%',
                          fontSize: '8px',
                          padding: '2px',
                        }}
                      />
                    )}
                    <span
                      style={{ color: '#0958d9', fontSize: '12px', fontWeight: 'bold' }}
                    >
                      Orders: {record.orderCount || 1 + (record.children?.length || 0)}
                    </span>
                  </div>
                ) : null}
              </div>
            );
          },
        };
      }

      if (head.dataIndex === 'shippingUrl') {
        return {
          ...head,
          sorter: (a, b) => sorterFunc(a, b, head),
          render: url => {
            if (!url) return '';
            return (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#1890ff',
                  textDecoration: 'underline',
                }}
              >
                {url}
              </a>
            );
          },
        };
      }

      if (head.dataIndex === 'items') {
        headerArr.push(head.title);
        return {
          ...head,
          render: (items, record) => {
            if (record.isChildOrder) {
              // For child orders, show their specific items
              return record.itemsArr.map((each, idx) => (
                <div key={idx}>
                  <Tag color="green">
                    {each.name} x{each.qty}
                  </Tag>
                </div>
              ));
            } else {
              if (record.expanded && record.separateParent) {
                // Show only parent items when expanded
                return record.separateParent.itemsArr.map((each, idx) => (
                  <div key={idx}>
                    <Tag color="blue">
                      {each.name} x{each.qty}
                    </Tag>
                  </div>
                ));
              } else {
                // Show combined items when collapsed
                return (
                  record.allItemsForEdit?.map((each, idx) => (
                    <div key={idx}>
                      <Tag
                        color={
                          record.parentItemsCount && idx < record.parentItemsCount
                            ? 'blue'
                            : 'green'
                        }
                      >
                        {each.name} x{each.qty}
                      </Tag>
                    </div>
                  )) || items
                );
              }
            }
          },
        };
      }
      if (head.dataIndex === 'total') {
        headerArr.push(head.title);
        return {
          ...head,
          sorter: (a, b) => sorterFunc(a, b, head),
          render: (total, record) => {
            if (record.isChildOrder) {
              return parseFloat(record.total).toFixed(2);
            } else if (record.expanded && record.separateParent) {
              return parseFloat(record.separateParent.total).toFixed(2);
            } else {
              return parseFloat(total).toFixed(2);
            }
          },
        };
      }

      if (head.dataIndex === 'createdAt') {
        headerArr.push(head.title);
        return {
          ...head,
          sorter: (a, b) => sorterFunc(a, b, head),
          render: (date, record) => {
            if (record.isChildOrder) {
              return record.createdAt;
            } else if (record.expanded && record.separateParent) {
              return record.separateParent.createdAt;
            } else {
              return date;
            }
          },
        };
      }

      if (head.dataIndex === 'address') {
        headerArr.push(head.title);
        return {
          ...head,
        };
      }

      headerArr.push(head.title);

      return {
        ...head,
        sorter: (a, b) => sorterFunc(a, b, head),
      };
    });

    const filteredColumns = getFilteredColumns(addSorter, displayStatus);

    const filteredHeaderArr = filteredColumns
      .filter(col => col.dataIndex !== 'action')
      .map(col => col.title);

    setExcelHeaders([filteredHeaderArr]);

    if (orderEntries?.length) {
      const allOrderItems = [];

      orderEntries.forEach((orderEntry, idx) => {
        const itemsArray = Array.isArray(orderEntry.allItemsForEdit)
          ? orderEntry.allItemsForEdit
          : Array.isArray(orderEntry.items)
            ? orderEntry.items
            : [];

        // Render combined items (this shows when toggle is closed)
        const itemsRender = itemsArray.map((each, idx) => {
          const hasChildren = orderEntry.children && orderEntry.children.length > 0;
          let isParentItem = true;

          if (hasChildren) {
            isParentItem =
              idx < (orderEntry.parentItemsCount || Math.ceil(itemsArray.length / 2));
          }

          return (
            <div key={idx}>
              <Tag color={isParentItem ? 'blue' : 'green'}>
                {each.name} x{each.qty}
              </Tag>
            </div>
          );
        });

        const parentItemsRender =
          orderEntry.separateParent?.itemsArr?.map((each, idx) => (
            <div key={idx}>
              <Tag color="blue">
                {each.name} x{each.qty}
              </Tag>
            </div>
          )) || [];

        const orderData = {
          ...orderEntry,
          itemsArr: itemsArray,
          items: itemsRender,
          parentItems: parentItemsRender,
          expanded: false,
          isChildOrder: false,
          key: `parent-${orderEntry.id}`,
          action: (
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              {['PENDING', 'PROCESSING', 'IN_REVIEW'].includes(orderEntry?.status) &&
                canEditOrderByStatus(orderEntry.status) && (
                  <EditOutlined
                    style={{ cursor: 'pointer', color: '#0958d9' }}
                    onClick={() => getReport(orderEntry, idx, false)}
                    title="Edit Order"
                  />
                )}
              {canViewOrderByStatus(orderEntry.status) && (
                <EyeOutlined
                  style={{ cursor: 'pointer', color: '#0958d9' }}
                  onClick={() => getReport(orderEntry, idx, true)}
                  title="View Order"
                />
              )}
              {(() => {
                const consignment = orderEntry.extendedField?.posLajuData?.consignment;
                const hasConsignment =
                  !!consignment && (consignment.pdf || consignment.jpeg);
                return hasConsignment ? (
                  <Dropdown
                    menu={createLabelDropdownMenu(orderEntry)}
                    trigger={['click']}
                  >
                    <span>
                      <DownloadOutlined
                        style={{ cursor: 'pointer' }}
                        title="Download Waybill"
                      />
                    </span>
                  </Dropdown>
                ) : null;
              })()}
              {orderEntry.proofOfDeliveryUrl && (
                <FileImageOutlined
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    window.open(orderEntry.proofOfDeliveryUrl, '_blank');
                    const activityMessage = `Viewed proof of delivery for order ${orderEntry.id}`;
                    logActivity(activityMessage);
                  }}
                  title="View Proof of Delivery"
                />
              )}
              <InfoCircleOutlined
                style={{ cursor: 'pointer', color: '#666666' }}
                onClick={() => handleViewOrderInfo(orderEntry)}
                title="View Order Info"
              />
            </div>
          ),
        };

        allOrderItems.push(orderData);
      });

      setRowsData({ rows: allOrderItems, columns: filteredColumns });
      setInitialRowsData(allOrderItems);
    } else {
      setRowsData({ rows: [], columns: filteredColumns });
      setInitialRowsData([]);
    }
  }, [orderEntries, displayStatus, viewPermissions]);

  // Create expanded table data with child rows
  const getExpandedTableData = () => {
    const expandedData = [];

    rowsData.rows.forEach(row => {
      expandedData.push(row);

      // Add child rows if parent is expanded
      if (row.expanded && row.separateChildren && row.separateChildren.length > 0) {
        row.separateChildren.forEach((child, childIdx) => {
          expandedData.push({
            ...child,
            key: `child-${row.id}-${childIdx}`,
            isChildOrder: true,
            parentId: row.id,
            // No action buttons for child orders
            action: null,
          });
        });
      }
    });

    return expandedData;
  };

  const onRangeChange = (datesData, dateStrings) => {
    if (datesData) {
      setStartDate(datesData[0]);
      setEndDate(datesData[1]);
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  const onSearch = e => {
    if (!searchText) return;
  };

  function searchBarOnChange(value) {
    setSearchText(value);

    if (!value) {
      setSearchText('');
      let newTableData = { ...rowsData };
      newTableData.rows = initialRowsData;
      setRowsData(newTableData);
    } else {
      const filteredData = filterByValue(initialRowsData, value);
      if (filteredData.length) {
        let newTableData = { ...rowsData };
        newTableData.rows = filteredData;
        setRowsData(newTableData);
      } else {
        let newTableData = { ...rowsData };
        newTableData.rows = [];
        setRowsData(newTableData);
      }
    }
  }

  const universalOnSearch = () => {
    if (!universalSearchText) return;

    setFilterStatus('');
    setDisplayStatus('');
  };

  function universalSearchOnChange(value) {
    setUniversalSearchText(value);

    const filteredData = filterByValue(initialRowsData, value);
    if (filteredData.length) {
      let newTableData = { ...rowsData };
      newTableData.rows = filteredData;
      setRowsData(newTableData);
    } else {
      let newTableData = { ...rowsData };
      newTableData.rows = [];
      setRowsData(newTableData);
    }
  }

  function validateNow(currentAction) {
    if (rowsData.rows.length) {
      const dataRows = rowsData.rows;
      const filteredRows = dataRows.filter(arr => arr.id !== orderEntry.id);
      let newTableData = { ...rowsData };
      newTableData.rows = filteredRows;
      setRowsData(newTableData);

      // Update initialRowsData as well to keep data consistent
      const filteredInitialRows = initialRowsData.filter(arr => arr.id !== orderEntry.id);
      setInitialRowsData(filteredInitialRows);

      // Set next order or clear if no more orders
      if (filteredRows.length > 0) {
        const nextIndex =
          currentIndex >= filteredRows.length ? filteredRows.length - 1 : currentIndex;
        setCurrentOrderEntry(filteredRows[nextIndex]);
        setCurrentIndex(nextIndex);
      } else {
        setCurrentOrderEntry(null);
        setCurrentIndex(0);
      }
    }
  }

  function nextSlide() {
    if (currentIndex + 1 < initialRowsData.length) {
      const increment = currentIndex + 1;
      setCurrentOrderEntry(initialRowsData[increment]);
      setCurrentIndex(increment);
    }
  }

  const previousSlide = () => {
    if (currentIndex > 0) {
      const decrement = currentIndex - 1;
      setCurrentOrderEntry(initialRowsData[decrement]);
      setCurrentIndex(decrement);
    }
  };

  const queryDataWithFilter = async () => {
    try {
      if ((startDate && !endDate) || (endDate && !startDate)) {
        return message.error('Please select a date range');
      }

      setCurrentOrderEntry(null);
      setDisplayStatus(filterStatus);

      // Build search params using filterStatus
      const params = new URLSearchParams();
      params.set('status', filterStatus);

      if (startDate && endDate) {
        params.set('startAt', startDate.format('YYYY-MM-DD'));
        params.set('endAt', endDate.format('YYYY-MM-DD'));
      }

      // Navigate with new search params - this will trigger the loader
      navigate(`?${params.toString()}`, { replace: true });
    } catch (error) {
      console.error('An error occurred:', error);
      message.error(error.message || 'An error occurred');
    }
  };

  const exportExcelSheet = () => {
    const mapData = rowsData.rows.map(each => {
      const itemsArr = Array.isArray(each.allItemsForEdit)
        ? each.allItemsForEdit
        : Array.isArray(each.itemsArr)
          ? each.itemsArr
          : [];

      return {
        ...each,
        items: itemsArr.map(it => `${it.name} x${it.qty}`).join(', '),
        phone: each.phone ? `'${each.phone}` : '',
        recipientName: each.recipientName || '',
        recipientPhone: each.recipientPhone ? `'${each.recipientPhone}` : '',
        line1: each.address?.line1 || '',
        line2: each.address?.line2 || '',
        postcode: each.address?.postcode || '',
        city: each.address?.city || '',
        state: each.address?.state || '',
        rName: each.address?.name || '',
        rPhone: each.address?.phone || '',
      };
    });

    const modifiedHeadersForExport = getFilteredColumns(
      headersItemsDelivery,
      displayStatus
    )
      .map(header => {
        if (header.dataIndex === 'address') {
          return [
            { ...header, title: 'Line 1', dataIndex: 'line1' },
            { ...header, title: 'Line 2', dataIndex: 'line2' },
            { ...header, title: 'Postcode', dataIndex: 'postcode' },
            { ...header, title: 'City', dataIndex: 'city' },
            { ...header, title: 'State', dataIndex: 'state' },
          ];
        }
        return header;
      })
      .flat();

    const customFileName = `${companyName}_${status}`;

    excelExport(customFileName, mapData, excelHeaders, modifiedHeadersForExport);
    const activityMessage = `Downloaded Poslaju Delivery Management Report.`;
    logActivity(activityMessage);
  };

  const downloadAllLabels = async format => {
    const ordersWithLabels = rowsData.rows.filter(order => order.consignmentUrls[format]);

    const displayFormat = format === 'jpeg' ? 'QR' : format.toUpperCase();

    if (ordersWithLabels.length === 0) {
      message.error(`No ${displayFormat} available for download.`);
      return;
    }

    message.loading(`Preparing ${displayFormat} for download...`, 0);

    try {
      const fileData = ordersWithLabels.map(order => ({
        url: order.consignmentUrls[format],
        filename: `${order.trackingCode || 'no-tracking'}.${format === 'pdf' ? 'pdf' : 'jpg'}`, // Keep file extension as jpg
      }));

      // Generate zip filename with user-friendly format name
      const timestamp = new Date().toISOString().split('T')[0];
      const zipFilename = `${companyName}_${displayFormat}_${timestamp}.zip`;

      const response = await fetch('/api/order/getAllWaybills', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          urls: fileData,
          format: displayFormat,
          zipFilename: zipFilename,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        message.destroy();
        message.error(`Failed to download ${displayFormat}: ${response.statusText}`);
        return;
      }

      // Handle the zip file download
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = zipFilename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      message.destroy();
      message.success(
        `Successfully downloaded ${ordersWithLabels.length} ${displayFormat} in zip file.`
      );

      const activityMessage = `Downloaded ${ordersWithLabels.length} ${displayFormat} as zip file for ${displayStatus} orders.`;
      logActivity(activityMessage);
    } catch (error) {
      message.destroy();
      message.error(`Failed to download ${displayFormat}: ${error.message}`);
      console.error('❌ Error downloading waybill zip:', error);
    }
  };

  const createAllLabelsDropdownMenu = () => {
    const items = [
      {
        key: 'pdf',
        label: 'Download PDF',
        onClick: () => downloadAllLabels('pdf'),
      },
      {
        key: 'jpeg',
        label: 'Download QR',
        onClick: () => downloadAllLabels('jpeg'),
      },
    ];
    return { items };
  };

  usePermissionRedirect(permissions, UserPermissionNames.CAN_VIEW_ITEM_DELIVERY);

  return (
    <>
      {loading ? (
        <div className="loader-container">
          <Spin indicator={<LoadingOutlined spin />} size="large" />
          <span>Loading...</span>
        </div>
      ) : (
        <div className="pt-3 pb-4 mx-5">
          <h4 className="mb-3">Poslaju Delivery Management </h4>
          <div className="d-flex justify-content-between align-items-center">
            <div className="d-flex align-items-center">
              <Select
                placeholder="Choose Method"
                className="me-2 width-200"
                onChange={e => {
                  setFilterStatus(e);
                }}
                options={itemDeliveryStatus}
                value={filterStatus}
              />

              <RangePicker
                className="me-2"
                onChange={onRangeChange}
                value={startDate && endDate ? [startDate, endDate] : []}
              />

              <Button type="primary" onClick={queryDataWithFilter} loading={loading}>
                Filter
              </Button>
            </div>
            {/* <div className="d-flex justify-content-end">
              <Input
                prefix={<FileSearchOutlined />}
                className="width-200"
                onChange={e => universalSearchOnChange(e.target.value)}
                placeholder="Universal Search"
                value={universalSearchText}
                onPressEnter={universalOnSearch}
              />
            </div> */}
          </div>

          <div className="mt-3">
            {orderEntry ? (
              <ItemDeliveryActionModal
                currentIndex={currentIndex}
                orderEntry={orderEntry}
                line1={orderEntry?.address?.line1 || ''}
                line2={orderEntry?.address?.line2 || ''}
                postcode={orderEntry?.address?.postcode || ''}
                city={orderEntry?.address?.city || ''}
                state={orderEntry?.address?.state || ''}
                name={orderEntry?.address?.name || ''}
                phone={orderEntry?.address?.phone || ''}
                lastIndex={initialRowsData.length}
                nextSlide={nextSlide}
                previousSlide={previousSlide}
                validateNow={validateNow}
                validatorId={validatorId}
                companyId={companyId}
                isViewMode={isViewMode}
              />
            ) : null}

            <div className="d-flex justify-content-between mt-3">
              <Input
                prefix={<SearchOutlined />}
                className="width-200"
                onChange={e => searchBarOnChange(e.target.value)}
                placeholder="Search"
                value={searchText}
                onPressEnter={onSearch}
              />
              <div>
                {displayStatus === 'READY_FOR_PICKUP' && (
                  <Dropdown menu={createAllLabelsDropdownMenu()} trigger={['click']}>
                    <Button className="ms-2" type="primary" ghost>
                      <DownloadOutlined /> All Waybills
                    </Button>
                  </Dropdown>
                )}
              </div>
            </div>

            <Table
              className="mt-3"
              loading={loading}
              rowClassName={(record, index) => {
                let baseClass = index % 2 === 0 ? 'table-row-light' : 'table-row-dark';
                if (record.isChildOrder) {
                  baseClass += ' child-order-row';
                }
                return baseClass;
              }}
              columns={rowsData.columns}
              dataSource={getExpandedTableData()}
              bordered
              pagination={{ position: ['bottomLeft'] }}
              scroll={{ x: 'max-content' }}
            />
          </div>
          <div className="d-flex justify-content-between">
            <div>
              {rowsData && rowsData.rows.length ? `1 of ${rowsData.rows.length}` : ''}
            </div>
            <Button className="br-button" onClick={exportExcelSheet} type="primary">
              Download Excel
            </Button>
          </div>
          <OpenAIRemarkModal
            title="Remarks & Additional Data (Extended Field)"
            isModalOpen={isModalOpen}
            handleClose={handleClose}
            selectedJson={selectedJson}
          />
        </div>
      )}
    </>
  );
}
