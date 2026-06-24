import { useEffect, useState } from 'react';

import { EditOutlined, LoadingOutlined, ReloadOutlined } from '@ant-design/icons';
import { json, redirect } from '@remix-run/node';
import { useLoaderData, useNavigate, useOutletContext } from '@remix-run/react';
import { Col, DatePicker, Input, Row, Spin, Table, message } from 'antd';
import moment from 'moment';

import CustomersListTable from '../../components/Customers/CustomerListTable';
import DisplayReceiptInfoModal from '../../components/DisplayReceiptInfoModal';
import OpenAIRemarkModal from '../../components/OpenAIRemarkModal';
import {
  getCustomersByCompanyId,
  getReceiptsTransactionCustomerCare,
  getRewardsByCompanyId,
} from '../../controller/customers.controller';
import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import ApiService from '../../services/ApiService';
import authenticator from '../../services/authenticator';
import { getSession } from '../../session';
import { renderReceiptsData, sorterFunc, transactionHeaders } from '../../utils/helpers';
import { logActivity } from '../../utils/userActivity.ts';

const { UserPermissionNames } = require('../../consts/permissions');
const ROUTE_NAME = 'Customers';

// SEO metadata
export const meta = () => {
  return [{ title: ROUTE_NAME }, { name: ROUTE_NAME, content: `${ROUTE_NAME} list` }];
};

