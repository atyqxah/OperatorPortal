import { useEffect, useMemo, useState } from 'react';

import { LoadingOutlined, SearchOutlined } from '@ant-design/icons';
import { json } from '@remix-run/node';
import {
  useActionData,
  useLoaderData,
  useNavigate,
  useOutletContext,
} from '@remix-run/react';
import { Button, Input, Select, Spin, Table, Tag, message } from 'antd';
import moment from 'moment';

import AddCategoryModal from '../../components/AddCategoryModal';
import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import { excelExport } from '../../utils/helpers';
import type { OutletContext, TableColumnType } from '../../utils/helpers';
import { logActivity } from '../../utils/userActivity';

const { UserPermissionNames } = require('../../consts/permissions');

// Type definitions
interface ShopItem {
  id: string;
  itemId: string;
  name: string | null;
  descriptionTnc: string | null;
  info?: {
    unit_of_measurement: string;
  };
  image_url: string | null;
  priceValue: number;
  isActive: boolean;
  language?: string;
  translation?: {
    [key: string]: {
      tr_name: string;
      tr_descriptionTnc: string;
      tr_image_url: string;
    };
  };
  createdAt: Date;
  updatedAt: Date | null;
  reward?: {
    qtyMax: number;
    qtyUsed: number;
  };
}

interface Category {
  id: string;
  name: string;
  companyId: string;
}

interface RowData {
  key: number;
  itemId: string;
  name: string;
  description: string;
  uom?: string;
  image: string;
  points: number;
  allocation?: number;
  used?: number;
  status: boolean;
  second_language_name?: string;
  second_language_description?: string;
  second_language_image?: string;
  createdAt: string;
  updatedAt: string;
  id: string;
  [key: string]: any;
}

interface ActionData {
  success: boolean;
  data?: Category;
  message?: string;
}

interface LoaderData {
  success: boolean;
  companyId: string;
  shopItems: ShopItem[];
  loader: boolean;
  data?: any[];
  error?: string;
}

interface TableData {
  rows: any[];
  columns: any[];
}

type StatusType = 'all' | 'active' | 'inactive';

