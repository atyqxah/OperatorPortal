import { useEffect, useState } from 'react';

import { LoadingOutlined, SearchOutlined } from '@ant-design/icons';
import { useLoaderData, useNavigate, useOutletContext } from '@remix-run/react';
import { Button, Input, Spin, Table, Tag, message } from 'antd';
import moment from 'moment';

import { UserPermissionNames } from '../../consts/permissions';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import { excelExport, filterByValue } from '../../utils/helpers';
import { permissionChecker } from '../../utils/userPermissionFunc';

export const loader = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  try {
    // Fetch rewards data from the database using Prisma
    const retailer = await prismaByCompany(companyId).retailer.findMany({
      where: {
        companyId,
        deletedAt: null,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      success: true,
      retailer: retailer,
      companyId: companyId,
      loader: false,
    };
  } catch (error) {
    console.log('error', error);
    return {
      success: false,
      rewards: [],
      companyId: companyId,
      error: 'Internal Server Error',
    };
  }
};
const RetailerManagement = () => {
  const loaderData = useLoaderData();
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [initialRowsData, setInitialRowsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const { permissions } = useOutletContext();

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Phone Number',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: 'Store Code',
      dataIndex: 'storeCode',
      key: 'storeCode',
    },
    {
      title: 'Store Type',
      dataIndex: 'storeType',
      key: 'storeType',
    },
    {
      title: 'Region',
      dataIndex: 'region',
      key: 'region',
    },
    {
      title: 'Address',
      dataIndex: 'address',
      key: 'address',
    },
    {
      title: 'City',
      dataIndex: 'city',
      key: 'city',
    },
    {
      title: 'State',
      dataIndex: 'state',
      key: 'state',
    },
    {
      title: 'Postcode',
      dataIndex: 'postcode',
      key: 'postcode',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: i => {
        if (i) {
          return <Tag color="green">Active</Tag>;
        } else {
          return <Tag color="red">Inactive</Tag>;
        }
      },
    },
    {
      title: 'Channel',
      dataIndex: 'channel',
      key: 'channel',
    },
    {
      title: 'Created On',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: date => {
        return moment(date).format('DD-MM-YYYY');
      },
    },
    {
      title: 'Updated On',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: date => {
        return moment(date).format('DD-MM-YYYY');
      },
    },
    {
      title: 'Edit Details',
      dataIndex: 'id',
      key: 'id',
      render: id => {
        return (
          <div key={id}>
            <Tag
              className="mt-2"
              style={{ cursor: 'pointer' }}
              onClick={() => navigate(`/retailer/user/add?id=${id}&tab=multiple`)}
              color="green"
            >
              Add Retailer User
            </Tag>
            <Tag
              className="mt-2"
              style={{ cursor: 'pointer' }}
              onClick={() => navigate(`/retailer/edit?id=${id}`)}
              color="grey"
            >
              Update Retailer
            </Tag>
          </div>
        );
      },
    },
  ];

  const [rowsData, setRowsData] = useState({
    rows: [],
    columns: columns,
  });

  useEffect(() => {
    setLoading(loaderData.loader);
  }, [loaderData.loader]);

  useEffect(() => {
    if (!loaderData) return;
    if (loaderData.error) {
      message.error(loaderData.error);
    }

    setRowsData({ rows: loaderData?.retailer, columns: columns });
    setInitialRowsData(loaderData?.retailer);
  }, [loaderData]);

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

  return (
    <>
      {loading ? (
        <div className="loader-container">
          <Spin indicator={<LoadingOutlined spin />} size="large" />
          <span>Loading...</span>
        </div>
      ) : (
        <div className="pt-3 pb-4 mx-5">
          <h4 className="mb-3">Retailer Management </h4>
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

            {permissionChecker(permissions, UserPermissionNames.CAN_ADD_RETAILER) && (
              <Button
                className="me-2"
                type="primary"
                onClick={() => navigate(`/retailer/add?tab=single`)}
              >
                Add Retailer
              </Button>
            )}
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

          <div className="d-flex justify-content-end">
            <Button
              onClick={() =>
                excelExport(
                  'Retailer_List-',
                  Array.isArray(rowsData.rows) ? rowsData.rows : [rowsData.rows],
                  [rowsData.columns.map(col => col.title)],
                  rowsData.columns
                )
              }
              type="primary"
            >
              Download CSV
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export default RetailerManagement;
