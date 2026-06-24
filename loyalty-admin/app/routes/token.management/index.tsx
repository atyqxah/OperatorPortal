import type React from 'react';
import { useEffect, useState } from 'react';

import { LoadingOutlined, SearchOutlined } from '@ant-design/icons';
import { json } from '@remix-run/node';
import { useLoaderData, useOutletContext } from '@remix-run/react';
import { Input, Spin, Table, message } from 'antd';
import moment from 'moment';

import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import { filterByValue } from '../../utils/helpers';

interface OutletContext {
  permissions: string[];
}

const { UserPermissionNames } = require('../../consts/permissions');

export const loader = async ({ request }: { request: Request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  if (!companyId) {
    return { logout: true };
  }

  const otpToken = await prismaByCompany(companyId).tokenV.findMany({
    where: {
      companyId,
    },
    orderBy: {
      createdAt: 'desc', // Replace 'createdAt' with the field you want to order by
    },
  });

  return json({
    success: true,
    companyId: companyId,
    data: otpToken,
    loader: false,
  });
};

interface ColumnDataType {
  createdAt: string;
  recipient: string;
  token: string;
}

interface TableColumn {
  title: string;
  dataIndex: keyof ColumnDataType;
  key: string;
  render?: (value: any) => string;
}

const columns: TableColumn[] = [
  {
    title: 'Date',
    dataIndex: 'createdAt',
    key: 'createdAt',
    render: (date: string) => {
      return moment(date).format('DD-MM-YYYY hh:mm:ss A');
    },
  },
  {
    title: 'Phone Number',
    dataIndex: 'recipient',
    key: 'recipient',
  },
  {
    title: 'OTP Token',
    dataIndex: 'token',
    key: 'token',
  },
];

function TokenManagement() {
  const { permissions } = useOutletContext<OutletContext>();
  const loaderData = useLoaderData() as {
    success: boolean;
    companyId: string;
    data: ColumnDataType[];
    loader: boolean;
    error?: string;
  };
  const [rowsData, setRowsData] = useState<{
    rows: ColumnDataType[];
    columns: TableColumn[];
  }>({
    rows: [],
    columns: columns,
  });
  const [searchText, setSearchText] = useState('');
  const [initialRowsData, setInitialRowsData] = useState<ColumnDataType[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(loaderData.loader);
  }, [loaderData.loader]);

  useEffect(() => {
    if (!loaderData) return;
    if (loaderData.error) {
      message.error(loaderData.error);
    }

    setRowsData({ rows: loaderData?.data, columns: columns });
    setInitialRowsData(loaderData?.data);
  }, [loaderData]);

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

  // Use the custom hook to handle permission check and redirection
  usePermissionRedirect(permissions, UserPermissionNames.CAN_VIEW_OTP_PAGE);

  return (
    <>
      {loading ? (
        <div className="loader-container">
          <Spin indicator={<LoadingOutlined spin />} size="large" />
          <span>Loading...</span>
        </div>
      ) : (
        <div className="pt-3 pb-4 mx-5">
          <h4 className="mb-3">OTP Page</h4>
          <div className="d-flex">
            <Input
              prefix={<SearchOutlined />}
              className="width-200"
              placeholder="Search By Phone Number"
              value={searchText}
              onChange={e => searchBarOnChange(e.target.value)}
              onPressEnter={onSearch}
            />
          </div>

          <Table
            className="mt-3"
            loading={loading}
            columns={rowsData.columns}
            dataSource={
              rowsData
                ? rowsData.rows.map((el, idx) => ({
                    key: idx,
                    ...el,
                  }))
                : []
            }
            scroll={{ x: 500 }}
            bordered
          />
        </div>
      )}
    </>
  );
}

export default TokenManagement;
