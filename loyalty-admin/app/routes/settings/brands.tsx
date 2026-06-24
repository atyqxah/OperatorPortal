import { useEffect, useState } from 'react';

import { LoadingOutlined } from '@ant-design/icons';
import { useLoaderData, useNavigate, useOutletContext } from '@remix-run/react';
import { Button, Modal, Spin, Table, Tag, message } from 'antd';
import type { ColumnType } from 'antd/es/table';
import moment from 'moment';
import { OutletContext } from '~/utils/helpers';
import { Brand } from '@prisma/client';
import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';

const { UserPermissionNames } = require('../../consts/permissions');

interface Size {
  id: string;
  [key: string]: any; // Allow for other properties in the size object
}

interface SkuInfo {
  sizes: Size[];
}

interface Sku {
  id: string;
  name: string;
  brandId: string;
  companyId: string;
  createdAt: Date;
  info?: SkuInfo;
}

interface LoaderData {
  success: boolean;
  data: Brand[];
  skuData: Sku[];
  companyId: string;
  loader?: boolean;
  error?: string;
}

interface ViewListItem {
  key: string;
  format: string;
  size: Size;
  createdAt: string;
}

export const loader = async ({ request }: { request: Request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  try {
    if (!companyId) throw new Response('Invalid Company ID', { status: 401 });
    const brands = await prismaByCompany(companyId).brand.findMany({
      where: {
        companyId,
        deletedAt: null
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const skuData = await prismaByCompany(companyId).sku.findMany({
      where: {
        companyId,
      },
    });

    return {
      success: true,
      data: brands,
      skuData,
      companyId: companyId,
      loader: false,
    };
  } catch (error) {
    return {
      success: false,
      data: [],
      companyId: companyId,
      error: 'Internal Server Error',
    };
  }
};

function BrandsManagement() {
  const { permissions } = useOutletContext<OutletContext>();
  const navigate = useNavigate();
  const loaderData = useLoaderData<LoaderData>();

  const [viewList, setViewList] = useState<ViewListItem[]>([]);
  const [viewModal, setViewModal] = useState<boolean>(false);
  const [hasPermissionToAdd, setHasPermissionToaAdd] = useState<boolean>(false);
  const [hasPermissionToAddFormat, setHasPermissionToaAddFormat] =
    useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    setLoading(loaderData.loader ?? false);
  }, [loaderData.loader]);

  useEffect(() => {
    if (permissions && permissions.length) {
      const checkPermission = permissions.includes(UserPermissionNames.CAN_ADD_NEW_BRAND);
      const checkAddFormat = permissions.includes(UserPermissionNames.CAN_ADD_NEW_FORMAT);
      setHasPermissionToaAdd(checkPermission);
      setHasPermissionToaAddFormat(checkAddFormat);
    }
  }, [permissions]);

  const openView = (brandId: string): void => {
    let rowData = loaderData.skuData.filter(i => i.brandId === brandId);
    const resData: ViewListItem[] = [];

    rowData.forEach(each => {
      if (each.info) {
        each.info?.sizes.forEach(i => {
          const brandData: ViewListItem = {
            key: i.id,
            format: each?.name || '',
            size: i,
            createdAt: moment(each?.createdAt).format('DD-MM-YYYY'),
          };
          resData.push(brandData);
        });
      }
    });

    setViewList(resData);
    setViewModal(true);
  };

  useEffect(() => {
    if (!loaderData) return;
    if (loaderData.error) {
      message.error(loaderData.error);
    }
  }, [loaderData]);

  interface TableBrandItem {
    key: number;
    name: string;
    description: string;
    image: string | null;
    createdAt: moment.Moment;
    updatedAt: moment.Moment;
    id: string;
  }

  const columns: ColumnType<TableBrandItem>[] = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Image',
      dataIndex: 'image',
      key: 'image',
      render: (imageUrl: string, record: TableBrandItem) => {
        return <img src={imageUrl} alt={`Brand logo for ${record.name}`} className="img-width-5vw" />;
      },
    },
    {
      title: 'Created On',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: moment.Moment) => {
        return date.format('DD-MM-YYYY');
      },
    },
    {
      title: 'Updated On',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (date: moment.Moment) => {
        return date.format('DD-MM-YYYY');
      },
    },
    {
      title: 'View Brand Details',
      dataIndex: 'id',
      key: 'id',
      render: (id: string) => {
        return (
          <div key={id}>
            <Tag onClick={() => openView(id)} color="blue">
              View
            </Tag>
          </div>
        );
      },
    },
  ];

  const columnsView: ColumnType<ViewListItem>[] = [
    {
      title: 'Format',
      dataIndex: 'format',
      key: 'format',
    },
    {
      title: 'Size',
      dataIndex: 'size',
      key: 'size',
    },
    {
      title: 'Created On',
      dataIndex: 'createdAt',
      key: 'createdAt',
    },
  ];

  // Use the custom hook to handle permission check and redirection
  usePermissionRedirect(permissions, UserPermissionNames.CAN_VIEW_BRANDS);

  return (
    <>
      {loading ? (
        <div className="loader-container">
          <Spin indicator={<LoadingOutlined spin />} size="large" />
          <span>Loading...</span>
        </div>
      ) : (
        <div className="pt-3 pb-4 mx-5">
          <h4 className="mb-3">Brands Management</h4>

          <div className="d-flex">
            {hasPermissionToAdd ? (
              <Button
                className="me-2"
                type="primary"
                onClick={() => navigate('/brands/addbrand')}
              >
                Add New Brand
              </Button>
            ) : null}

            {hasPermissionToAddFormat ? (
              <Button type="primary" onClick={() => navigate('/brands/format/add')}>
                Add New Format (Size)
              </Button>
            ) : null}
          </div>

          <Table
            className="mt-3"
            loading={loading}
            columns={columns}
            dataSource={
              loaderData && loaderData.data
                ? loaderData.data.map((i, idx) => {
                    return {
                      key: idx,
                      name: i.name,
                      description: i.description,
                      image: i.imageUrl,
                      createdAt: moment(i.createdAt),
                      updatedAt: moment(i.updatedAt),
                      id: i.id,
                    };
                  })
                : []
            }
            scroll={{ x: 500 }}
            bordered
          />

          <Modal
            title={<>View Brand Details</>}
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
        </div>
      )}
    </>
  );
}

export default BrandsManagement;
