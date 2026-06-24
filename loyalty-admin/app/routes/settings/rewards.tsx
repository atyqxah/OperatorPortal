import { useEffect, useMemo, useState } from 'react';

import { DownloadOutlined, LoadingOutlined, SearchOutlined } from '@ant-design/icons';
import { CampaignType, StatusReward, VoucherType } from '@prisma/client';
import {
  useActionData,
  useLoaderData,
  useNavigate,
  useOutletContext,
  useSubmit,
} from '@remix-run/react';
import { Button, Input, Modal, Select, Spin, Table, Tag, message } from 'antd';
import moment from 'moment';

import { getSession } from '../../session';
import { getSignedUrl } from '../../utils/aws';
import { prismaByCompany } from '../../utils/db.server';
import type { OutletContext, TableColumnType } from '../../utils/helpers';
import { excelExport, filterByValue } from '../../utils/helpers';
import { logActivity } from '../../utils/userActivity';

const { UserPermissionNames } = require('../../consts/permissions');

// Define TypeScript interfaces for the data structure
// interface RewardInstance {
//   status: StatusReward;
//   usedAt?: Date;
//   value: string;
//   voucherValue?: number;
// }

interface TransformedRewardInstance {
  status: StatusReward;
  usedAt?: Date;
  value: string;
  voucherValue?: number;
}

interface Reward {
  id: string;
  name: string;
  shortCode: string;
  description: string;
  imageUrl: string;
  type: string;
  voucherType: VoucherType;
  rewardValue: number;
  category: string | string[];
  isActive: boolean;
  companyId: string;
  qtyMax: number;
  createdAt: Date;
  updatedAt: Date;
  rewardInstances: {
    status: StatusReward;
    value: string;
  }[];
}

interface RewardWithSignedUrl extends Omit<Reward, 'createdAt' | 'updatedAt'> {
  image?: string;
  totalVouchers: number;
  totalPlaceholderVouchers: number;
  totalActualVouchers: number;
  totalReservedVouchers: number;
  totalReservedPlaceholderVouchers: number;
  totalActualReservedVouchers: number;
  totalUsedVouchers: number;
  totalUsedPlaceholderVouchers: number;
  totalActualUsedVouchers: number;
  totalRemainingVouchers: number;
  totalPlaceholderRemainingVouchers: number;
  totalActualRemainingVouchers: number;
  totalRetrievedVouchers: number;
  campaignNamesList: string;
  category: string | string[];
  createdAt: string | Date;
  updatedAt: string | Date | null;
}

interface LoaderData {
  success: boolean;
  rewards: RewardWithSignedUrl[];
  companyId: string;
  error?: string;
  loader: boolean;
}

interface ActionData {
  success: boolean;
  data?: TransformedRewardInstance[];
  error?: string;
}

interface FilterOption {
  key: string;
  label: string;
  value?: string;
}

interface TableData {
  rows: RewardWithSignedUrl[];
  columns: TableColumnType[];
}

interface Campaign {
  rewardOptionIds: string[];
  rewardId: string | null;
  name: string | null;
}