export const action = async ({ request }: { request: Request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  switch (request.method) {
    case 'POST': {
      try {
        const data = await request.json();

        if (!companyId) throw new Response('Invalid Company ID', { status: 401 });

        const dataRes = await prismaByCompany(companyId).category.create({
          data: {
            name: data.name || '',
            companyId: companyId,
          },
        });

        return json<ActionData>({
          success: true,
          data: {
            id: dataRes.id,
            name: dataRes.name || '',
            companyId: dataRes.companyId || '',
          },
        });
      } catch (error: any) {
        console.log('first error ======', error);
        return json<ActionData>({ success: false, message: error.message });
      }
    }
    default:
      return json<ActionData>({ success: false, message: 'Method not allowed' });
  }
};

export const loader = async ({ request }: { request: Request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  try {
    if (!companyId) throw new Response('Invalid Company ID', { status: 401 });
    const shopItems = await prismaByCompany(companyId).shopItem.findMany({
      where: {
        companyId,
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        reward: true,
      },
    });

    const formattedShopItems = shopItems.map((item: any) => ({
      ...item,
      priceValue: item.priceValue ? Number(item.priceValue) : 0,
      info:
        typeof item.info === 'object'
          ? (item.info as { unit_of_measurement: string })
          : undefined,
    }));

    return json<LoaderData>({
      success: true,
      companyId: companyId,
      shopItems: formattedShopItems as unknown as ShopItem[],
      loader: false,
    });
  } catch (error: any) {
    console.log('error -----', error);
    return json<LoaderData>({
      success: false,
      data: [],
      companyId: companyId ?? '',
      error: error.message,
      shopItems: [],
      loader: false,
    });
  }
};

function PointShopPage() {
  const { permissions } = useOutletContext<OutletContext>();
  const actionData = useActionData<ActionData>();
  const navigate = useNavigate();
  const loaderData = useLoaderData<LoaderData>();
  const [openCategory, setOpenCategoryModal] = useState<boolean>(false);
  const [hasPermissionToAdd, setHasPermissionToAdd] = useState<boolean>(false);
  const [hasPermissionToAddCategory, setHasPermissionToAddCategory] =
    useState<boolean>(false);
  const [hasPermissionToEdit, setHasPermissionToEdit] = useState<boolean>(false);
  const [searchText, setSearchText] = useState<string>('');
  const [initialRowsData, setInitialRowsData] = useState<RowData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [status, setStatus] = useState<StatusType>('all');

  useEffect(() => {
    setLoading(loaderData.loader);
  }, [loaderData.loader]);

  useEffect(() => {
    if (permissions && permissions.length) {
      const checkPermission = permissions.includes(
        UserPermissionNames.CAN_ADD_POINT_SHOP
      );
      const checkAddCategory = permissions.includes(
        UserPermissionNames.CAN_ADD_POINT_SHOP_CATEGORY
      );
      const permissionToEdit = permissions.includes(
        UserPermissionNames.CAN_EDIT_POINT_SHOP
      );

      setHasPermissionToEdit(permissionToEdit);
      setHasPermissionToAdd(checkPermission);
      setHasPermissionToAddCategory(checkAddCategory);
    }
  }, [permissions]);

  useEffect(() => {
    if (!actionData) return;
    if (actionData.success) {
      message.success('Format Added Successfully');
      setOpenCategoryModal(false);
      const activityMessage = `Format Added Successfully at Pointshop Page.`;
      logActivity(activityMessage);
    } else if (!actionData.success) {
      message.error('Something went wrong');
    }
  }, [actionData]);

  const columns = useMemo<TableColumnType[]>(
    () => [
      {
        title: 'Product ID',
        dataIndex: 'itemId',
        key: 'itemId',
      },
      {
        title: 'Item Name',
        dataIndex: 'name',
        key: 'name',
      },
      {
        title: 'Unit Of Measurement',
        dataIndex: 'uom',
        key: 'uom',
      },
      {
        title: 'Description',
        dataIndex: 'description',
        key: 'description',
      },
      {
        title: 'Points',
        dataIndex: 'points',
        key: 'points',
      },
      {
        title: 'Allocation',
        dataIndex: 'allocation',
        key: 'allocation',
      },
      {
        title: 'Used Qty',
        dataIndex: 'used',
        key: 'used',
      },
      {
        title: 'Status',
        dataIndex: 'status',
        key: 'status',
        render: (i: boolean) => {
          if (i) {
            return <Tag color="green">Active</Tag>;
          } else {
            return <Tag color="red">Inactive</Tag>;
          }
        },
      },
      {
        title: 'Created Date',
        dataIndex: 'createdAt',
        key: 'createdAt',
      },
      {
        title: 'Updated Date',
        dataIndex: 'updatedAt',
        key: 'updatedAt',
      },
      {
        title: 'Image ',
        dataIndex: 'image',
        key: 'image',
        render: (i: string) => {
          return <img src={i} alt="" className="img-width-5vw" />;
        },
      },
      {
        title: 'Second Language',
        dataIndex: 'secondLanguage',
        key: 'secondLanguage',
        children: [
          {
            title: 'Name',
            dataIndex: 'second_language_name',
            key: 'second_language_name',
          },
          {
            title: 'Description',
            dataIndex: 'second_language_description',
            key: 'second_language_description',
          },
          {
            title: 'Image',
            dataIndex: 'second_language_image',
            key: 'second_language_image',
            render: (i: string) => {
              return <img src={i} alt="" className="img-width-5vw" />;
            },
          },
        ],
      },
      {
        title: 'Action',
        dataIndex: 'id',
        key: 'id',
        render: (id: string) => {
          return (
            <div key={id}>
              {hasPermissionToEdit ? (
                <Tag
                  onClick={() => navigate(`/pointshop/edit?pointshopId=${id}`)}
                  color="blue"
                  className="cursor-pointer"
                >
                  Update
                </Tag>
              ) : null}
            </div>
          );
        },
      },
    ],
    [hasPermissionToEdit, navigate]
  );

  const [rowsData, setRowsData] = useState<TableData>({
    rows: [],
    columns: columns,
  });

  useEffect(() => {
    if (loaderData?.shopItems) {
      const formattedData = loaderData.shopItems.map((i, idx) => ({
        key: idx,
        itemId: i.itemId,
        name: i.name || '',
        description: i.descriptionTnc || '',
        uom: i.info?.unit_of_measurement || '',
        image: i.image_url || '',
        points: i.priceValue,
        allocation: i.reward?.qtyMax || 0,
        used: i.reward?.qtyUsed || 0,
        status: i.isActive,
        second_language_name: i.translation?.[i.language || '']?.tr_name || '',
        second_language_description:
          i.translation?.[i.language || '']?.tr_descriptionTnc || '',
        second_language_image: i.translation?.[i.language || '']?.tr_image_url || '',
        createdAt: moment(i.createdAt).format('DD-MM-YYYY'),
        updatedAt: moment(i.updatedAt).format('DD-MM-YYYY'),
        id: i.id,
      }));

      setInitialRowsData(formattedData);
      setRowsData({ rows: formattedData, columns });
    }
  }, [loaderData, columns]);

  usePermissionRedirect(permissions, UserPermissionNames.CAN_VIEW_POINT_SHOP);

  const onSearch = () => {
    if (!searchText) return;
  };

  function searchBarOnChange(value: string) {
    setSearchText(value);

    if (!value.trim()) {
      setRowsData({ rows: initialRowsData, columns });
      return;
    }

    const lowercasedValue = value.toLowerCase();

    const filteredData = initialRowsData.filter(row =>
      [row.itemId, row.name, row.description, row.bmName, row.bmDescription].some(field =>
        field?.toString().toLowerCase().includes(lowercasedValue)
      )
    );

    setRowsData({ rows: filteredData, columns });
  }

  useEffect(() => {
    const url = new URL(window.location.href);
    const statusParam = url.searchParams.get('status') as StatusType | null;
    if (statusParam) {
      setStatus(statusParam);
    }
  }, []);

  const filteredRows = rowsData.rows.filter(row => {
    if (status === 'all') return true;
    if (status === 'active') return row.status === true;
    if (status === 'inactive') return row.status === false;
    return true;
  });

  const getDefaultSelectValue = (): string => {
    if (status === 'all') return '1';
    if (status === 'active') return '2';
    if (status === 'inactive') return '3';
    return '1';
  };

  const filterStatusPointshop = [
    { key: '1', label: 'All' },
    { key: '2', label: 'Active' },
    { key: '3', label: 'Inactive' },
  ];

  const onChangeFilterPointshop = (value: string) => {
    let filterStatus: StatusType = 'all';
    if (value === '2') {
      filterStatus = 'active';
    } else if (value === '3') {
      filterStatus = 'inactive';
    } else {
      filterStatus = 'all';
    }
    setStatus(filterStatus);
    navigate(`/settings/pointshop?status=${filterStatus}`);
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
          <h4 className="mb-3">Point Shop Management</h4>
          <div className="d-flex justify-content-between mt-3">
            <div className="d-flex gap-2">
              <Input
                prefix={<SearchOutlined />}
                className="width-200"
                placeholder="Search"
                value={searchText}
                onChange={e => searchBarOnChange(e.target.value)}
                onPressEnter={onSearch}
              />
              <Select
                defaultValue={getDefaultSelectValue()}
                className="width-200"
                onChange={onChangeFilterPointshop}
                options={filterStatusPointshop.map(({ key, label }) => ({
                  label: label,
                  value: key,
                }))}
              />
            </div>
            <div className="d-flex justify-content-between">
              <div>
                {hasPermissionToAdd && (
                  <Button
                    className="me-2"
                    type="primary"
                    onClick={() => navigate('/pointshop/add')}
                  >
                    Add New PointShop
                  </Button>
                )}

                {hasPermissionToAddCategory && (
                  <Button type="primary" onClick={() => setOpenCategoryModal(true)}>
                    Add New Category
                  </Button>
                )}
              </div>
            </div>
          </div>

          <AddCategoryModal
            isModalOpen={openCategory}
            setIsModalOpen={setOpenCategoryModal}
          />

          <Table
            className="mt-3"
            loading={loading}
            columns={columns}
            dataSource={
              filteredRows
                ? filteredRows.map(el => ({
                    ...el,
                  }))
                : []
            }
            scroll={{ x: 500 }}
            bordered
          />

          <div className="d-flex justify-content-end">
            <Button
              onClick={() => {
                excelExport(
                  'PointShop-',
                  Array.isArray(
                    rowsData.rows.length > 0 ? rowsData.rows : loaderData.shopItems
                  )
                    ? rowsData.rows.length > 0
                      ? rowsData.rows
                      : loaderData.shopItems
                    : [rowsData.rows.length > 0 ? rowsData.rows : loaderData.shopItems],
                  [columns.map(col => col.title as string)],
                  columns
                );
              }}
              type="primary"
            >
              Download CSV
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

export default PointShopPage;
