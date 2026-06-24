import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { EditOutlined } from '@ant-design/icons';
import { WalletType } from '@prisma/client';
import { json, redirect } from '@remix-run/node';
import {
  Link,
  useLoaderData,
  useNavigate,
  useOutletContext,
  useSearchParams,
} from '@remix-run/react';
import {
  Button,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Switch,
  Table,
  message,
} from 'antd';
import dayjs from 'dayjs';
import moment from 'moment';
import Papa from 'papaparse';

import DisplayReceiptInfoModal from '../../components/DisplayReceiptInfoModal.jsx';
import OpenAIRemarkModal from '../../components/OpenAIRemarkModal';
import { UserPermissionNames } from '../../consts/permissions.js';
import {
  getCampaignEntriesCustomerCare,
  getCustomerById,
  getCustomerRewardHistory,
  getCustomerTierHistoryById,
  getCustomerWalletHistory,
  getRewardsByCompanyId,
  getTiersByCompanyId,
  getUserActivity,
} from '../../controller/customers.controller.js';
import { getRetailers } from '../../controller/retialer';
import ApiService from '../../services/ApiService.js';
import authenticator from '../../services/authenticator.js';
import { getSession } from '../../session.js';
import {
  excelExport,
  renderHumanReadableDate,
  renderReceiptsData,
  scancodeColumns,
  sorterFunc,
  tierHistoryColumns,
  transactionHeadersWithoutAction,
  walletHistoryColumns,
} from '../../utils/helpers';
import { logActivity } from '../../utils/userActivity';
import {
  customerCareTabs,
  hasCustomerCarePermissions,
  permissionChecker,
} from '../../utils/userPermissionFunc.js';
import { action } from '../reward/update.unused.voucher.jsx';

const ROUTE_NAME = 'Customer';

const rewardHistoryColumns = [
  // run no.
  {
    dataIndex: 'key',
    title: 'No.',
    width: '5%',
  },
  {
    dataIndex: 'imageUrl',
    title: 'Image',
    width: '10%',
    render: (text, record, index) => {
      return (
        <>
          {record.rewardInstance?.reward?.imageUrl && (
            <img
              className="image-contain"
              src={record.rewardInstance?.reward?.imageUrl}
              alt={record.rewardInstance?.reward?.name}
            />
          )}
        </>
      );
    },
  },
  {
    dataIndex: 'name',
    title: 'Reward Name',
    width: '10%',
    render: (text, record, index) => {
      return record.rewardInstance?.reward?.name;
    },
  },
  {
    dataIndex: 'description',
    title: 'Description',
    width: '10%',
    render: (text, record, index) => {
      return record.rewardInstance?.reward?.description;
    },
  },
  {
    dataIndex: 'rewardType',
    title: 'Reward Type',
    width: '10%',
    render: (text, record, index) => {
      return record.rewardInstance?.reward?.type;
    },
  },
  {
    dataIndex: 'sourceType',
    title: 'Source Type',
    width: '10%',
  },
  {
    dataIndex: 'campaignName',
    title: 'Campaign Name',
    width: '10%',
  },
  {
    dataIndex: 'status',
    title: 'Status',
    width: '10%',
    render: (text, record, index) => record.rewardInstance?.status || 'N/A',
  },
  {
    dataIndex: 'usedAt',
    title: 'Redeemed Date',
    width: '10%',
    render: (text, record, index) =>
      record.rewardInstance?.usedAt
        ? renderHumanReadableDate(record.rewardInstance.usedAt)
        : 'N/A',
  },
  {
    dataIndex: 'expiredAt',
    title: 'Expired Date',
    width: '10%',
    render: (text, record, index) =>
      record.rewardInstance?.expiredAt
        ? renderHumanReadableDate(record.rewardInstance.expiredAt)
        : 'N/A',
  },
  {
    dataIndex: 'createdAt',
    title: 'Reward Date',
    width: '10%',
    render: (text, record, index) => renderHumanReadableDate(text),
  },
  {
    dataIndex: 'voucherCode',
    title: 'Reward Code',
    width: '10%',
    render: (text, record, index) => {
      return record.rewardInstance?.value;
    },
  },
];
// SEO metadata
export const meta = () => {
  return [{ title: ROUTE_NAME }, { name: ROUTE_NAME, content: `${ROUTE_NAME} list` }];
};

