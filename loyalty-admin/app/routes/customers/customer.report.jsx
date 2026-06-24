import { useEffect, useState } from 'react';

import { PrismaClient } from '@prisma/client';
import { json, redirect } from '@remix-run/node';
import { useLoaderData, useNavigate } from '@remix-run/react';
import { Button, DatePicker, Input, Table, message } from 'antd';
import moment from 'moment';

import { getCustomersViewsDataByCompanyId } from '../../controller/customers.controller';
import authenticator from '../../services/authenticator';
import { getSession } from '../../session';
import { customerReportHeaders, excelExport, sorterFunc } from '../../utils/helpers';

const { RangePicker } = DatePicker;
const prisma = new PrismaClient();

const fieldsToSearch = ['name', 'email', 'phone', 'member_code'];

const numericFields = [
  'token_collected',
  'token_used',
  'balance_token',
  'total_kiks',
  'used_kiks',
  'balance_kiks',
];

export async function loader({ request }) {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);

  if (!isAuthenticated) {
    return redirect('/');
  }

  const companyId = session.get('companyId');

  const url = new URL(request.url);
  const page = url.searchParams.get('page') || 1;
  const pageSize = url.searchParams.get('pageSize') || 10;

  const startDate = url.searchParams.get('startDate');
  const endDate = url.searchParams.get('endDate');
  const searchQuery = url.searchParams.get('search');

  let result = [];

  const whereParamsString = {};
  const whereParamsNumeric = {};
  const dateQuery = {};

  // If startDate and endDate are provided, add date filtering to whereParams

  // get code redemption data
  const codeRedemption = await prisma.$queryRaw`
  SELECT * FROM public.jomkik_code_redemption
  `;

  if (searchQuery) {
    fieldsToSearch.forEach(field => {
      whereParamsString[field] = { contains: searchQuery };
    });
    numericFields.forEach(field => {
      whereParamsNumeric[field] = { contains: searchQuery };
    });

    result = await getCustomersViewsDataByCompanyId(
      {
        page,
        pageSize,
      },
      companyId,
      {
        whereParamsString,
        whereParamsNumeric,
      }
    );
  } else if (startDate && endDate) {
    dateQuery.gte = new Date(startDate);
    dateQuery.lte = new Date(endDate);
    result = await getCustomersViewsDataByCompanyId(
      {
        page,
        pageSize,
      },
      companyId,
      null,
      dateQuery
    );
  } else {
    // console.log('hit here   ---------')
    result = await getCustomersViewsDataByCompanyId(
      {
        page,
        pageSize,
      },
      companyId,
      null,
      null
    );
  }

  const codeRedemptionMap = codeRedemption.map((each, idx) => {
    return {
      ...each,
      total_generated: each.total_generated.toString(),
      total_redeemed: each.total_redeemed.toString(),
    };
  });
  // console.log('codeRedemptionMap', codeRedemptionMap)

  return json({
    customers: result.data,
    companyId,
    searchQuery,
    startDate,
    endDate,
    pagination: {
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
    },
    codeRedemption: codeRedemptionMap,
  });
}

export default function CustomerReport() {
  const navigate = useNavigate();
  const {
    error,
    searchQuery,
    customers,
    pagination,
    codeRedemption,
    startDate,
    endDate,
  } = useLoaderData();

  const [searchValue, setSearchValue] = useState('');
  const [rowsData, setRowsData] = useState({
    rows: [],
    columns: customerReportHeaders,
  });

  useEffect(() => {
    // Your condition to update searchValue to null
    if (!searchQuery) {
      setSearchValue(null);
    }
  }, [searchQuery]);

  useEffect(() => {
    navigate({
      pathname: '/customers/customer/report',
    });
  }, []);

  const [loading, setLoading] = useState(true);
  const [excelHeaders, setExcelHeaders] = useState([]);

  useEffect(() => {
    if (error) {
      message.error(error);
    }
  }, [error]);

  useEffect(() => {
    const headerArr = [];
    const addSorter = customerReportHeaders.map(head => {
      if (head.dataIndex === 'action') return head;
      headerArr.push(head.title);

      return {
        ...head,
        sorter: (a, b) => sorterFunc(a, b, head),
      };
    });
    setExcelHeaders([headerArr]);
    setLoading(false);
    setRowsData({ rows: customers, columns: addSorter });
  }, [customers]);

  const onRangeChange = (datesData, dateStrings) => {
    // console.log('datesData', datesData)
    if (datesData) {
      navigate({
        pathname: '/customers/customer/report',
        search: `?startDate=${new Date(datesData[0])}&endDate=${new Date(datesData[1])}`,
      });
    } else {
      navigate({
        pathname: '/customers/customer/report',
      });
    }
  };

  const exportExcelSheet = () => {
    const mapData = rowsData.rows;

    // console.log('mapData', mapData)
    excelExport(
      'customer-report-',
      // CSV export does not require utils or writeFile
      mapData,
      excelHeaders,
      customerReportHeaders
    );
  };

  const handleOnChangePage = (_page, _pageSize) => {
    // add to the search query
    const search = new URLSearchParams(window.location.search);
    search.set('page', _page);
    search.set('pageSize', _pageSize);
    navigate({
      pathname: '/customers/customer/report',
      search: search.toString(),
    });
  };

  // console.log('searchQuery', searchQuery)

  return (
    <div className="pt-3 pb-4 mx-5">
      <h4 className="mb-3 text-center">Customer Report </h4>

      <div>
        <Table
          className="mt-1"
          loading={loading}
          rowClassName={(record, index) =>
            index % 2 === 0 ? 'table-row-light' : 'table-row-dark'
          }
          columns={[
            {
              title: 'Name',
              dataIndex: 'name',
              key: 'name',
            },
            {
              title: 'Total Generated',
              dataIndex: 'total_generated',
              key: 'total_generated',
            },
            {
              title: 'Total Redeemed',
              dataIndex: 'total_redeemed',
              key: 'total_redeemed',
            },
          ]}
          pagination={false}
          dataSource={
            codeRedemption && codeRedemption.length > 0
              ? codeRedemption.map((el, idx) => ({
                  key: idx,
                  ...el,
                }))
              : []
          }
        />
      </div>

      <div className="mt-4">
        <Input.Search
          className="me-3 w-50 width-300"
          placeholder="Search customer by name, email, phone"
          onChange={event => {
            const value = event.target.value;
            setSearchValue(value);
            navigate({
              pathname: '/customers/customer/report',
              search: `?search=${value}`,
            });
          }}
          enterButton
          value={searchValue === null ? '' : searchValue}
        />

        <RangePicker
          className="ms-3"
          onChange={onRangeChange}
          value={
            startDate && endDate
              ? [moment(new Date(startDate)), moment(new Date(endDate))]
              : []
          }
        />

        <Table
          className="mt-2 width-300"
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
          pagination={{
            onChange: handleOnChangePage,
            pageSize: pagination?.pageSize ?? 10,
            total: pagination?.total,
            showSizeChanger: false,
          }}
          scroll={{ x: 500 }}
        />
      </div>
      <div className="d-flex justify-content-between">
        <div>Total {pagination.total || ''}</div>
        <div>
          <Button className="br-button me-3" onClick={exportExcelSheet} type="primary">
            Download Excel
          </Button>
        </div>
      </div>
    </div>
  );
}
