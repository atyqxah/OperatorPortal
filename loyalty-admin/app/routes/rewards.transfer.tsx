import type React from 'react';
import { useEffect, useState } from 'react';

import { EditOutlined, LoadingOutlined, SearchOutlined } from '@ant-design/icons';
import { json } from '@remix-run/node';
import { useLoaderData, useNavigate, useOutletContext } from '@remix-run/react';
import { Button, DatePicker, Input, Select, Spin, Table, message } from 'antd';
import type { Moment } from 'moment';
import moment from 'moment';

import DeliveryActionModal from '../components/DeliveryActionModal';
import {
  getCampaignEntriesForManualTransfer,
  getCampaignEntriesForManualTransferMissionType,
} from '../controller/receipt';
import { usePermissionRedirect } from '../hooks/usePermissionRedirect';
import ApiService from '../services/ApiService';
import { getSession } from '../session';
import {
  deliveryStatus,
  excelExport,
  filterByValue,
  headersDelivery,
  sorterFunc,
} from '../utils/helpers';
import { logActivity } from '../utils/userActivity';

const { UserPermissionNames } = require('../consts/permissions');
const { RangePicker } = DatePicker;

// Define interfaces for our data structures
interface SpayInfo {
  name?: string;
  phone?: string;
  username?: string;
  identificationNumber?: string;
  deliveredDate?: string | Date;
  deliveryStatus?: string;
}

interface BoostInfo {
  name?: string;
  phone?: string;
  username?: string;
  userId?: string;
  deliveredDate?: string | Date;
  deliveryStatus?: string;
}

interface CampaignInput {
  SPAY?: SpayInfo;
  BOOST?: BoostInfo;
  [key: string]: SpayInfo | BoostInfo | undefined;
}

interface CompanyUser {
  name?: string;
  phone?: string;
  registerSource?: {
    channel?: string;
  };
}

interface Retailer {
  channel?: string;
}

interface Campaign {
  name?: string;
}

interface Receipt {
  id: string;
  receiptDate?: string | Date;
  campaignEntryId?: string;
  companyId?: string;
  campaignId?: string;
  comUserId?: string;
}

interface CampaignEntry {
  companyUser?: CompanyUser;
  receipts: Receipt[];
  retailer?: Retailer;
  campaignInput: CampaignInput;
  createdAt: string | Date;
  retailerId?: string;
  campaign?: Campaign;
  rewardName?: string;
}

interface ReceiptData {
  id: string;
  name: string;
  phone: string;
  channel?: string;
  receiptDate: string;
  uploadDate: string;
  deliveredDate: string;
  status: string;
  campaignInput: CampaignInput;
  campaignEntryId?: string;
  companyId?: string;
  retailerId?: string;
  campaignId?: string;
  comUserId?: string;
  campaignName?: string;
  voucherType?: string;
  spayName?: string;
  spayPhone?: string;
  spayUserName?: string;
  spayIdentificationNumber?: string;
  rewardName?: string;
  action?: React.ReactNode;
  [key: string]: any;
}

interface TableColumn {
  dataIndex: string;
  title: string;
  render?: (text: any, record: any, index: number) => React.ReactNode;
  sorter?: (a: any, b: any) => number;
}

interface TableData {
  rows: ReceiptData[];
  columns: TableColumn[];
}

interface LoaderData {
  campaignEntriesRes: ReceiptData[];
  campaignDataRes: Campaign;
  error?: string;
  companyId: string;
  validatorId: string;
  loader: boolean;
  campaignType?: string;
  logout?: boolean;
}

interface ContextData {
  permissions: string[];
}

// Helper function to determine voucher type
const getVoucherType = (campaignInput: CampaignInput): string | undefined => {
  // Check if campaignInput has a key 'SPAY' or 'BOOST'
  if ('SPAY' in campaignInput) {
    return 'SPAY';
  } else if ('BOOST' in campaignInput) {
    return 'BOOST';
  }
  return undefined;
};

