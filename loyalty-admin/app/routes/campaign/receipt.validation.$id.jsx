import { useEffect, useState } from 'react';

import {
  EditOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { StatusActive, Statuses } from '@prisma/client';
import { json } from '@remix-run/node';
import { useLoaderData, useOutletContext } from '@remix-run/react';
import { Button, DatePicker, Input, Select, Table, Tooltip, message } from 'antd';
import moment from 'moment';
import { UserPermissionNames } from '~/consts/permissions';

import OpenAIRemarkModal from '../../components/OpenAIRemarkModal';
import ReceiptModalComponent from '../../components/ReceiptModalComponent';
import VoucherSummaryComponent from '../../components/VoucherSummaryComponent';
import { getCampaignEntries } from '../../controller/receipt/index';
import { getRetailers } from '../../controller/retialer';
import { getVoucherSummaryByCompany } from '../../controller/reward';
import ApiService from '../../services/ApiService';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import {
  excelExport,
  filterByValue,
  receiptStatus,
  receiptsSummaryHeaders,
  sorterFunc,
  transactionHeaders,
} from '../../utils/helpers';
import { logActivity } from '../../utils/userActivity';

const { RangePicker } = DatePicker;

export const renderReceiptsData = (campaignEntries, rewardLists) => {
  if (!campaignEntries.campaignEntries.length) return [];

  // Pre-create reward lookup map for O(1) access instead of filter() calls
  const rewardMap = new Map();
  rewardLists.forEach(reward => {
    rewardMap.set(reward.id, reward);
  });

  const allDataReceipts = [];

  // Use for...of instead of forEach for better performance
  for (const campaignEntry of campaignEntries.campaignEntries) {
    const companyUser = campaignEntry?.companyUser;

    // Optimize reward lookup - only process if needed
    let rewards = null;
    let rewardObject = null;

    if (campaignEntry.rewardsInstance?.length > 0) {
      rewards = campaignEntry.rewardsInstance[0];
      rewardObject = rewards;
    } else if (campaignEntry.selectedRewardIds?.length > 0) {
      // Use Map lookup instead of filter
      const firstValidRewardId = campaignEntry.selectedRewardIds.find(id =>
        rewardMap.has(id)
      );
      rewards = firstValidRewardId ? rewardMap.get(firstValidRewardId) : '';
      rewardObject = rewards;
    }

    // Cache commonly used values
    const retailer = campaignEntry.retailer;
    const channel = companyUser?.registerSource?.channel || retailer?.channel;
    const uploadDate = campaignEntry.createdAt
      ? moment(campaignEntry.createdAt).format('DD/MM/YYYY')
      : '';
    const approvedAt = campaignEntry.approvedAt
      ? moment(campaignEntry.approvedAt).format('DD/MM/YYYY')
      : '';

    // Find reward instance once if needed
    let rewardInstance = null;
    if (campaignEntry.rewardInstanceIds?.length && rewardObject?.rewardInstances) {
      rewardInstance = rewardObject.rewardInstances.find(instance =>
        campaignEntry.rewardInstanceIds.includes(instance.id)
      );
    }

    // Process receipts with minimal object creation
    if (campaignEntry.receipts?.length) {
      for (const receipt of campaignEntry.receipts) {
        // Only create receipt object with essential fields
        const receiptData = {
          id: receipt.id,
          name: companyUser?.name || '',
          phone: companyUser?.phone || '',
          userStatus: companyUser?.status || '',
          channel,
          storeType: retailer?.storeType || '',
          storeCode: retailer?.storeCode || '',
          storeName: retailer?.name || '',
          state: retailer?.state || '',
          receiptDate: receipt.receiptDate
            ? moment(receipt.receiptDate).format('DD/MM/YYYY')
            : '',
          uploadDate,
          approvedAt,
          invoiceNo: receipt.invoiceNo,
          imageUrl: receipt.imageKey,
          fullImageUrl: '',
          totalReceiptAmount: campaignEntry.totalReceiptAmount
            ? Number(campaignEntry.totalReceiptAmount).toFixed(2)
            : '',
          // Optimize items processing
          items: receipt.items?.length
            ? receipt.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
            : 0,
          skuDataList: receipt.items || [],
          voucherAmount: rewards?.name || '',
          voucherType: rewards?.voucherType || '',
          remark: receipt.remark,
          reason: receipt.reason,
          status: receipt.status,
          campaignEntryId: receipt.campaignEntryId,
          companyId: receipt.companyId,
          retailerId: campaignEntry.retailerId,
          amount: receipt.amount,
          campaignId: receipt.campaignId,
          comUserId: receipt.comUserId,
          voucherCode: rewardInstance?.status === 'REWARDED' ? rewardInstance.value : '',
          channelNames: campaignEntry.channels || [],
          type: rewards?.type || '',
          // Only include additionalData if it exists and is small
          additionalData: receipt.additionalData,
        };

        allDataReceipts.push(receiptData);
      }
    }
  }

  return allDataReceipts;
};

export const loader = async ({ params, request }) => {
  // 395e0359-89a1-46d4-a7e5-3c0ee40b567f company id
  // 94401e7d-ee55-4494-bde7-20b549dae2e1 user id
  const { id } = params;
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const validatorId = session.get('adminUserId');
  if (!companyId) {
    return { logout: true };
  }

  if (id && id.length > 30) {
    const campaignEntries = await getCampaignEntries({
      companyId: companyId,
      campaignId: id,
      status: Statuses.PENDING,
    });

    let retailers = [];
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
      const projectIdExist = await prismaByCompany(companyId).campaign.findUnique({
        where: {
          id: id,
        },
        select: {
          projectId: true,
        },
      });

      if (projectIdExist?.projectId) {
        const projectRetailerExist = await prismaByCompany(
          companyId
        ).projectRetailers.findMany({
          where: {
            projectId: projectIdExist.projectId,
            deletedAt: null,
          },
        });

        if (projectRetailerExist && projectRetailerExist?.length > 0) {
          const retailerIds = projectRetailerExist.map(item => item.retailerId);
          retailers = await prismaByCompany(companyId).retailer.findMany({
            where: {
              id: {
                in: retailerIds,
              },
            },
          });
        } else {
          const retailersByCampaignId = await getRetailers({
            companyId: companyId,
            queryParam: {
              campaignId: id,
              status: StatusActive.ACTIVE,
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
                status: StatusActive.ACTIVE,
              },
              filterQuery: { ...queryRetailer },
            });
          }
        }
      } else {
        const retailersByCampaignId = await getRetailers({
          companyId: companyId,
          queryParam: {
            campaignId: id,
            status: StatusActive.ACTIVE,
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
              status: StatusActive.ACTIVE,
            },
            filterQuery: { ...queryRetailer },
          });
        }
      }
    }

    const { allRewards, rewardInfo } = await getVoucherSummaryByCompany({
      companyId: companyId,
      campaignId: id,
    });

    const allDataReceipts = renderReceiptsData(campaignEntries, allRewards);

    return json({
      campaignEntriesRes: allDataReceipts,
      campaignDataRes: campaignEntries.campaignData,
      skuDataRes: campaignEntries.skuData,
      retailers,
      companyId: companyId,
      validatorId: validatorId,
      voucherSummary: rewardInfo,
      campaignId: id,
      loader: false,
      allData: campaignEntries.campaignEntries,
      allRewards: allRewards,
      totalCounts: campaignEntries.totalCounts,
    });
  }
  return { data: null };
};

