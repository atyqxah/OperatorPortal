import { useEffect, useState } from 'react';

import {
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  InfoCircleOutlined,
  LoadingOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { json } from '@remix-run/node';
import { useLoaderData, useNavigate, useOutletContext } from '@remix-run/react';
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
import { getCampaignEntriesForItemDelivery } from '../../controller/receipt/index';
import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import {
  excelExport,
  filterByValue,
  headersItemsDelivery,
  manualDeliveryStatus,
  sorterFunc,
} from '../../utils/helpers';
import { logActivity } from '../../utils/userActivity';

const { UserPermissionNames } = require('../../consts/permissions');
const { RangePicker } = DatePicker;

const renderOrdersData = orderEntries => {
  if (!orderEntries) return [];

  const allData = [];
  orderEntries.forEach((orderEntry, idx) => {
    const companyUser = orderEntry?.companyUser;

    // keep full remark array for modal, but show only latest (index 0) in the table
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
          name: each.shopItemData?.name || each.shopItem?.name,
          shopItem: each.shopItemData || each.shopItem,
          isParentItem: true,
        };
      });

    if (!items || items.length === 0) return;

    const orderData = {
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
      allItemsForEdit: items,
    };

    allData.push(orderData);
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

  const orderEntries = await getCampaignEntriesForItemDelivery({
    companyId: companyId,
    status: status,
    ...(startAt && { startDate: startAt }),
    ...(endAt && { endDate: endAt }),
  });

  const orderData = renderOrdersData(orderEntries?.orderEntries);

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

  const [orderEntries, setOrderEntries] = useState(orderEntriesRes);

  const [rowsData, setRowsData] = useState({
    rows: [],
    columns: headersItemsDelivery,
  });

  const [searchText, setSearchText] = useState('');
  const [initialRowsData, setInitialRowsData] = useState([]);

  const [orderEntry, setCurrentOrderEntry] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [filterStatus, setFilterStatus] = useState(filters?.status || 'PROCESSING');
  const [displayStatus, setDisplayStatus] = useState(filters?.status || 'PROCESSING');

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
    canViewDelivered: false,
  });
  const [editPermissions, setEditPermissions] = useState({
    canEditPending: false,
    canEditProcessing: false,
  });

  useEffect(() => {
    if (permissions && permissions.length) {
      setViewPermissions({
        canViewPending: permissions.includes(UserPermissionNames.CAN_VIEW_PENDING),
        canViewProcessing: permissions.includes(UserPermissionNames.CAN_VIEW_PROCESSING),
        canViewDelivered: permissions.includes(UserPermissionNames.CAN_VIEW_DELIVERED),
      });
      setEditPermissions({
        canEditPending: permissions.includes(UserPermissionNames.CAN_EDIT_PENDING),
        canEditProcessing: permissions.includes(UserPermissionNames.CAN_EDIT_PROCESSING),
      });
    }
  }, [permissions]);

  const canViewOrderByStatus = status => {
    const statusPermissionMap = {
      PENDING: viewPermissions?.canViewPending,
      PROCESSING: viewPermissions?.canViewProcessing,
      COMPLETED: viewPermissions?.canViewDelivered,
    };
    return statusPermissionMap[status] || false;
  };

  const canEditOrderByStatus = status => {
    const statusPermissionMap = {
      PENDING: editPermissions?.canEditPending,
      PROCESSING: editPermissions?.canEditProcessing,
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
      setFilterStatus(filters.status || 'PROCESSING');
      setDisplayStatus(filters.status || 'PROCESSING');
      setStartDate(filters.startAt ? moment(filters.startAt) : '');
      setEndDate(filters.endAt ? moment(filters.endAt) : '');
    }
  }, [filters]);

  const handleViewOrderInfo = orderData => {
    // prefer the preserved fullRemark (if present) so modal shows full history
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

        // Hide isShipped for PENDING status
        if (column.dataIndex === 'isShipped' && currentStatus === 'PENDING') {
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
        if (column.dataIndex === 'shippingUrl' || column.dataIndex === 'shipping') {
          return false;
        }

        // Show last modified and last modified by unless status COMPLETED or PENDING
        if (column.dataIndex === 'modifiedAt' || column.dataIndex === 'modifiedBy') {
          return currentStatus !== 'PENDING';
        }

        // Hide delivered date for all
        if (column.dataIndex === 'deliveredAt') {
          return false;
        }

        return true;
      })
      .map(col => ({ ...col }));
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

      if (head.dataIndex === 'isShipped') {
        headerArr.push(head.title);
        return {
          ...head,
          render: value => {
            if (value === true) return 'Yes';
            if (value === false) return 'No';
            return 'No';
          },
        };
      }

      if (head.dataIndex === 'companyUser') {
        return {
          ...head,
          sorter: (a, b) => sorterFunc(a, b, head),
          render: (text, record) => {
            return (
              <div>
                <span>{text}</span>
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
            return (
              record.allItemsForEdit?.map((each, idx) => (
                <div key={idx}>
                  <Tag color="blue">
                    {each.name} x{each.qty}
                  </Tag>
                </div>
              )) || items
            );
          },
        };
      }

      if (head.dataIndex === 'total') {
        headerArr.push(head.title);
        return {
          ...head,
          sorter: (a, b) => sorterFunc(a, b, head),
          render: (total, record) => {
            return parseFloat(total).toFixed(2);
          },
        };
      }

      if (head.dataIndex === 'createdAt') {
        headerArr.push(head.title);
        return {
          ...head,
          sorter: (a, b) => sorterFunc(a, b, head),
          render: (date, record) => {
            return date;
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

        // Render items
        const itemsRender = itemsArray.map((each, idx) => (
          <div key={idx}>
            <Tag color="blue">
              {each.name} x{each.qty}
            </Tag>
          </div>
        ));

        const orderData = {
          ...orderEntry,
          itemsArr: itemsArray,
          items: itemsRender,
          expanded: false,
          isChildOrder: false,
          key: `order-${orderEntry.id}`,
          action: (
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              {orderEntry.status !== 'COMPLETED' &&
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

  function validateNow(currentAction) {
    if (rowsData.rows.length) {
      // Remove the updated order from current view regardless of action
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

    const customFileName = `${companyName}_${filterStatus}`;

    excelExport(customFileName, mapData, excelHeaders, modifiedHeadersForExport);
    const activityMessage = `Downloaded Poslaju Delivery Management Report.`;
    logActivity(activityMessage);
  };

  const downloadAllLabels = async format => {
    const ordersWithLabels = rowsData.rows.filter(
      order => order.extendedField?.posLajuData?.consignment?.[format]
    );

    const displayFormat = format === 'jpeg' ? 'QR' : format.toUpperCase();

    if (ordersWithLabels.length === 0) {
      message.error(`No ${displayFormat} available for download.`);
      return;
    }

    message.loading(`Preparing ${displayFormat} for download...`, 0);

    try {
      const fileData = ordersWithLabels.map(order => ({
        url: order.extendedField.posLajuData.consignment[format],
        filename: `${order.trackingCode || 'no-tracking'}.${format === 'pdf' ? 'pdf' : 'jpg'}`,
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

  // Use the custom hook to handle permission check and redirection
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

          <Select
            placeholder="Choose Method"
            className="me-2 width-200"
            onChange={e => setFilterStatus(e)}
            options={manualDeliveryStatus}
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
                manual={true}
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
              rowClassName={(record, index) =>
                index % 2 === 0 ? 'table-row-light' : 'table-row-dark'
              }
              columns={rowsData.columns}
              dataSource={rowsData.rows}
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