const renderCorrectDataSpayOrBoostInfo = (
  voucherType: string | undefined,
  campaignInput: CampaignInput,
  name: string
): string => {
  if (voucherType === 'SPAY') {
    const spayInfo = campaignInput[voucherType] as SpayInfo;
    return spayInfo?.[name as keyof SpayInfo]?.toString() ?? '';
  }
  if (voucherType === 'BOOST') {
    const boostInfo = campaignInput[voucherType] as BoostInfo;
    return boostInfo?.[name as keyof BoostInfo]?.toString() ?? '';
  }
  return '';
};

const renderReceiptsData = (
  campaignEntries: CampaignEntry[] | undefined
): ReceiptData[] | undefined => {
  if (!campaignEntries || !campaignEntries.length) return;
  const allDataReceipts: ReceiptData[] = [];

  campaignEntries.forEach((campaignEntry: CampaignEntry, idx: number) => {
    const companyUser = campaignEntry?.companyUser;

    campaignEntry?.receipts.forEach((receipt: Receipt, idx: number) => {
      const getChannel =
        companyUser?.registerSource?.channel || campaignEntry.retailer?.channel;
      const voucherType = getVoucherType(campaignEntry.campaignInput);

      const receiptData: ReceiptData = {
        id: receipt.id,
        name: companyUser?.name || '',
        phone: companyUser?.phone || '',
        channel: getChannel,
        // receipt
        receiptDate: receipt.receiptDate
          ? moment(receipt.receiptDate).format('DD/MM/YYYY')
          : '',
        uploadDate: campaignEntry
          ? moment(campaignEntry.createdAt).format('DD/MM/YYYY')
          : '',
        deliveredDate: campaignEntry.campaignInput[voucherType || '']?.deliveredDate
          ? moment(campaignEntry.campaignInput[voucherType || '']?.deliveredDate).format(
              'DD/MM/YYYY'
            )
          : '',
        status:
          campaignEntry.campaignInput[voucherType || '']?.deliveryStatus || 'Pending',
        campaignInput: campaignEntry.campaignInput,
        campaignEntryId: receipt.campaignEntryId,
        companyId: receipt.companyId,
        retailerId: campaignEntry.retailerId,
        campaignId: receipt.campaignId,
        comUserId: receipt.comUserId,
        campaignName: campaignEntry.campaign?.name,
        voucherType: voucherType,
        spayName: renderCorrectDataSpayOrBoostInfo(
          voucherType,
          campaignEntry.campaignInput,
          'name'
        ),
        spayPhone: renderCorrectDataSpayOrBoostInfo(
          voucherType,
          campaignEntry.campaignInput,
          'phone'
        ),
        spayUserName: renderCorrectDataSpayOrBoostInfo(
          voucherType,
          campaignEntry.campaignInput,
          'username'
        ),
        spayIdentificationNumber: renderCorrectDataSpayOrBoostInfo(
          voucherType,
          campaignEntry.campaignInput,
          voucherType === 'BOOST' ? 'userId' : 'identificationNumber'
        ),
        rewardName: campaignEntry?.rewardName,
      };
      allDataReceipts.push(receiptData);
    });
  });
  return allDataReceipts;
};

interface LoaderParams {
  params: any;
  request: Request;
}

export const loader = async ({ params, request }: LoaderParams) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const validatorId = session.get('adminUserId');
  const searchParams = new URL(request.url).searchParams;
  // Access the pointshopId parameter from the searchParams object
  const campaignType = searchParams.get('type');

  if (!companyId) {
    return { logout: true };
  }

  if (companyId) {
    let campaignEntries: any;

    if (campaignType === 'RECEIPT' || !campaignType) {
      campaignEntries = await getCampaignEntriesForManualTransfer({
        companyId: companyId,
        status: 'PENDING',
        type: campaignType || 'RECEIPT',
      });
    }
    if (campaignType === 'MISSION') {
      campaignEntries = await getCampaignEntriesForManualTransferMissionType({
        companyId: companyId,
        status: 'PENDING',
        type: campaignType,
      });
    }

    // console.log('campaignEntries ----', campaignEntries)
    const allDataReceipts = renderReceiptsData(campaignEntries);

    return json({
      campaignEntriesRes: allDataReceipts,
      campaignDataRes: campaignEntries[0]?.campaign || null,
      companyId: companyId,
      validatorId: validatorId,
      loader: false,
      campaignEntriesData: campaignEntries,
      campaignType: campaignType,
    });
  }
  return { data: null };
};