// backend
export async function loader({ request }) {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);

  if (!isAuthenticated) {
    return redirect('/');
  }

  const companyId = session.get('companyId');
  const url = new URL(request.url);
  const page = url.searchParams.get('page') || 1;
  const pageSize = url.searchParams.get('pageSize') || 50;
  const userSearch = url.searchParams.get('search') || '';
  const invoiceSearch = url.searchParams.get('receipt') || '';
  const registeredDate = url.searchParams.get('registeredDate') || '';

  let data = [];
  let transactions = [];

  if (invoiceSearch && invoiceSearch.length) {
    const campaignEntries = await getReceiptsTransactionCustomerCare({
      companyId: companyId,
      invoiceNumber: invoiceSearch,
    });
    const rewards = await getRewardsByCompanyId(companyId);

    transactions = renderReceiptsData(campaignEntries, rewards);

    if ((userSearch && userSearch.length) || (registeredDate && registeredDate.length)) {
      transactions = transactions.filter(transaction => {
        let matches = true;

        if (userSearch && userSearch.length) {
          const searchLower = userSearch.toLowerCase();
          matches =
            matches &&
            (transaction.customerName?.toLowerCase().includes(searchLower) ||
              transaction.customerEmail?.toLowerCase().includes(searchLower) ||
              transaction.customerPhone?.toLowerCase().includes(searchLower));
        }

        if (registeredDate && registeredDate.length) {
          const [day, month, year] = registeredDate.split('/');
          const filterDate = new Date(
            `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
          );
          const transactionDate = new Date(transaction.createdAt);

          matches =
            matches &&
            transactionDate >= new Date(filterDate.getTime()) &&
            transactionDate <= new Date(filterDate.getTime() + 24 * 60 * 60 * 1000 - 1);
        }

        return matches;
      });
    }
  }

  if (
    !invoiceSearch &&
    ((userSearch && userSearch.length) || (registeredDate && registeredDate.length))
  ) {
    const searchConditions = [];

    if (userSearch && userSearch.length) {
      searchConditions.push({
        OR: [
          {
            name: {
              contains: userSearch,
              mode: 'insensitive',
            },
          },
          {
            email: {
              contains: userSearch,
              mode: 'insensitive',
            },
          },
          {
            phone: {
              contains: userSearch,
              mode: 'insensitive',
            },
          },
        ],
      });
    }

    if (registeredDate) {
      const [day, month, year] = registeredDate.split('/');
      const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
      searchConditions.push({
        createdAt: {
          gte: new Date(isoDate + 'T00:00:00.000Z'),
          lte: new Date(isoDate + 'T23:59:59.999Z'),
        },
      });
    }

    let whereClause = {};
    if (searchConditions.length > 1) {
      whereClause = { AND: searchConditions };
    } else if (searchConditions.length === 1) {
      whereClause = searchConditions[0];
    }

    if (searchConditions.length > 0) {
      data = await getCustomersByCompanyId(
        whereClause,
        {
          page,
          pageSize,
        },
        companyId
      );

      if (userSearch && userSearch.length && !registeredDate) {
        data.data = data?.data?.[0] ? [data?.data?.[0]] : [];
      }
    }
  }

  return json({
    data: data.data || [],
    invoiceSearch: invoiceSearch,
    userSearch: userSearch,
    registeredDate: registeredDate,
    transactions: transactions,
    companyId,
    pagination: {
      page: data.page || 1,
      pageSize: data.pageSize || pageSize,
      total: data.total || 0,
    },
    loader: false,
  });
}

// frontend
export default function CustomersPage() {
  const { permissions } = useOutletContext();
  const { data, pagination, invoiceSearch, transactions, loader, userSearch } =
    useLoaderData();
  const navigate = useNavigate();
  const { page, pageSize, total } = pagination ?? {};
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [currentReceipt, setCurrentReceipt] = useState(null);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedJson, setSelectedJson] = useState(null);
  const { registeredDate } = useLoaderData();

  const [searchText, setSearchText] = useState(userSearch || '');
  const [selectedDate, setSelectedDate] = useState(() => {
    if (registeredDate) {
      const [day, month, year] = registeredDate.split('/');
      return moment(`${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`);
    }
    return null;
  });
  const [searchInvoice, setSearchInvoice] = useState(invoiceSearch || '');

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
  };

  useEffect(() => {
    setLoading(loader);
  }, [loader]);

  const handleOnChangePage = (_page, _pageSize) => {
    const searchParams = new URLSearchParams();
    searchParams.set('page', _page);
    searchParams.set('pageSize', _pageSize);

    if (searchText) searchParams.set('search', searchText);
    if (selectedDate) {
      searchParams.set('registeredDate', selectedDate.format('DD/MM/YYYY'));
    }

    navigate({
      pathname: '/customers',
      search: searchParams.toString(),
    });
  };

  const handleCustomerSearch = value => {
    logUserActivity();
    const searchParams = new URLSearchParams();
    if (value) searchParams.set('search', value);
    if (selectedDate) {
      searchParams.set('registeredDate', selectedDate.format('DD/MM/YYYY'));
    }
    if (value && searchInvoice) {
      setSearchInvoice('');
    }

    navigate({
      pathname: '/customers',
      search: searchParams.toString(),
    });
  };

  const handleinvoiceSearch = value => {
    logUserActivity();
    const searchParams = new URLSearchParams();
    if (value) searchParams.set('receipt', value);
    if (value && (searchText || selectedDate)) {
      setSearchText('');
      setSelectedDate(null);
    }

    navigate({
      pathname: '/customers',
      search: searchParams.toString(),
    });
  };

  const handleDateChange = date => {
    setSelectedDate(date);

    logUserActivity();
    const searchParams = new URLSearchParams();

    if (searchText) searchParams.set('search', searchText);
    if (date) searchParams.set('registeredDate', date.format('DD/MM/YYYY'));
    if (date && searchInvoice) {
      setSearchInvoice('');
    }

    navigate({
      pathname: '/customers',
      search: searchParams.toString(),
    });
  };

  const handleClearFilters = () => {
    setSearchText('');
    setSelectedDate(null);
    setSearchInvoice('');
    navigate({
      pathname: '/customers',
    });
  };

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

    if (transactions && transactions?.length) {
      const allReceipts = transactions.map((campaignEntry, idx) => {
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
  }, [transactions]);

  // Use the custom hook to handle permission check and redirection
  usePermissionRedirect(permissions, UserPermissionNames.CAN_VIEW_CUSTOMER_CARE);

  const logUserActivity = async () => {
    const activityMessage = `Query at Customer Care Page`;
    try {
      await logActivity(activityMessage);
    } catch (error) {
      console.error('Error posting user activity', error);
    }
  };

  // ClientOnly is a component that only renders on the client. (not SSR)
  return (
    <>
      {loading ? (
        <div className="loader-container">
          <Spin indicator={<LoadingOutlined spin />} size="large" />
          <span>Loading...</span>
        </div>
      ) : (
        <div className="p-3">
          {currentReceipt ? (
            <DisplayReceiptInfoModal
              currentReceipt={currentReceipt}
              isModalOpen={isReceiptModalOpen}
              handleOk={() => setIsReceiptModalOpen(false)}
              handleCancel={() => setIsReceiptModalOpen(false)}
            />
          ) : null}

          <div>
            <h1>{ROUTE_NAME}</h1>
          </div>

          {/* Search Controls */}
          <Row gutter={[16, 16]} className="mb-4">
            <Col xs={24} sm={12} lg={8}>
              <Input.Search
                placeholder="Search customer by name, email, phone"
                value={searchText}
                disabled={!!searchInvoice}
                onChange={e => {
                  const value = e.target.value;
                  setSearchText(value);
                  if (!value) {
                    setSelectedDate(null);
                    const searchParams = new URLSearchParams();
                    if (searchInvoice) searchParams.set('receipt', searchInvoice);
                    navigate({
                      pathname: '/customers',
                      search: searchParams.toString(),
                    });
                  }
                }}
                onSearch={handleCustomerSearch}
                enterButton
                allowClear
              />
            </Col>
            <Col xs={24} sm={12} lg={8}>
              <DatePicker
                placeholder="Registered Date"
                value={selectedDate}
                onChange={handleDateChange}
                format="DD/MM/YYYY"
                style={{ width: '100%' }}
                allowClear
                disabled={!searchText || !!searchInvoice}
              />
            </Col>
            <Col xs={24} sm={12} lg={8}>
              <Input.Search
                value={searchInvoice}
                disabled={!!searchText || !!selectedDate}
                placeholder="Search invoice number"
                onChange={e => setSearchInvoice(e.target.value)}
                onSearch={handleinvoiceSearch}
                enterButton
                allowClear
              />
            </Col>
          </Row>

          {/* Show active filters */}
          {(searchText || selectedDate || searchInvoice) && (
            <div className="mb-3 p-2 bg-light rounded">
              <span className="me-2">Active filters:</span>
              {searchText && (
                <span className="badge bg-secondary me-2">Search: {searchText}</span>
              )}
              {selectedDate && (
                <span className="badge bg-secondary me-2">
                  Registered Date: {selectedDate.format('DD/MM/YYYY')}
                </span>
              )}
              {searchInvoice && (
                <span className="badge bg-secondary me-2">Invoice: {searchInvoice}</span>
              )}
              <button
                className="btn btn-sm btn-outline-secondary ms-2"
                style={{ fontSize: '12px' }}
                onClick={handleClearFilters}
              >
                Clear
              </button>
            </div>
          )}

          <div className="mt-4">
            {invoiceSearch ? (
              <>
                <Table
                  virtual
                  loading={loading}
                  scroll={{ x: 1000 }}
                  rowKey="receipt_id"
                  columns={transactionRowsData?.columns}
                  dataSource={transactionRowsData?.rows}
                />
                <OpenAIRemarkModal
                  isModalOpen={isModalOpen}
                  handleClose={handleClose}
                  selectedJson={selectedJson}
                />
              </>
            ) : (
              <CustomersListTable
                data={data ?? []}
                loading={loading}
                pagination={{
                  page: Number(page),
                  pageSize: Number(pageSize),
                  total,
                }}
                onChangePage={handleOnChangePage}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