export async function loader({ params, request }) {
  const session = await getSession(request.headers.get('Cookie'));
  const adminUserId = session.get('adminUserId');
  const isAuthenticated = authenticator.isAuthenticated(session);

  if (!isAuthenticated) {
    return redirect('/');
  }

  const companyId = session.get('companyId');
  const id = params.id;

  const url = new URL(request.url);
  const tab = url.searchParams.get('tab') || 'Wallet History';

  if (!companyId) throw new Response('Invalid Company ID', { status: 401 });
  if (!id) throw new Response('Invalid ID', { status: 401 });

  try {
    const data = await getCustomerById(id, companyId);

    let rewardHistories = [];
    let walletHistories = [];
    let tierHistories = [];
    let tiers = [];
    let transactions = [];

    let campaignEntriesData = [];
    let retailers = [];

    if (tab === customerCareTabs.loyalty) {
      tierHistories = await getCustomerTierHistoryById(id, companyId);
      tiers = await getTiersByCompanyId(companyId);

      for (let i = 0; i < tierHistories.length; i++) {
        const tierHistory = tierHistories[i];
        tierHistory.prevTier = tiers.find(tier => tier.id === tierHistory.prevTierId);
        tierHistory.tier = tiers.find(tier => tier.id === tierHistory.tierId);
      }
    } else if (tab === customerCareTabs.rewardHistory) {
      rewardHistories = await getCustomerRewardHistory(id, companyId);
    } else if (tab === customerCareTabs.transactionHistory) {
      const campaignEntries = await getCampaignEntriesCustomerCare({
        companyId: companyId,
        comUserId: id,
      });
      const rewards = await getRewardsByCompanyId(companyId);
      campaignEntriesData = campaignEntries;
      transactions = renderReceiptsData(campaignEntries, rewards);

      const queryRetailer = {
        id: true,
        name: true,
        channel: true,
        state: true,
        storeType: true,
        storeCode: true,
        address: true,
      };
      if (id) {
        const retailersByCampaignId = await getRetailers({
          companyId: companyId,
          queryParam: {
            campaignId: id,
          },
          filterQuery: { ...queryRetailer },
        });
        retailers = retailersByCampaignId;
        // if no retailers found by campaign id, get all retailers
        if (!retailersByCampaignId.length) {
          retailers = await getRetailers({
            companyId: companyId,
            queryParam: {
              companyId: companyId,
            },
            filterQuery: { ...queryRetailer },
          });
        }
      }
    } else {
      walletHistories = await getCustomerWalletHistory(id, companyId);
    }

    return json({
      tab,
      companyId,
      comUser: id,
      id,
      adminUserId,
      data: {
        ...data,
        walletHistories,
        rewardHistories,
        tierHistories,
        tiers,
        transactions,
        campaignEntriesData: campaignEntriesData,
      },
      loader: false,
    });
  } catch (e) {
    console.error(e);
    throw new Response('Internal Server Error', { status: 500 });
  }
}