export const loader = async ({ request }: { request: Request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  try {
    if (!companyId) throw new Response('Invalid Company ID', { status: 401 });
    const allRewards = await prismaByCompany(companyId).reward.findMany({
      where: {
        companyId,
        deletedAt: null
      },
      select: {
        id: true,
        name: true,
        shortCode: true,
        description: true,
        imageUrl: true,
        type: true,
        voucherType: true,
        rewardValue: true,
        category: true,
        isActive: true,
        companyId: true,
        qtyMax: true,
        createdAt: true,
        updatedAt: true,
        rewardInstances: {
          where:{
            deletedAt: null
          },
          select: {
            status: true,
            value: true,
            isActive: true,
            deletedAt: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const campaigns = await prismaByCompany(companyId).campaign.findMany({
      where: {
        companyId,
        rewardId: { not: null },
        type: {
          not: { in: [CampaignType.WRAPPER, CampaignType.MISSION] },
        },
      },
      select: {
        name: true,
        rewardId: true,
        rewardOptionIds: true,
      },
    });

    const getCampaignNames = (rewardId: string): string =>
      campaigns
        .filter(
          (campaign: Campaign) =>
            campaign.rewardOptionIds?.includes(rewardId) || campaign.rewardId === rewardId
        )
        .map((campaign: Campaign) => campaign.name)
        .join(',\n') || '-';

    const countAllStatus = (
      instances: { status: StatusReward; value: string }[],
      status: StatusReward
    ): number => instances.filter(each => each.status === status).length;

    const countStatusPlaceholder = (
      instances: { status: StatusReward; value: string }[],
      status?: StatusReward
    ): number =>
      instances.filter(each => {
        if (status) {
          return each.status === status && each.value?.toLowerCase() === 'placeholder';
        } else {
          return each.value?.toLowerCase() === 'placeholder';
        }
      }).length;

    const rewardsWithSignedUrl = await Promise.all(
      allRewards
        .filter(({ voucherType }) => voucherType !== VoucherType.STATIC)
        .map(async reward => {
          const { id, name, rewardInstances, imageUrl } = reward;

          const activeInstances = rewardInstances.filter(
            instance => instance.isActive === true
          );

          const totalVouchers = rewardInstances.length;
          const totalActiveVouchers = activeInstances.length;
          const totalPlaceholderVouchers = countStatusPlaceholder(activeInstances);

          const totalReservedVouchers = countAllStatus(
            activeInstances,
            StatusReward.RESERVED
          );
          const totalReservedPlaceholderVouchers = countStatusPlaceholder(
            activeInstances,
            StatusReward.RESERVED
          );

          const totalUsedVouchers = countAllStatus(
            activeInstances,
            StatusReward.REWARDED
          );
          const totalUsedPlaceholderVouchers = countStatusPlaceholder(
            activeInstances,
            StatusReward.REWARDED
          );

          const totalRemainingVouchers = countAllStatus(
            activeInstances,
            StatusReward.AVAILABLE
          );

          const totalPlaceholderRemainingVouchers = countStatusPlaceholder(
            activeInstances,
            StatusReward.AVAILABLE
          );

          const totalRetrievedVouchers = countAllStatus(
            rewardInstances,
            StatusReward.RETRIEVED
          );

          const rewardData = {
            ...reward,
            type: name,
            image: '',
            rewardValue: Number(reward.rewardValue),
            createdAt: reward.createdAt && moment(reward.createdAt).format('DD-MM-YYYY'),
            updatedAt: reward.updatedAt && moment(reward.updatedAt).format('DD-MM-YYYY'),
            totalVouchers,
            totalPlaceholderVouchers,
            totalActualVouchers: totalActiveVouchers - totalPlaceholderVouchers,
            totalReservedVouchers,
            totalReservedPlaceholderVouchers,
            totalActualReservedVouchers:
              totalReservedVouchers - totalReservedPlaceholderVouchers,
            totalUsedVouchers,
            totalUsedPlaceholderVouchers,
            totalActualUsedVouchers: totalUsedVouchers - totalUsedPlaceholderVouchers,
            totalRemainingVouchers,
            totalPlaceholderRemainingVouchers,
            totalActualRemainingVouchers:
              totalRemainingVouchers - totalPlaceholderRemainingVouchers,
            totalRetrievedVouchers,
            campaignNamesList: getCampaignNames(id),
            category: reward.category,
          };

          rewardData.image =
            !imageUrl || imageUrl.includes('http')
              ? imageUrl || ''
              : (await getSignedUrl(imageUrl))?.toString() || '';

          return rewardData;
        })
    );

    return {
      success: true,
      rewards: rewardsWithSignedUrl as RewardWithSignedUrl[],
      companyId: companyId,
      loader: false,
    };
  } catch (error) {
    console.error('error', error);
    return {
      success: false,
      rewards: [],
      companyId: companyId,
      error: 'Internal Server Error',
      loader: false,
    } as LoaderData;
  }
};

export const action = async ({ request }: { request: Request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  switch (request.method) {
    case 'POST': {
      const body = await request.json();

      if (!body.rewardId) {
        return {
          success: false,
          data: undefined,
          error: 'Internal Server Error',
        } as ActionData;
      }
      try {
        if (!companyId) throw new Response('Invalid Company ID', { status: 401 });
        const rewardInstances = await prismaByCompany(companyId).rewardInstance.findMany({
          where: {
            rewardId: body.rewardId,
            companyId,
          },
          select: {
            status: true,
            usedAt: true,
            value: true,
          },
        });
        const transformedRewardInstances = rewardInstances.map(instance => {
          const [voucherCode, voucherValueStr] = instance.value.split(',');
          const voucherValue = parseInt(voucherValueStr, 10);

          return {
            status: instance.status,
            usedAt: instance.usedAt,
            value: voucherCode.trim(),
            voucherValue: voucherValue,
          };
        });

        return {
          success: true,
          data: transformedRewardInstances,
        } as ActionData;
      } catch (error) {
        return {
          success: false,
          data: undefined,
          error: 'Internal Server Error',
        } as ActionData;
      }
    }
    default:
      return {
        success: false,
        data: undefined,
        error: 'Method not supported',
      } as ActionData;
  }
};

function RewardsManagement() {
  const navigate = useNavigate();
  const loaderData = useLoaderData<LoaderData>();
  const actionData = useActionData<ActionData>();
  const submit = useSubmit();
  const { permissions } = useOutletContext<OutletContext>();
  const [status, setStatus] = useState<string>('all');
  const [viewList, setViewList] = useState<TransformedRewardInstance[]>([]);
  const [viewModal, setViewModal] = useState<boolean>(false);
  const [searchText, setSearchText] = useState<string>('');
  const [initialRowsData, setInitialRowsData] = useState<RewardWithSignedUrl[]>([]);
  const [excelHeaders, setExcelHeaders] = useState<string[][]>([]);
  const [hasPermissionToViewVoucherCode, setHasPermissionToViewVoucherCode] =
    useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [voucherType, setVoucherType] = useState<string>('all');

  const reportHeaderColumns: TableColumnType[] = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Campaigns Name List',
      dataIndex: 'campaignNamesList',
      key: 'campaignNamesList',
      render: text => <div className="scrollable-cell">{text}</div>,
    },
    {
      title: 'Short Code',
      dataIndex: 'shortCode',
      key: 'shortCode',
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
    },
    {
      title: 'Voucher Type',
      dataIndex: 'voucherType',
      key: 'voucherType',
    },
    {
      title: 'Reward Value',
      dataIndex: 'rewardValue',
      key: 'rewardValue',
    },
    {
      title: 'Allocation',
      dataIndex: 'qtyMax',
      key: 'qtyMax',
    },
    {
      title: 'Overall Vouchers',
      dataIndex: 'overallVouchers',
      key: 'overallVouchers',
      children: [
        {
          title: 'Total',
          dataIndex: 'totalVouchers',
          key: 'totalVouchers',
        },
        {
          title: 'Reserved',
          dataIndex: 'totalReservedVouchers',
          key: 'totalReservedVouchers',
        },
        {
          title: 'Placeholder',
          dataIndex: 'totalPlaceholderVouchers',
          key: 'totalPlaceholderVouchers',
        },
        {
          title: 'Used',
          dataIndex: 'totalUsedVouchers',
          key: 'totalUsedVouchers',
        },
        {
          title: 'Remaining',
          dataIndex: 'totalRemainingVouchers',
          key: 'totalRemainingVouchers',
        },
        {
          title: 'Retrieved',
          dataIndex: 'totalRetrievedVouchers',
          key: 'totalRetrievedVouchers',
        },
      ],
    },
    {
      title: 'Real Vouchers',
      dataIndex: 'realVouchers',
      key: 'realVouchers',
      children: [
        {
          title: 'Total',
          dataIndex: 'totalActualVouchers',
          key: 'totalActualVouchers',
        },
        {
          title: 'Reserved',
          dataIndex: 'totalActualReservedVouchers',
          key: 'totalActualReservedVouchers',
        },
        {
          title: 'Used',
          dataIndex: 'totalActualUsedVouchers',
          key: 'totalActualUsedVouchers',
        },
        {
          title: 'Remaining',
          dataIndex: 'totalActualRemainingVouchers',
          key: 'totalActualRemainingVouchers',
        },
      ],
    },
    {
      title: 'Placeholder Vouchers',
      dataIndex: 'placeholderVouchers',
      key: 'placeholderVouchers',
      children: [
        {
          title: 'Total',
          dataIndex: 'totalPlaceholderVouchers',
          key: 'totalPlaceholderVouchers',
        },
        {
          title: 'Reserved',
          dataIndex: 'totalReservedPlaceholderVouchers',
          key: 'totalReservedPlaceholderVouchers',
        },
        {
          title: 'Used',
          dataIndex: 'totalUsedPlaceholderVouchers',
          key: 'totalUsedPlaceholderVouchers',
        },
        {
          title: 'Remaining',
          dataIndex: 'totalPlaceholderRemainingVouchers',
          key: 'totalPlaceholderRemainingVouchers',
        },
      ],
    },
    {
      title: 'Active',
      dataIndex: 'isActive',
      key: 'isActive',
      render: i => {
        return i ? <Tag color="green">Active</Tag> : <Tag color="red">Inactive</Tag>;
      },
    },
    {
      title: 'Image',
      dataIndex: 'image',
      key: 'image',
      render: i => <img src={i} alt="" style={{ width: '5vw' }} />,
    },
    {
      title: 'Created On',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: date => moment(date).format('DD-MM-YYYY'),
    },
    {
      title: 'Updated On',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: date => moment(date).format('DD-MM-YYYY'),
    },
    {
      title: 'Actions',
      dataIndex: 'id',
      key: 'id',
      render: id => (
        <div key={id}>
          <Tag
            style={{ cursor: 'pointer' }}
            onClick={() =>
              submit({ rewardId: id }, { method: 'post', encType: 'application/json' })
            }
            color="blue"
          >
            View Instances
          </Tag>
          <Tag
            className="mt-2"
            style={{ cursor: 'pointer' }}
            onClick={() => navigate(`/reward/instance/add?id=${id}`)}
            color="green"
          >
            Add New Instance
          </Tag>
          <Tag
            className="mt-2"
            style={{ cursor: 'pointer' }}
            onClick={() => navigate(`/reward/edit?id=${id}`)}
            color="grey"
          >
            Edit Reward
          </Tag>
          <Tag
            className="mt-2"
            style={{ cursor: 'pointer' }}
            onClick={() => navigate(`/reward/update/unused/voucher?id=${id}`)}
            color="yellow"
          >
            Update Unused Voucher
          </Tag>
        </div>
      ),
    },
  ];

  useEffect(() => {
    setLoading(loaderData.loader);
  }, [loaderData.loader]);

  useEffect(() => {
    if (permissions && permissions.length) {
      const checkPermissionToViewVoucherCode = permissions.includes(
        UserPermissionNames.CAN_VIEW_VOUCHER_CODE
      );

      setHasPermissionToViewVoucherCode(checkPermissionToViewVoucherCode);
    }
  }, [permissions]);

  const columnsView: TableColumnType[] = [
    {
      title: 'Voucher Code',
      dataIndex: 'value',
      key: 'value',
      render: code => {
        if (!code) return null;
        return hasPermissionToViewVoucherCode ? code : `${code.substring(0, 4)}*****`;
      },
    },
    {
      title: 'Voucher Value',
      dataIndex: 'voucherValue',
      key: 'voucherValue',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
    },
    {
      title: 'Used On',
      dataIndex: 'usedAt',
      key: 'usedAt',
      render: date => {
        return date ? moment(date).format('DD-MM-YYYY HH:mm') : null;
      },
    },
  ];

  const [rowsData, setRowsData] = useState<TableData>({
    rows: [],
    columns: reportHeaderColumns,
  });

  useEffect(() => {
    if (!actionData) return;
    if (actionData.error) {
      message.error(actionData.error);
    }

    if (actionData.data) {
      const transformedData = actionData.data.map(item => ({
        ...item,
        usedAt: item.usedAt ? new Date(item.usedAt) : undefined,
      }));
      setViewList(transformedData);
      setViewModal(true);
    }
  }, [actionData]);

  useEffect(() => {
    if (!loaderData) return;
    if (loaderData.error) {
      message.error(loaderData.error);
    }

    const headerArr: string[] = [];
    reportHeaderColumns.forEach(head => {
      if (head.dataIndex === 'id' || head.dataIndex === 'image') return;
      headerArr.push(head.title);
    });
    setExcelHeaders([headerArr]);

    const transformedRewards =
      loaderData?.rewards.map(reward => ({
        ...reward,
        createdAt: reward.createdAt ? new Date(reward.createdAt) : new Date(),
        updatedAt: reward.updatedAt ? new Date(reward.updatedAt) : new Date(),
      })) || [];

    setRowsData({
      rows: transformedRewards,
      columns: reportHeaderColumns,
    });
    setInitialRowsData(transformedRewards);
  }, [loaderData]);

  const onSearch = (): void => {
    if (!searchText) return;
  };

  function searchBarOnChange(value: string): void {
    setSearchText(value);

    if (!value) {
      setSearchText('');
      const newTableData = { ...rowsData };
      newTableData.rows = initialRowsData;
      setRowsData(newTableData);
    } else {
      const filteredData = filterByValue(initialRowsData, value);

      if (filteredData.length) {
        const newTableData = { ...rowsData };
        newTableData.rows = filteredData;
        setRowsData(newTableData);
      } else {
        const newTableData = { ...rowsData };
        newTableData.rows = [];
        setRowsData(newTableData);
      }
    }
  }

  const exportExcelSheet = (): void => {
    excelExport(
      'rewards-management',
      rowsData.rows,
      excelHeaders,
      reportHeaderColumns.filter(
        each => each.dataIndex !== 'id' && each.dataIndex !== 'image'
      )
    );
    const activityMessage = `Downloaded Rewards Management Report.`;
    logActivity(activityMessage);
  };

  useEffect(() => {
    const url = new URL(window.location.href);
    const statusParam = url.searchParams.get('status');
    if (statusParam) {
      setStatus(statusParam);
    }

    const voucherTypeParam = url.searchParams.get('voucherType');
    if (voucherTypeParam) {
      setVoucherType(voucherTypeParam);
    }
  }, []);

  const filteredRows = useMemo(() => {
    return rowsData.rows.filter(row => {
      const matchStatus =
        status === 'all' ||
        (status === 'active' && row.isActive === true) ||
        (status === 'inactive' && row.isActive === false);

      const matchVoucherType = voucherType === 'all' || row.voucherType === voucherType;

      return matchStatus && matchVoucherType;
    });
  }, [rowsData, status, voucherType]);

  const getDefaultSelectRewardStatus = (): string => {
    if (status === 'all') return '1';
    if (status === 'active') return '2';
    if (status === 'inactive') return '3';
    return '1';
  };

  const filterStatusRewards: FilterOption[] = [
    { key: '1', label: 'All' },
    { key: '2', label: 'Active' },
    { key: '3', label: 'Inactive' },
  ];

  const onChangeFilterRewards = (value: string): void => {
    let filterStatus = 'all';
    if (value === '2') {
      filterStatus = 'active';
    } else if (value === '3') {
      filterStatus = 'inactive';
    }
    setStatus(filterStatus);
    navigate(`/settings/rewards?status=${filterStatus}`);
  };

  // Dynamically generate voucherTypes from VoucherType enum and add 'All' as the first item
  const voucherTypes: FilterOption[] = [
    { key: '1', label: 'All', value: 'all' },
    ...Object.entries(VoucherType).map(([key, value], index) => ({
      key: (index + 2).toString(),
      label: key.replace(/_/g, ' '), // Optional: Replace underscores with spaces in labels
      value: value,
    })),
  ];

  const getDefaultSelectVoucherType = (): string => {
    if (voucherType === 'all') return '1';

    const voucherTypeMap = Object.fromEntries(
      voucherTypes.slice(1).map(({ value, key }) => [value, key])
    );

    return voucherTypeMap[voucherType] || '1';
  };

  const filterVoucherTypeRewards: FilterOption[] = voucherTypes.map(({ key, label }) => ({
    key,
    label,
  }));

  const valueToVoucherTypeMap = Object.fromEntries(
    voucherTypes.slice(1).map(({ key, value }) => [key, value as string])
  );

  const onChangeFilterVoucherType = (value: string): void => {
    const filterVoucherType = valueToVoucherTypeMap[value] || 'all';
    setVoucherType(filterVoucherType);
    navigate(`/settings/rewards?voucherType=${filterVoucherType}`);
  };

  return (
    <>
      {loading ? (
        <div className="loader-container">
          <Spin indicator={<LoadingOutlined spin />} size="large" />
          <span>Loading...</span>
        </div>
      ) : (
        <div className="pt-3 pb-4 mx-5">
          <h4 className="mb-3">Rewards Management</h4>
          <div className="d-flex gap-3">
            <div className="flex-column">
              <label>Filter by Reward Status</label>
              <Select
                defaultValue={getDefaultSelectRewardStatus()}
                className="width-200"
                onChange={onChangeFilterRewards}
                options={filterStatusRewards.map(({ key, label }) => ({
                  label: label,
                  value: key,
                }))}
              />
            </div>
            <div className="flex-column">
              <label>Filter by Voucher Type</label>
              <Select
                defaultValue={getDefaultSelectVoucherType()}
                className="width-200"
                onChange={onChangeFilterVoucherType}
                options={filterVoucherTypeRewards.map(({ key, label }) => ({
                  label: label,
                  value: key,
                }))}
              />
            </div>
          </div>
          <div className="d-flex justify-content-between mt-3">
            <Input
              prefix={<SearchOutlined />}
              style={{
                width: 200,
              }}
              placeholder="Search"
              value={searchText}
              onChange={e => searchBarOnChange(e.target.value)}
              onPressEnter={onSearch}
            />
            <Button
              className="me-2"
              type="primary"
              onClick={() => navigate('/reward/add')}
            >
              Add New Reward
            </Button>
          </div>

          <Table
            className="mt-2"
            loading={loading}
            columns={rowsData.columns}
            dataSource={
              filteredRows
                ? filteredRows.map((el, idx) => ({
                    key: idx,
                    ...el,
                  }))
                : []
            }
            scroll={{ x: 500 }}
            bordered
          />

          <Modal
            title={<>View Reward Instance Details</>}
            open={viewModal}
            closable={true}
            footer={null}
            onCancel={() => setViewModal(false)}
          >
            <Table
              className="management-table"
              columns={columnsView}
              dataSource={viewList}
            />
          </Modal>

          <div className="d-flex justify-content-end">
            <Button
              icon={<DownloadOutlined />}
              className="ms-2"
              type="primary"
              onClick={() => exportExcelSheet()}
            >
              Download Excel
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

export default RewardsManagement;