export default function CampaignValidation() {
  const {
    campaignEntriesRes,
    campaignDataRes,
    skuDataRes,
    error,
    retailers,
    companyId,
    validatorId,
    voucherSummary,
    loader,
    allRewards,
    totalCounts,
  } = useLoaderData();
  const { permissions } = useOutletContext();
  const [campaignData, setCampaignData] = useState(campaignDataRes);
  const [campaignEntries, setCampaignEntries] = useState(campaignEntriesRes);
  const [skuData, setSkuData] = useState(skuDataRes);
  const [searchText, setSearchText] = useState('');
  const [initialRowsData, setInitialRowsData] = useState([]);

  const [currentReceipt, setCurrentReceipt] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startDateApprove, setStartDateApprove] = useState('');
  const [endDateApprove, setEndDateApprove] = useState('');
  const [loading, setLoading] = useState(true);
  const [exportLoading, setExportLoading] = useState(false);
  const [excelHeaders, setExcelHeaders] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedJson, setSelectedJson] = useState(null);

  const canViewVoucherSummary = permissions?.includes(
    UserPermissionNames.CAN_VIEW_VOUCHER_SUMMARY
  );

  const getPermissionBasedStatus = () => {
    const permissionStatusMap = {
      [UserPermissionNames.CAN_VIEW_ONLY_VALIDATION_ISSUE]: Statuses.IN_REVIEW,
      [UserPermissionNames.CAN_VIEW_ONLY_VALIDATION_APPROVED]: Statuses.COMPLETED,
      [UserPermissionNames.CAN_VIEW_ONLY_VALIDATION_PENDING]: Statuses.PENDING,
      [UserPermissionNames.CAN_VIEW_ONLY_VALIDATION_REJECTED]: Statuses.CANCELLED,
    };

    // Find the first matching permission and return its corresponding status
    for (const [permission, status] of Object.entries(permissionStatusMap)) {
      if (permissions?.includes(permission)) {
        return {
          status,
          permission,
          isRestricted: true,
        };
      }
    }

    // Default: no restrictions, show all statuses
    return {
      status: Statuses.PENDING,
      permission: null,
      isRestricted: false,
    };
  };

  const permissionConfig = getPermissionBasedStatus();
  const [status, setStatus] = useState(permissionConfig.status);

  const getAvailableStatuses = () => {
    if (permissionConfig.isRestricted) {
      // User has a restricted permission - only show their allowed status
      return receiptStatus.filter(
        statusOption => statusOption.value === permissionConfig.status
      );
    }

    // User has full access - show all statuses
    return receiptStatus;
  };

  const availableStatuses = getAvailableStatuses();

  // Handle permission changes dynamically
  useEffect(() => {
    const newPermissionConfig = getPermissionBasedStatus();
    if (newPermissionConfig.isRestricted) {
      setStatus(newPermissionConfig.status);
    }
  }, [permissions]);

  const handleViewAdditional = ({ additionalData, remark }) => {
    setSelectedJson({
      remark,
      additionalData,
    });
    setIsModalOpen(true);
  };

  const [rowsData, setRowsData] = useState({
    rows: [],
    columns: transactionHeaders({ onViewAdditional: handleViewAdditional }),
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
    setCurrentIndex(idx);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    setSelectedJson(null);
  };

  useEffect(() => {
    setLoading(loader);
  }, [loader]);

  useEffect(() => {
    if (error) {
      message.error(error);
    }
  }, [error]);

  useEffect(() => {
    const headerArr = [];
    const columnsToExcludeFromSorting = ['additionalData', 'action', 'skuDataList'];
    const addSorter = transactionHeaders({ onViewAdditional: handleViewAdditional }).map(
      head => {
        if (columnsToExcludeFromSorting.includes(head.dataIndex)) {
          return head;
        }
        headerArr.push(head.title);

        return {
          ...head,
          sorter: (a, b) => sorterFunc(a, b, head),
        };
      }
    );
    setExcelHeaders([headerArr]);

    if (campaignEntries?.length) {
      const allReceipts = campaignEntries.map((campaignEntry, idx) => {
        return {
          ...campaignEntry,
          action: (
            <>
              {campaignEntry.userStatus != StatusActive.ACTIVE ? (
                <> Account {campaignEntry.userStatus} </>
              ) : (
                <div
                  className="cursor-pointer"
                  onClick={() => {
                    getReport(campaignEntry, idx);
                    // scroll to top
                    window.scrollTo(0, 0, 'smooth');
                  }}
                >
                  <EditOutlined />
                </div>
              )}
            </>
          ),
        };
      });

      setRowsData({ rows: allReceipts, columns: addSorter });
      setInitialRowsData(allReceipts);
    } else {
      setRowsData({ rows: [], columns: addSorter });
      setInitialRowsData([]);
    }
  }, [campaignEntries]);

  const onRangeChange = (datesData, dateStrings) => {
    if (datesData) {
      setStartDate(datesData[0]);
      setEndDate(datesData[1]);
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  const onRangeApprove = (datesData, dateStrings) => {
    if (datesData) {
      setStartDateApprove(datesData[0]);
      setEndDateApprove(datesData[1]);
    } else {
      setStartDateApprove('');
      setEndDateApprove('');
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

  function validateNow() {
    if (rowsData.rows.length) {
      const dataRows = rowsData.rows;
      const filteredRows = dataRows.filter(arr => arr.id !== currentReceipt.id);
      let newTableData = { ...rowsData };
      newTableData.rows = filteredRows;
      setRowsData(newTableData);
      setInitialRowsData(filteredRows); // keep initialRowsData in sync
      // Adjust currentIndex and currentReceipt
      if (filteredRows.length === 0) {
        setCurrentReceipt(null);
        setCurrentIndex(0);
      } else if (currentIndex >= filteredRows.length) {
        setCurrentIndex(filteredRows.length - 1);
        getReceiptImage(filteredRows[filteredRows.length - 1]);
      } else {
        getReceiptImage(filteredRows[currentIndex]);
      }
    }
  }

  function nextSlide() {
    // Use rowsData.rows for navigation, not initialRowsData
    const rows = rowsData.rows;
    if (currentIndex + 1 < rows.length) {
      const increment = currentIndex + 1;
      getReceiptImage(rows[increment]);
      setCurrentIndex(increment);
    }
  }

  const previousSlide = () => {
    if (currentIndex > 0) {
      const decrement = currentIndex - 1;
      getReceiptImage(initialRowsData[decrement]);
      setCurrentIndex(decrement);
    }
  };

  useEffect(() => {
    const allDatesCleared =
      !startDate && !endDate && !startDateApprove && !endDateApprove;

    if (allDatesCleared) {
      queryDataWithFilter();
    }
  }, [startDate, endDate, startDateApprove, endDateApprove]);

  const queryDataWithFilter = async () => {
    try {
      setCurrentReceipt(null);
      if (
        (startDate && !endDate) ||
        (endDate && !startDate) ||
        (startDateApprove && !endDateApprove) ||
        (endDateApprove && !startDateApprove)
      ) {
        return message.error('Please select a date range');
      }
      setLoading(true);
      getReceiptImage(null);

      const queryData = {
        companyId: companyId,
        campaignId: campaignData.id,
        status,
        startDate,
        endDate,
        startDateApprove,
        endDateApprove,
      };

      const response = await ApiService.post(`/api/receipt`, queryData);

      if (response) {
        setLoading(false);

        const allDataReceipts = renderReceiptsData(response, allRewards);
        setCampaignData(response?.campaignData);
        setCampaignEntries(allDataReceipts);
        setSkuData(response?.skuData);
      }
    } catch (error) {
      setLoading(false);
      console.error('An error occurred:', error);
      message.error(error.message);
    }
  };

  const exportExcelSheet = async () => {
    setExportLoading(true);
    try {
      const cleanedRows = rowsData.rows.map(
        ({ additionalData, action, ...rest }) => rest
      );
      const headersArray = transactionHeaders({
        onViewAdditional: handleViewAdditional,
      });
      await excelExport('receipt-validation', cleanedRows, excelHeaders, headersArray);
      const activityMessage = `Downloaded Receipt Manual Report.`;
      logActivity(activityMessage);
    } catch (error) {
      console.error('Export failed:', error);
      message.error('Failed to export data');
    } finally {
      setExportLoading(false);
    }
  };
  return (
    <div className="pt-3 pb-4 mx-5">
      <h3 className="mb-3">{campaignData?.name} </h3>

      <div className="mb-3">
        {canViewVoucherSummary && (
          <VoucherSummaryComponent voucherSummary={voucherSummary} />
        )}

        <Table
          columns={receiptsSummaryHeaders}
          dataSource={[
            {
              key: 1,
              totalPending: totalCounts?.totalPending,
              totalApproved: totalCounts?.totalApproved,
              totalRejected: totalCounts?.totalRejected,
              totalIssue: totalCounts?.totalIssue,
            },
          ]}
          bordered
          pagination={false}
          mobileBreakPoint={768}
        />
      </div>

      <div className="d-flex">
        <div className="flex-column">
          <span>Status: </span>
          <div className="d-flex">
            <Select
              placeholder="Choose Method"
              className="width-200 me-3"
              onChange={e => setStatus(e)}
              options={availableStatuses}
              defaultValue={status}
              disabled={permissionConfig.isRestricted}
            />
          </div>
        </div>
        <div className="date-filter-container">
          <div className="flex-column">
            <span>Upload Date: </span>
            <div className="d-flex">
              <RangePicker className="me-1" onChange={onRangeChange} />
              <Tooltip title="Filter date range by upload date (created_at).">
                <QuestionCircleOutlined className="tooltip-icon" />
              </Tooltip>
            </div>
          </div>
        </div>
        {status && status === Statuses.COMPLETED && (
          <div className="date-filter-container">
            <div className="flex-column">
              <span>Approved Date: </span>
              <div className="d-flex">
                <RangePicker className="me-1" onChange={onRangeApprove} />
                <Tooltip title="Filter date range by approved date.">
                  <QuestionCircleOutlined className="tooltip-icon" />
                </Tooltip>
              </div>
            </div>
          </div>
        )}

        <div className="align-items-end">
          <Button type="primary" onClick={queryDataWithFilter}>
            Filter
          </Button>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-2">
          {currentReceipt ? (
            <ReceiptModalComponent
              currentIndex={currentIndex}
              currentReceipt={currentReceipt}
              lastIndex={initialRowsData.length}
              skuData={skuData}
              nextSlide={nextSlide}
              previousSlide={previousSlide}
              validateNow={validateNow}
              retailers={retailers}
              validatorId={validatorId}
              companyId={companyId}
            />
          ) : null}
        </div>

        <Input
          className="width-200"
          prefix={<SearchOutlined />}
          onChange={e => searchBarOnChange(e.target.value)}
          placeholder="Search"
          value={searchText}
          onPressEnter={onSearch}
        />

        <Table
          loading={loading}
          className="mt-3"
          rowClassName={(record, index) =>
            index % 2 === 0 ? 'table-row-light' : 'table-row-dark'
          }
          columns={rowsData.columns}
          dataSource={
            rowsData
              ? rowsData.rows.map((el, idx) => ({
                  key: idx,
                  ...el,
                }))
              : []
          }
          bordered
          pagination={{ position: ['bottomLeft'] }}
          scroll={{ x: 500 }}
        />

        <OpenAIRemarkModal
          isModalOpen={isModalOpen}
          handleClose={handleClose}
          selectedJson={selectedJson}
        />
      </div>
      <div className="d-flex justify-content-between">
        <div>
          {rowsData && rowsData.rows.length ? `1 of ${rowsData.rows.length}` : ''}
        </div>
        <div>
          <Button
            className="br-button me-3"
            onClick={exportExcelSheet}
            type="primary"
            loading={exportLoading}
            disabled={exportLoading}
          >
            Download Excel
          </Button>
        </div>
      </div>
    </div>
  );
}