export default function CustomersDashboardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { permissions } = useOutletContext();
  const [form] = Form.useForm();
  const {
    id,
    data,
    tab: tabSelection,
    companyId,
    comUser,
    adminUserId,
    loader,
  } = useLoaderData();

  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [currentReceipt, setCurrentReceipt] = useState(null);
  const [customerCareTabsPermissions, setCustomerCareTabsPermissions] = useState([]);
  const [scancodeHistory, setScancodeHistory] = useState();
  const [previousTab, setPreviousTab] = useState(tabSelection);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isUsedDateModalVisible, setIsUsedDateModalVisible] = useState(false);
  const [selectedRewardInstanceId, setSelectedRewardInstanceId] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [exportLoading, setExportLoading] = useState(false);

  const hasPermissionToViewVoucherCode = permissionChecker(
    permissions,
    UserPermissionNames.CAN_VIEW_VOUCHER_CODE
  );
  const hasPermissionToEdit = permissionChecker(
    permissions,
    UserPermissionNames.CAN_EDIT_USER_DETAILS
  );
  const hasPermissionToEditVoucher = permissionChecker(
    permissions,
    UserPermissionNames.CAN_EDIT_VOUCHER
  );

  const rewardHistoryHeaders = ({ onViewAdditional }) => [
    {
      width: 100,
      title: 'Name',
      key: 'name',
      dataIndex: 'name',
    },
    {
      width: 100,
      title: 'Phone Number',
      key: 'phone',
      dataIndex: 'phone',
    },

    {
      width: 100,
      title: 'Store Channel',
      key: 'channel',
      dataIndex: 'channel',
    },
    {
      width: 100,
      title: 'Store Type',
      key: 'storeType',
      dataIndex: 'storeType',
    },
    {
      width: 100,
      title: 'Store Code',
      key: 'storeCode',
      dataIndex: 'storeCode',
    },
    {
      width: 100,
      title: 'Store Name',
      key: 'storeName',
      dataIndex: 'storeName',
    },
    {
      width: 100,
      title: 'State',
      key: 'state',
      dataIndex: 'state',
    },

    {
      width: 100,
      title: 'Status',
      key: 'status',
      dataIndex: 'status',
    },
    {
      width: 100,
      title: 'Action',
      key: 'action',
      dataIndex: 'action',
    },
    {
      width: 100,
      type: 'date',
      title: 'Receipt Date',
      key: 'receiptDate',
      dataIndex: 'receiptDate',
    },
    {
      width: 100,
      type: 'date',
      title: 'Upload Date',
      key: 'uploadDate',
      dataIndex: 'uploadDate',
    },
    {
      width: 100,
      type: 'date',
      title: 'Approved Date',
      key: 'approvedAt',
      dataIndex: 'approvedAt',
    },
    {
      width: 100,
      title: 'Receipt Number',
      key: 'invoiceNo',
      dataIndex: 'invoiceNo',
    },
    {
      width: 100,
      title: 'Total Purchase Amount (RM)',
      key: 'totalReceiptAmount',
      dataIndex: 'totalReceiptAmount',
    },
    {
      width: 100,
      title: 'Total Purchased Units',
      key: 'items',
      dataIndex: 'items',
    },
    {
      width: 100,
      title: 'Rejected reason',
      key: 'reason',
      dataIndex: 'reason',
    },
    {
      width: 100,
      title: 'Voucher Type',
      key: 'voucherType',
      dataIndex: 'voucherType',
    },
    {
      width: 100,
      title: 'Voucher Amount',
      key: 'voucherAmount',
      dataIndex: 'voucherAmount',
    },
    {
      width: 100,
      title: 'Voucher Code',
      key: 'voucherCode',
      render: (text, record, index) => {
        if (!record.voucherCode) return null;
        return hasPermissionToViewVoucherCode
          ? record.voucherCode
          : `${record.voucherCode.substring(0, 4)}*****`;
      },
    },
    {
      width: 100,
      title: 'Open AI Remark',
      key: 'additionalData',
      dataIndex: 'additionalData',
      render: (data, record) => {
        return React.createElement(
          Button,
          {
            type: 'link',
            onClick: () =>
              onViewAdditional({
                additionalData: record.additionalData,
                remark: record.remark,
              }),
          },
          'View'
        );
      },
    },
  ];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedJson, setSelectedJson] = useState(null);

  const handleViewAdditional = ({ additionalData, remark }) => {
    setSelectedJson({
      remark,
      additionalData,
    });
    setIsModalOpen(true);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    setSelectedJson(null);
  };

  const [transactionRowsData, setTransactionRowsData] = useState({
    rows: [],
    columns: rewardHistoryHeaders({ onViewAdditional: handleViewAdditional }),
  });

  const getReceiptImage = async receiptData => {
    if (!receiptData) return;

    try {
      const imageObject = await ApiService.patch(`/api/receipt`, {
        imageKey: receiptData.imageUrl,
      });

      receiptData.fullImageUrl = imageObject;

      setCurrentReceipt(receiptData);
    } catch (error) {
      if (error.message) {
        return message.error('Failed to fetch image.');
      }
    }
  };

  const getReport = (receipt, idx) => {
    getReceiptImage(receipt);
  };

  useEffect(() => {
    if (currentReceipt) {
      const skuData =
        currentReceipt?.skuDataList && currentReceipt?.skuDataList?.length
          ? currentReceipt?.skuDataList?.map(each => {
              return {
                ...each,
                skuId: each.skuName,
              };
            })
          : [];

      form.setFieldsValue({
        receiptDate:
          currentReceipt?.receiptDate &&
          moment(currentReceipt?.receiptDate, 'DD/MM/YYYY').format('YYYY-MM-DD'),
        amount: currentReceipt?.amount,
        isPromo: false,
        invoiceNo: currentReceipt?.invoiceNo,
        items: skuData,
        channel: currentReceipt?.channel,
        reason: currentReceipt?.reason,
      });
    }
  }, [currentReceipt, form]);

  useEffect(() => {
    const headerArr = [];
    const columnsToExcludeFromSorting = ['additionalData', 'action', 'skuDataList'];
    const addSorter = rewardHistoryHeaders({
      onViewAdditional: handleViewAdditional,
    }).map(head => {
      if (columnsToExcludeFromSorting.includes(head.dataIndex)) {
        return head;
      }
      headerArr.push(head.title);

      return {
        ...head,
        sorter: (a, b) => sorterFunc(a, b, head),
      };
    });

    if (data?.transactions?.length) {
      const allReceipts = data?.transactions.map((campaignEntry, idx) => {
        return {
          ...campaignEntry,
          action: (
            <div
              className="cursor-pointer"
              onClick={() => {
                getReport(campaignEntry, idx);
                setIsReceiptModalOpen(true);
                window.scrollTo(0, 0, 'smooth');
              }}
            >
              <EditOutlined />
            </div>
          ),
        };
      });
      setTransactionRowsData({ rows: allReceipts, columns: addSorter });
    } else {
      setTransactionRowsData({ rows: [], columns: addSorter });
    }
  }, [data?.transactions]);

  useEffect(() => {
    if (permissions) {
      const cusPermissions = hasCustomerCarePermissions(permissions);
      if (cusPermissions.length) {
        setCustomerCareTabsPermissions(cusPermissions);
      }
    }
  }, [permissions]);

  useEffect(() => {
    async function getScancodeHistory() {
      const response = await fetch('/api/scancode', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          companyId: companyId,
          comUserId: comUser,
        }),
      });

      const res = await response.json();

      if (res.success) {
        setScancodeHistory(res.data);
      }
    }

    getScancodeHistory();
  }, [data]);

  const rewardHistoryColumns = useMemo(() => [
    // run no.
    {
      dataIndex: 'key',
      title: 'No.',
      width: '5%',
    },
    {
      dataIndex: 'imageUrl',
      title: 'Image',
      width: '10%',
      render: (text, record, index) => {
        return (
          <img
            className="image-contain"
            src={record.rewardInstance?.reward?.imageUrl}
            alt={record.rewardInstance?.reward?.name}
          />
        );
      },
    },
    {
      dataIndex: 'name',
      title: 'Reward Name',
      width: '10%',
      render: (text, record, index) => {
        return record.rewardInstance?.reward?.name;
      },
    },
    {
      dataIndex: 'description',
      title: 'Description',
      width: '10%',
      render: (text, record, index) => {
        return record.rewardInstance?.reward?.description;
      },
    },
    {
      dataIndex: 'rewardType',
      title: 'Reward Type',
      width: '10%',
      render: (text, record, index) => {
        return record.rewardInstance?.reward?.type;
      },
    },
    {
      dataIndex: 'sourceType',
      title: 'Source Type',
      width: '10%',
    },
    {
      dataIndex: 'campaignName',
      title: 'Campaign Name',
      width: '10%',
    },
    {
      dataIndex: 'status',
      title: 'Status',
      width: '10%',
      render: (text, record, index) => record.rewardInstance?.status || 'N/A',
    },
    {
      dataIndex: 'usedAt',
      title: 'Used Date',
      width: '15%',
      render: (text, record, index) => {
        const usedDate = record.rewardInstance?.usedAt
          ? renderHumanReadableDate(record.rewardInstance.usedAt)
          : 'N/A';

        return (
          <div className="d-flex align-items-center">
            <span>{usedDate}</span>
            {hasPermissionToEditVoucher && (
              <EditOutlined
                className="cursor-pointer ms-2"
                onClick={handleEditUsedDate(record)}
                style={{ fontSize: 16 }}
              />
            )}
          </div>
        );
      },
    },
    {
      dataIndex: 'createdAt',
      title: 'Rewarded Date',
      width: '20%',
      render: (text, record, index) => {
        return record.createdAt ? renderHumanReadableDate(record.createdAt) : 'N/A';
      },
    },
    {
      dataIndex: 'expiredAt',
      title: 'Expired Date',
      width: '10%',
      render: (text, record, index) =>
        record.rewardInstance?.expiredAt
          ? renderHumanReadableDate(record.rewardInstance.expiredAt)
          : 'N/A',
    },
    {
      dataIndex: 'voucherCode',
      title: 'Reward Code',
      width: '10%',
      render: (text, record, index) => {
        if (!record.rewardInstance.value) return null;
        return hasPermissionToViewVoucherCode
          ? record.rewardInstance?.value
          : `${record.rewardInstance?.value.substring(0, 4)}*****`;
      },
    },
  ]);

  const rewardHistoriesData = data?.rewardHistories?.map((item, index) => {
    return {
      ...item,
      key: index + 1,
    };
  });

  const walletHistoryData = data?.walletHistories?.map((item, index) => {
    return {
      ...item,
      key: index + 1,
    };
  });

  const tierHistoriesData = data?.tierHistories?.map((item, index) => {
    return {
      ...item,
      key: index + 1,
    };
  });

  const [openCreateWalletHistryModal, setOpenCreateWalletHistryModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const handleOnCreateWalletHistory = data => {
    setIsLoading(true);

    const body = JSON.stringify({
      ...data,
      companyId,
      comUserId: id,
    });

    fetch('/api/wallet-history', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body,
    }).then(async res => {
      const response = await res.json();

      if (response.success) {
        const activityMessage = 'Wallet History Created at Customer Care Page';
        const metaData = {
          sourceId: response.data[0].id,
          sourceName: 'Wallet History',
          sourceType: response.data[0].type,
          sourceOperation: response.data[0].operation,
          sourceValue: response.data[0].value,
        };
        logActivity(activityMessage, metaData);
        setIsLoading(false);
        setOpenCreateWalletHistryModal(false);

        message.success('Wallet History Created');
        navigate('.', { replace: true });
      } else {
        setIsLoading(false);
        message.error(response.message);
      }
    });
  };

  useEffect(() => {
    const currentTab = searchParams.get('tab') || 'Wallet History';
    console.log('currentTab', currentTab);
    if (currentTab !== previousTab) {
      setIsLoading(true);
      setPreviousTab(currentTab);
    }
  }, [searchParams, previousTab]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, [previousTab]);

  useEffect(() => {
    setIsLoading(loader);
  }, [loader]);

  const userCurrentTier = data?.tierHistories?.sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  )[0];

  const handleEditUsedDate = useCallback(
    record => () => {
      setSelectedUser(record);
      setSelectedRewardInstanceId(record.rewardInstance?.id);
      setIsUsedDateModalVisible(true);
    },
    []
  );

  if (!data.id) {
    return (
      <>
        <div className="d-flex flex-column gap-1">
          <div className="bg-white p-4 rounded-lg">
            <div className="h3 fw-bold">Customer not found</div>
          </div>
        </div>
      </>
    );
  }

  const transformRewardHistory = rewardHistoriesData?.map(item => {
    return {
      ...item,
      imageUrl: item.rewardInstance?.reward?.imageUrl,
      description: item.rewardInstance?.reward?.description,
      name: item.rewardInstance?.reward?.name,
      rewardType: item.rewardInstance?.reward?.type,
      status: item.rewardInstance?.status,
      usedAt: item.rewardInstance?.usedAt,
      expiredAt: item.rewardInstance?.expiredAt,
      voucherCode: item.rewardInstance?.value,
    };
  });

  const transformLoyalty = tierHistoriesData?.map(item => {
    return {
      ...item,
      tierName: item.tier?.name,
      prevTierame: item.prevTier?.name,
      actionStatus: item.action,
      level: item.tier?.level,
      multiplier: item.tier?.multiplier,
    };
  });

  const handleEditClick = () => {
    setSelectedUser(data);
    setIsModalVisible(true);
  };

  const handleModalCancel = () => {
    setSelectedUser(null);
    setIsModalVisible(false);
  };

  const handleModalSubmit = async values => {
    try {
      const originalRegisterSource = selectedUser.registerSource || {};
      const registerSource = {};

      Object.keys(originalRegisterSource).forEach(key => {
        if (
          typeof originalRegisterSource[key] === 'object' &&
          originalRegisterSource[key] !== null &&
          !Array.isArray(originalRegisterSource[key])
        ) {
          registerSource[key] = originalRegisterSource[key];
          return;
        }

        if (key.toLowerCase().includes('date') || key.toLowerCase().includes('time')) {
          registerSource[key] = originalRegisterSource[key];
        } else {
          const value = values[key];
          if (value !== undefined) {
            if (typeof originalRegisterSource[key] === 'boolean') {
              registerSource[key] = Boolean(value);
            } else {
              registerSource[key] = value || null;
            }
          } else {
            registerSource[key] = originalRegisterSource[key];
          }
        }
      });

      const payload = {
        comUserId: selectedUser.id,
        name: values.name,
        email: values.email,
        phone: values.phone,
      };

      if (Object.keys(registerSource).length > 0) {
        payload.registerSource = registerSource;
      }

      const response = await fetch('/api/customer_care', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const userUpdated = await response.json();

      if (userUpdated.success) {
        setIsModalVisible(false);
        setSelectedUser(null);
        message.success('User details updated successfully');
        navigate('.', { replace: true });
      } else {
        message.error(userUpdated.message || 'Failed to update user details');
      }
    } catch (error) {
      console.error('Error in updateCustomerDetails: -------', error);
      message.error(error.message || 'An error occurred while updating user details');
    }
  };

  const handleUsedDateModalCancel = () => {
    setSelectedUser(null);
    setIsUsedDateModalVisible(false);
  };

  const handleUsedDateModalSubmit = async values => {
    try {
      const response = await fetch('/api/customers', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'updateUsedDate',
          rewardInstanceId: selectedRewardInstanceId,
          usedAt: values.usedDate,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setIsUsedDateModalVisible(false);
        setSelectedUser(null);
        setSelectedRewardInstanceId(null);

        message.success('Used date updated successfully');
        navigate(`?tab=${tabSelection}`, { replace: true });
      } else {
        message.error(result.message || 'Failed to update used date');
      }
    } catch (error) {
      console.error('Error updating used date:', error);
      message.error('An error occurred while updating the used date');
    }
  };

  const exportExcelSheet = async (title, data, headers, actualHeaders) => {
    setExportLoading(true);
    try {
      await excelExport(title, data, headers, actualHeaders);
      const activityMessage = `Downloaded ${title}.`;
      logActivity(activityMessage);
    } catch (error) {
      console.error('Export failed:', error);
      message.error('Failed to export data');
    } finally {
      setExportLoading(false);
    }
  };
  return (
    <div className="customer-care-container">
      <Modal
        title="Rewards User"
        open={openCreateWalletHistryModal}
        onCancel={() => setOpenCreateWalletHistryModal(false)}
        footer={null}
      >
        <Form
          layout="vertical"
          onFinish={handleOnCreateWalletHistory}
          initialValues={{
            comUserId: data?.id,
            companyId,
          }}
        >
          <Form.Item
            label="Operation"
            name="operation"
            rules={[{ required: true, message: 'Please Select operation!' }]}
          >
            <Select placeholder="Select operation" allowClear>
              <Select.Option value="CREDIT">Credit</Select.Option>
              <Select.Option value="DEBIT">Debit</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            label="Type"
            name="type"
            rules={[{ required: true, message: 'Please select type!' }]}
          >
            <Select placeholder="Select type" allowClear>
              {Object.keys(WalletType).map((item, index) => (
                <Select.Option value={item} key={index + '1'}>
                  {item}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label="Points"
            name="value"
            rules={[{ required: true, message: 'Please input points!' }]}
          >
            <Input type="number" min={0} step={1} />
          </Form.Item>

          <Form.Item
            label="Description"
            name="description"
            rules={[{ required: true, message: 'Please input description!' }]}
          >
            <Input.TextArea />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            loading={isLoading}
            disabled={isLoading}
          >
            Submit
          </Button>
        </Form>
      </Modal>

      {isUsedDateModalVisible && (
        <EditUsedAtModal
          open={isUsedDateModalVisible}
          onCancel={handleUsedDateModalCancel}
          onSubmit={handleUsedDateModalSubmit}
          user={selectedUser}
        />
      )}

      <div>
        <h1>{ROUTE_NAME}</h1>
      </div>

      {currentReceipt ? (
        <DisplayReceiptInfoModal
          currentReceipt={currentReceipt}
          isModalOpen={isReceiptModalOpen}
          handleOk={() => setIsReceiptModalOpen(false)}
          handleCancel={() => setIsReceiptModalOpen(false)}
          companyUserId={data.id}
          companyId={data.companyId}
          retailers={data.retailers}
          adminUserId={adminUserId}
        />
      ) : null}

      <div>
        <div className="">
          <div className="border rounded p-3 bg-white">
            <div className="d-flex justify-content-between w-100">
              <div className="d-flex">
                <div className="width-100px me-3">
                  {data?.imageUrl === null ? (
                    <div className="profile-placeholder">
                      {data?.name?.split(' ').map((item, index) => item[0])}
                    </div>
                  ) : (
                    <img
                      className="full-cover-img"
                      src={data?.imageUrl}
                      alt={data?.name}
                    />
                  )}
                </div>
                <div className="d-flex flex-column gap-1">
                  <div>{data?.status}</div>
                  <h2>{data?.name}</h2>
                  <div className="darkgray-text">
                    Customer since{' '}
                    {new Date(data?.createdAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </div>
                </div>
              </div>
              <div>
                {hasPermissionToEdit && (
                  <Button icon={<EditOutlined />} onClick={handleEditClick}>
                    Edit
                  </Button>
                )}
              </div>
            </div>

            {isModalVisible && (
              <EditStatusModal
                open={isModalVisible}
                onCancel={handleModalCancel}
                onSubmit={handleModalSubmit}
                user={selectedUser}
              />
            )}

            <div className="mt-2">
              <div className="d-flex justify-content-between ps-3">
                <div className="darkgray-text">Email</div>
                <div className="fw-bold">{data.email || 'N/A'}</div>
              </div>
              <div className="d-flex justify-content-between ps-3">
                <div className="darkgray-text">Mobile</div>
                <div className="fw-bold">{data.phone || 'N/A'}</div>
              </div>
              <div className="d-flex justify-content-between ps-3">
                <div className="darkgray-text">Birthdate</div>
                <div className="fw-bold">
                  {data.dob
                    ? new Date(data.dob).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'N/A'}
                </div>
              </div>

              {data.registerSource && Object.keys(data.registerSource).length > 0 && (
                <>
                  <hr className="my-1" />
                  {Object.entries(data.registerSource).map(([key, value]) => {
                    let displayValue = 'N/A';
                    let displayKey = key
                      .replace(/([A-Z])/g, ' $1')
                      .replace(/^./, str => str.toUpperCase());

                    const isNullOrEmpty = val => {
                      return (
                        val === null ||
                        val === undefined ||
                        (typeof val === 'string' && val.trim() === '')
                      );
                    };

                    // FIRST: Check if it's a boolean (this handles your flat structure)
                    if (typeof value === 'boolean') {
                      displayValue = value === true ? 'Yes' : 'No';

                      return (
                        <div key={key} className="d-flex justify-content-between ps-3">
                          <div className="darkgray-text">{displayKey}</div>
                          <div className="fw-bold">{displayValue}</div>
                        </div>
                      );
                    }

                    // SECOND: Handle nested objects (for other cases)
                    if (
                      typeof value === 'object' &&
                      value !== null &&
                      !Array.isArray(value)
                    ) {
                      return Object.entries(value).map(([nestedKey, nestedValue]) => {
                        let nestedDisplayValue = 'N/A';
                        const nestedDisplayKey = `${displayKey} ${nestedKey}`;

                        if (typeof nestedValue === 'boolean') {
                          nestedDisplayValue = nestedValue === true ? 'Yes' : 'No';
                        } else if (!isNullOrEmpty(nestedValue)) {
                          nestedDisplayValue = nestedValue.toString();
                        }

                        return (
                          <div
                            key={`${key}-${nestedKey}`}
                            className="d-flex justify-content-between ps-3"
                          >
                            <div className="darkgray-text">{nestedDisplayKey}</div>
                            <div className="fw-bold">{nestedDisplayValue}</div>
                          </div>
                        );
                      });
                    }

                    // THIRD: Handle other flat fields (strings, numbers, dates)
                    if (
                      key.toLowerCase().includes('date') ||
                      key.toLowerCase().includes('time')
                    ) {
                      displayValue = isNullOrEmpty(value)
                        ? 'N/A'
                        : new Date(value).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          });
                    } else if (isNullOrEmpty(value)) {
                      displayValue = 'N/A';
                    } else {
                      displayValue = value.toString();
                    }

                    return (
                      <div key={key} className="d-flex justify-content-between ps-3">
                        <div className="darkgray-text">{displayKey}</div>
                        <div className="fw-bold">{displayValue}</div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>

          <div className="border rounded p-3 bg-white mt-2">
            <div className="fw-bold">Overall Points Summary</div>

            <div className="d-flex justify-content-between">
              {React.Children.toArray(
                [
                  {
                    label: 'Current points',
                    value: data?.totalUnitsBalance || 0,
                    color: 'green',
                  },
                  {
                    label: 'Lifetime points',
                    value: data?.totalUnitsEarnedLifetime || 0,
                  },
                  {
                    label: 'Total Spent',
                    value: data?.totalSpent || 0,
                  },
                ].map((item, index) => (
                  <div key={index + '1'}>
                    <label className="darkgray-text">{item.label}</label>
                    <div className={`${item?.color ? 'fw-bold' : ''}`}>{item.value}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
        <div className="mt-4 bg-white p-3  rounded">
          <div className="d-flex">
            {customerCareTabsPermissions.map((eachTab, idx) => {
              return (
                <Link
                  key={idx}
                  to={`?tab=${eachTab}`}
                  className={`fake-tab  ${
                    tabSelection === eachTab ? 'thick-b-bottom' : 'normal-b-bottom'
                  }`}
                >
                  {eachTab}
                </Link>
              );
            })}
          </div>

          <div className="mt-2">
            {tabSelection === customerCareTabs.walletHistory && (
              <>
                <div className="pb-3 d-flex justify-content-between">
                  {permissions?.includes(UserPermissionNames.CAN_REWARD_USER) && (
                    <>
                      <Button
                        disabled={!data.id}
                        onClick={() => setOpenCreateWalletHistryModal(true)}
                      >
                        Rewards User
                      </Button>
                    </>
                  )}
                  {Array.isArray(walletHistoryData) && walletHistoryData.length > 0 && (
                    <Button
                      onClick={() =>
                        exportExcelSheet(
                          'Wallet_History-',
                          Array.isArray(walletHistoryData)
                            ? walletHistoryData
                            : [walletHistoryData],
                          [walletHistoryColumns.map(col => col.title)],
                          walletHistoryColumns
                        )
                      }
                      loading={exportLoading}
                      disabled={exportLoading}
                      type="primary"
                    >
                      Download CSV
                    </Button>
                  )}
                </div>

                <Table
                  loading={isLoading}
                  virtual
                  scroll={{ x: 500, y: 500 }}
                  rowKey="id"
                  columns={walletHistoryColumns}
                  dataSource={walletHistoryData}
                />
              </>
            )}
            {tabSelection === customerCareTabs.rewardHistory && (
              <>
                {hasPermissionToViewVoucherCode &&
                  Array.isArray(transformRewardHistory) &&
                  transformRewardHistory?.length > 0 && (
                    <div className="pb-3 d-flex justify-content-end">
                      <Button
                        onClick={() =>
                          exportExcelSheet(
                            'Reward_History-',
                            Array.isArray(transformRewardHistory)
                              ? transformRewardHistory
                              : [transformRewardHistory],
                            [rewardHistoryColumns.map(col => col.title)],
                            rewardHistoryColumns
                          )
                        }
                        loading={exportLoading}
                        disabled={exportLoading}
                        type="primary"
                      >
                        Download CSV
                      </Button>
                    </div>
                  )}

                <Table
                  loading={isLoading}
                  virtual
                  scroll={{ x: 500 }}
                  rowKey="id"
                  columns={rewardHistoryColumns}
                  dataSource={rewardHistoriesData}
                />
              </>
            )}
            {tabSelection === customerCareTabs.loyalty && (
              <div>
                <div className="border p-3 rounded bg-white">
                  <div className="fw-bold">Tier Details</div>

                  {userCurrentTier && (
                    <div className="border p-3 rounded bg-white">
                      <h6 className="fw-bold">{userCurrentTier.tier.name}</h6>
                      {userCurrentTier.createdAt && (
                        <div>
                          Since {renderHumanReadableDate(userCurrentTier.createdAt)}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 d-flex justify-content-end">
                  {Array.isArray(transformLoyalty) && transformLoyalty.length > 0 && (
                    <Button
                      onClick={() =>
                        exportExcelSheet(
                          'Loyalty-',
                          Array.isArray(transformLoyalty)
                            ? transformLoyalty
                            : [transformLoyalty],
                          [tierHistoryColumns.map(col => col.title)],
                          tierHistoryColumns
                        )
                      }
                      loading={exportLoading}
                      disabled={exportLoading}
                      type="primary"
                    >
                      Download CSV
                    </Button>
                  )}
                </div>

                <Table
                  loading={isLoading}
                  className="mt-3"
                  virtual
                  scroll={{ x: 2000, y: 500 }}
                  rowKey="id"
                  columns={tierHistoryColumns}
                  dataSource={tierHistoriesData}
                />
              </div>
            )}

            {tabSelection === customerCareTabs.transactionHistory && (
              <>
                {hasPermissionToViewVoucherCode &&
                  Array.isArray(transactionRowsData?.rows) &&
                  transactionRowsData?.rows?.length > 0 && (
                    <div className="pb-3 d-flex justify-content-end">
                      <Button
                        onClick={() =>
                          exportExcelSheet(
                            'Transaction_History-',
                            Array.isArray(transactionRowsData?.rows)
                              ? transactionRowsData?.rows
                              : [transactionRowsData?.rows],
                            [transactionHeadersWithoutAction.map(col => col.title)],
                            transactionHeadersWithoutAction
                          )
                        }
                        loading={exportLoading}
                        disabled={exportLoading}
                        type="primary"
                      >
                        Download CSV
                      </Button>
                    </div>
                  )}
                <Table
                  loading={isLoading}
                  virtual
                  scroll={{ x: 1000 }}
                  rowKey="id"
                  columns={transactionRowsData?.columns}
                  dataSource={transactionRowsData?.rows}
                />
                <OpenAIRemarkModal
                  isModalOpen={isModalOpen}
                  handleClose={handleClose}
                  selectedJson={selectedJson}
                />
              </>
            )}

            {tabSelection === customerCareTabs.scancodeHistory && (
              <>
                {scancodeHistory && scancodeHistory.length > 0 && (
                  <div className="pb-3 d-flex justify-content-end">
                    <Button
                      onClick={() => {
                        const dataForExport = scancodeHistory.map(item => ({
                          code: item.code,
                          scannedAt: renderHumanReadableDate(item.scannedAt),
                          rewardName: item.reward?.name || '',
                        }));

                        const csv = Papa.unparse(dataForExport);
                        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                        const link = document.createElement('a');
                        link.href = URL.createObjectURL(blob);
                        link.setAttribute(
                          'download',
                          `Scancode_History-${Date.now()}.csv`
                        );
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      }}
                      type="primary"
                    >
                      Download CSV
                    </Button>
                  </div>
                )}

                <Table
                  virtual
                  rowKey="id"
                  columns={scancodeColumns}
                  dataSource={scancodeHistory}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function EditStatusModal({ open, onCancel, onSubmit, user }) {
  const [form] = Form.useForm();

  const registerSource = user?.registerSource || {};

  const formatLabel = key => {
    return key
      .replace(/_/g, ' ')
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  };

  const renderRegisterSourceField = (key, value) => {
    if (key.toLowerCase().includes('date') || key.toLowerCase().includes('time')) {
      return null;
    }

    if (typeof value === 'boolean') {
      return (
        <div key={key}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '4px 0',
            }}
          >
            <span style={{ fontWeight: '500' }}>{formatLabel(key)}</span>
            <Form.Item name={key} valuePropName="checked" style={{ margin: 0 }}>
              <Switch checkedChildren="Yes" unCheckedChildren="No" />
            </Form.Item>
          </div>
        </div>
      );
    }

    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'object'
    ) {
      return (
        <Form.Item key={key} name={key} label={formatLabel(key)}>
          <Input />
        </Form.Item>
      );
    }

    return null;
  };

  const generateInitialValues = () => {
    const initialValues = {
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
    };

    Object.entries(registerSource).forEach(([key, value]) => {
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        return;
      }

      if (key.toLowerCase().includes('date') || key.toLowerCase().includes('time')) {
        return;
      }

      if (typeof value === 'boolean') {
        initialValues[key] = value;
      } else if (value !== null && value !== undefined && value !== '') {
        initialValues[key] = value;
      }
    });

    return initialValues;
  };

  const getEditableFields = () => {
    const editableFields = [];

    Object.entries(registerSource).forEach(([key, value]) => {
      // Skip nested objects completely
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        return;
      }

      // Skip date/time fields
      if (key.toLowerCase().includes('date') || key.toLowerCase().includes('time')) {
        return;
      }

      // Include boolean fields (including false)
      if (typeof value === 'boolean') {
        editableFields.push([key, value]);
        return;
      }

      editableFields.push([key, value]);
    });

    return editableFields;
  };

  const editableFields = getEditableFields();

  const handleFormSubmit = values => {
    onSubmit(values);
  };

  return (
    <Modal
      title="Edit Customer Details"
      open={open}
      onCancel={onCancel}
      width={600}
      centered
      footer={[
        <Button key="cancel" onClick={onCancel}>
          Cancel
        </Button>,
        <Popconfirm
          key="save"
          title="Save changes?"
          description="Updating will permanently overwrite the current details and the previous data cannot be restored."
          okText="Yes"
          cancelText="No"
          onConfirm={() => form.submit()}
        >
          <Button type="primary">Save Changes</Button>
        </Popconfirm>,
      ]}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFormSubmit}
        initialValues={generateInitialValues()}
        scrollToFirstError
      >
        {/* Basic User Information */}
        <div className="mb-4">
          <Form.Item
            name="name"
            label="Full Name"
            rules={[{ required: true, message: 'Please enter a name' }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="email"
            label="Email Address"
            rules={[{ type: 'email', message: 'Please enter a valid email address' }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="phone"
            label="Phone Number"
            rules={[
              { required: true, message: 'Please enter a phone number' },
              {
                pattern: /^60[0-9]{9,10}$/,
                message: 'Please enter a valid Malaysian phone number (60xxxxxxxxx)',
              },
            ]}
          >
            <Input maxLength={12} />
          </Form.Item>
        </div>

        {/* Register Source Information */}
        {editableFields.length > 0 && (
          <div className="mb-4">
            {editableFields
              .map(([key, value]) => renderRegisterSourceField(key, value))
              .filter(Boolean)}
          </div>
        )}
      </Form>
    </Modal>
  );
}

function EditUsedAtModal({ open, onCancel, onSubmit, user }) {
  const [form] = Form.useForm();

  const initialDate = user?.rewardInstance?.usedAt
    ? dayjs(user.rewardInstance.usedAt)
    : null;

  const handleSubmit = values => {
    const formattedValues = {
      ...values,
      usedDate: values.usedDate ? values.usedDate.toISOString() : null,
    };
    onSubmit(formattedValues);
  };
  return (
    <Modal
      title="Edit Used Date"
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText="Save"
      cancelText="Cancel"
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{
          usedDate: initialDate,
        }}
      >
        <Form.Item
          name="usedDate"
          label="Used Date & Time"
          rules={[{ required: true, message: 'Please select a date and time' }]}
        >
          <DatePicker
            showTime
            format="MMM DD, YYYY, hh:mm A"
            placeholder="Select date and time"
            style={{ width: '100%' }}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