export default function CampaignDelivery() {
  const { permissions } = useOutletContext<ContextData>();
  const {
    campaignEntriesRes,
    campaignDataRes,
    error,
    companyId,
    validatorId,
    loader,
    campaignType,
  } = useLoaderData<LoaderData>();

  const navigate = useNavigate();
  const [campaignData, setCampaignData] = useState<Campaign | undefined>(campaignDataRes);
  const [campaignEntries, setCampaignEntries] = useState<ReceiptData[]>([]);

  useEffect(() => {
    if (campaignEntriesRes) {
      setCampaignEntries(campaignEntriesRes as ReceiptData[]);
    }
  }, [campaignEntriesRes]);

  const [rowsData, setRowsData] = useState<TableData>({
    rows: [],
    columns: headersDelivery,
  });
  const [searchText, setSearchText] = useState<string>('');
  const [initialRowsData, setInitialRowsData] = useState<ReceiptData[]>([]);

  const [currentReceipt, setCurrentReceipt] = useState<ReceiptData | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [status, setStatus] = useState<string>('PENDING');
  const [startDate, setStartDate] = useState<Moment | string>('');
  const [endDate, setEndDate] = useState<Moment | string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [excelHeaders, setExcelHeaders] = useState<string[][]>([]);

  const getReport = (receipt: ReceiptData, idx: number) => {
    setCurrentReceipt(prev => ({ ...receipt }));
    setCurrentIndex(idx);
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
    const headerArr: string[] = [];
    const addSorter = headersDelivery.map(head => {
      if (head.dataIndex === 'action') return head;
      headerArr.push(head.title);

      return {
        ...head,
        sorter: (a: any, b: any) => sorterFunc(a, b, head) || 0,
      };
    });
    setExcelHeaders([headerArr]);

    if (campaignEntries?.length) {
      const allReceipts = campaignEntries.map(
        (campaignEntry: ReceiptData, idx: number) => {
          return {
            ...campaignEntry,
            action: (
              <div
                className="cursor-pointer"
                onClick={() => {
                  getReport(campaignEntry, idx);
                  window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
                }}
              >
                <EditOutlined
                  className="edit-icon"
                  onPointerOverCapture={() => {}}
                  onPointerOutCapture={() => {}}
                />
              </div>
            ),
          };
        }
      );

      setRowsData({ rows: allReceipts, columns: addSorter });
      setInitialRowsData(allReceipts);
    } else {
      setRowsData({ rows: [], columns: addSorter });
      setInitialRowsData([]);
    }
  }, [campaignEntries]);

  const onRangeChange = (datesData: any, dateStrings: [string, string]) => {
    if (datesData) {
      setStartDate(datesData[0]);
      setEndDate(datesData[1]);
    }
  };

  const onSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchText) return;
  };

  function searchBarOnChange(value: string) {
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
    // console.log('check out the double after validate');

    if (rowsData.rows.length && currentReceipt) {
      // filter and approve and add the latest array as current data
      //setRowsData
      const dataRows = rowsData.rows;
      const filteredRows = dataRows.filter(arr => arr.id !== currentReceipt.id);
      let newTableData = { ...rowsData };
      newTableData.rows = filteredRows;
      setRowsData(newTableData);
      // setValidate(true)
      setCurrentReceipt(filteredRows[0]);
    }
  }

  function nextSlide() {
    // console.log('click next', currentIndex, tableResponseRowData.length);
    if (currentIndex + 1 < initialRowsData.length) {
      const increment = currentIndex + 1;
      // console.log('data test', initialRowsData[increment])
      setCurrentReceipt(initialRowsData[increment]);
      setCurrentIndex(increment);
    }
  }

  const previousSlide = () => {
    if (currentIndex > 0) {
      const decrement = currentIndex - 1;
      setCurrentReceipt(initialRowsData[decrement]);
      setCurrentIndex(decrement);
    }
  };

  interface QueryData {
    companyId: string;
    status: string;
    startDate: Moment | string;
    endDate: Moment | string;
    manualTransferRewards: boolean;
    campaignType?: string;
  }

  const queryDataWithFilter = async () => {
    try {
      if ((startDate && !endDate) || (endDate && !startDate)) {
        return message.error('Please select a date range');
      }
      setLoading(true);
      setCurrentReceipt(null);

      const queryData: QueryData = {
        companyId: companyId,
        status,
        startDate,
        endDate,
        manualTransferRewards: true,
        campaignType: campaignType,
      };

      const response = await ApiService.post(`/api/receipt`, queryData);

      if (response) {
        setLoading(false);

        const allDataReceipts = renderReceiptsData(response);
        setCampaignData(response?.campaignData);
        setCampaignEntries(allDataReceipts || []);
      }

      // console.log('data --------', data)
    } catch (error: any) {
      setLoading(false);
      console.error('An error occurred:', error);
      message.error(error.message);
    }
  };

  const exportExcelSheet = () => {
    excelExport('rewards-transfer-manual-', rowsData.rows, excelHeaders, headersDelivery);
    const activityMessage = `Downloaded Rewards Transfer Manual Report.`;
    logActivity(activityMessage);
  };

  const onChangeCampType = (value: string) => {
    navigate(`/rewards/transfer?type=${value}`);
  };
  // Use the custom hook to handle permission check and redirection
  usePermissionRedirect(permissions, UserPermissionNames.CAN_VIEW_REWARD_TRANSFER);

  return (
    <>
      {loading ? (
        <div className="loader-container">
          <Spin indicator={<LoadingOutlined spin />} size="large" />
          <span>Loading...</span>
        </div>
      ) : (
        <div className="pt-3 pb-4 mx-5">
          <h3>{campaignData?.name} </h3>
          <h4 className="mb-3"> Rewards Manual Transfer</h4>

          <Select
            defaultValue={campaignType}
            className="width-200 me-3"
            placeholder="Choose Reward Type"
            onChange={onChangeCampType}
            options={['RECEIPT', 'MISSION'].map(value => ({
              label: value,
              value: value,
            }))}
          />

          <Select
            placeholder="Choose Method"
            className="width-200 me-3"
            onChange={e => setStatus(e)}
            options={deliveryStatus}
            defaultValue={status}
          />
          <RangePicker className="me-3" onChange={onRangeChange} />
          <Button type="primary" onClick={queryDataWithFilter}>
            Filter
          </Button>

          <div>
            {currentReceipt ? (
              <DeliveryActionModal
                currentIndex={currentIndex}
                currentReceipt={currentReceipt}
                lastIndex={initialRowsData.length}
                nextSlide={nextSlide}
                previousSlide={previousSlide}
                validateNow={validateNow}
                validatorId={validatorId}
                companyId={companyId}
              />
            ) : null}

            <Input
              className="my-4 width-200"
              prefix={
                <SearchOutlined
                  onPointerOverCapture={() => {}}
                  onPointerOutCapture={() => {}}
                />
              }
              onChange={e => searchBarOnChange(e.target.value)}
              placeholder="Search"
              value={searchText}
              onPressEnter={onSearch}
            />

            <Table
              loading={loading}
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
          </div>
          <div className="d-flex justify-content-between">
            <div>
              {rowsData && rowsData.rows.length ? `1 of ${rowsData.rows.length}` : ''}
            </div>
            <div>
              <Button
                className="br-button mt-3"
                onClick={exportExcelSheet}
                type="primary"
              >
                Download Excel
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
