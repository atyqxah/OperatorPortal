import type React from 'react';
import { useEffect, useRef, useState } from 'react';

import {
  LoadingOutlined,
  MinusCircleOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { json, redirect } from '@remix-run/node';
import {
  Form,
  Link,
  useActionData,
  useLoaderData,
  useOutletContext,
  useSubmit,
} from '@remix-run/react';
import {
  Form as AntdForm,
  Button,
  Input,
  InputNumber,
  Select,
  Space,
  Spin,
  Table,
  message,
} from 'antd';

import { usePermissionRedirect } from '../../../hooks/usePermissionRedirect';
import authenticator from '../../../services/authenticator';
import { getSession } from '../../../session';
import { prismaByCompany } from '../../../utils/db.server';
import { excelExport, filterByValue } from '../../../utils/helpers';
import { logActivity } from '../../../utils/userActivity';
import {
  hasUniqueCodePermissions,
  uniqueCodeTabs,
} from '../../../utils/userPermissionFunc';
import { GenSetForm, columnGenList } from './GenSetForm';
import SingleGenForm from './SingleGenForm';
import { codesListHeaders, exportExcelSheet, queryCodeHeaders } from './uniqueCodeHelper';

const { UserPermissionNames } = require('../../../consts/permissions');
const { Search } = Input;

// Type definitions
interface LoaderData {
  tab: string;
  companyId: string;
  uniqueCodesByBatchId: any[];
  data: {
    fetchData: Array<{
      id: string;
      name: string;
      sku: Array<{
        id: string;
        name: string;
      }>;
    }>;
    batchList: any;
    genListId: any;
  };
  loader: boolean;
}

interface ActionData {
  success: boolean;
  loading: boolean;
  responseData?: any;
  multipleBatchCreateSuccess?: boolean;
  scanCode?: any;
  error?: string;
}

interface OutletContext {
  permissions: string[];
}

interface GenList {
  id: string;
  name: string;
}

// interface ScanCode {
//   comUserId: string;
//   code: string;
//   isScanned: boolean;
//   createdAt: string;
//   scannedAt: string;
//   scancode_batch?: {
//     name: string;
//     Sku?: {
//       name: string;
//     };
//   };
// }

interface MultipleBatchItem {
  genId: string;
  brandId: string;
  skuId: string;
  label: string;
  quantity: number;
  description?: string;
  prefix?: string;
  suffix?: string;
  url?: string;
}

export async function loader({ params, request }: { params: any; request: Request }) {
  const ucRequestUrl = process.env.UC_HTTPS;

  const ucHeaderHttp = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${process.env.UC_TOKEN}`,
  };

  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);

  if (!isAuthenticated) redirect('/');

  const companyId = session.get('companyId');
  const url = new URL(request.url);
  const tab = url.searchParams.get('tab') || uniqueCodeTabs.genSet;

  if (!companyId) throw new Response('Invalid Company ID', { status: 401 });

  try {
    let fetchData: any[] = [];
    let batchList: any = [];
    let genListId: any = [];
    let uniqueCodesByBatchId: any[] = [];

    if (tab === 'viewInstances') {
      const batchId = url.searchParams.get('batchId');
      const payload = JSON.stringify({
        companyId: companyId,
        batchId: batchId,
      });

      const response = await fetch(`${ucRequestUrl}/scancode/getscancode`, {
        method: 'POST',
        headers: ucHeaderHttp,
        body: payload,
      });
      const responseData = await response.json();
      if (!response.ok) {
        return message.error('Network response was not ok');
      }
      uniqueCodesByBatchId = responseData.message;
    }

    if (tab === uniqueCodeTabs.singleGen || tab === uniqueCodeTabs.multipleGen) {
      // Fetch Brands and Skus based on companyId
      fetchData = await prismaByCompany(companyId).brand.findMany({
        where: { companyId },
        select: {
          id: true,
          name: true,
          sku: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
      const payload = { companyId: companyId };
      const response = await fetch(`${ucRequestUrl}/scancode/genlist`, {
        method: 'POST',
        headers: ucHeaderHttp,
        body: JSON.stringify(payload),
      });
      genListId = await response.json();

      if (!response.ok) {
        throw new Error(genListId.error || 'API request failed');
      }
    } else if (tab === uniqueCodeTabs.genList) {
      const payload = { companyId: companyId };
      const response = await fetch(`${ucRequestUrl}/scancode/batchlist`, {
        method: 'POST',
        headers: ucHeaderHttp,
        body: JSON.stringify(payload),
      });
      batchList = await response.json();

      if (!response.ok) {
        throw new Error(batchList.error || 'API request failed');
      }
    }
    return json({
      tab,
      companyId,
      uniqueCodesByBatchId,
      data: {
        fetchData,
        batchList,
        genListId,
      },
      loader: false,
    });
  } catch (e) {
    console.error(e);
    throw new Response('Internal Server Error', { status: 500 });
  }
}

export const action = async ({ request }: { request: Request }) => {
  const ucRequestUrl = process.env.UC_HTTPS;

  const ucHeaderHttp = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${process.env.UC_TOKEN}`,
  };

  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  if (!companyId) throw new Response('Invalid Company ID', { status: 401 });
  if (request.method === 'POST') {
    let errorMessage;
    try {
      const formData = await request.formData();
      const formType = formData.get('formType') as string;
      console.log('formType', formType);

      if (formType === 'genSet') {
        const dataGenSet = {
          name: formData.get('name') as string,
          codeLength: Number(formData.get('codeLength')),
          includeUpperCase: formData.get('includeUpperCase') === 'true',
          includeNumber: formData.get('includeNumber') === 'true',
          includeSymbol: formData.get('includeSymbol') === 'true',
          excludeArray: (formData.get('excludeArray') as string)?.split(','),
          allowDuplicate: formData.get('allowDuplicate') === 'true',
          prefix: formData.get('prefix') as string,
          suffix: formData.get('suffix') as string,
        };
        const payload = {
          companyId: companyId,
          data: [dataGenSet],
        };
        const response = await fetch(`${ucRequestUrl}/scancode/creategenset`, {
          method: 'POST',
          headers: ucHeaderHttp,
          body: JSON.stringify(payload),
        });
        const responseData = await response.json();

        if (responseData.name) {
          return json({
            success: false,
            loading: false,
            responseData: responseData,
          });
        }
        return json({ success: true, loading: false, responseData });
      } else if (formType === 'singleGen') {
        const dataGen = {
          brandId: formData.get('brandId') as string,
          genId: formData.get('genId') as string,
          skuId: formData.get('skuId') as string,
          label: formData.get('label') as string,
          prefix: formData.get('prefix') as string,
          suffix: formData.get('suffix') as string,
          quantity: Number(formData.get('quantity')),
          description: formData.get('description') as string,
          url: formData.get('url') as string,
        };
        const payload = {
          companyId: companyId,
          data: [dataGen],
        };

        // Make the POST request to the external API
        const response = await fetch(`${ucRequestUrl}/scancode/generate`, {
          method: 'POST',
          headers: ucHeaderHttp,
          body: JSON.stringify(payload),
        });
        const responseData = await response.json();
        errorMessage = responseData;

        if (responseData.name) {
          return json({
            success: false,
            loading: false,
            responseData: responseData,
          });
        }
        return json({ success: true, loading: false, responseData });
      } else if (formType === 'multipleBatches') {
        const multipleBatch = (await formData.get('data')) as string;
        const payloadData = {
          companyId: companyId,
          data: JSON.parse(multipleBatch),
        };
        const response = await fetch(`${ucRequestUrl}/scancode/generate`, {
          method: 'POST',
          headers: ucHeaderHttp,
          body: JSON.stringify(payloadData),
        });

        const responseData = await response.json();
        errorMessage = responseData;

        if (responseData.name) {
          return json({
            success: false,
            loading: false,
            responseData: responseData,
          });
        }

        return json({
          success: true,
          responseData,
          multipleBatchCreateSuccess: true,
          loading: false,
        });
      } else if (formType === 'queryCode') {
        const code = formData.get('code') as string;
        const payload = {
          companyId: companyId,
          code,
        };
        const response = await fetch(`${ucRequestUrl}/scancode/getcode`, {
          method: 'POST',
          headers: ucHeaderHttp,
          body: JSON.stringify(payload),
        });
        const responseData = await response.json();

        if (responseData.name) {
          return json({
            success: false,
            loading: false,
            responseData: responseData,
          });
        }

        return json({
          success: true,
          loading: false,
          responseData: responseData,
          scanCode: responseData.data,
        });
      } else {
        return json({
          success: false,
          loading: false,
          error: 'error form type selection',
        });
      }
    } catch (error) {
      return json({
        success: false,
        loading: false,
        responseData: errorMessage,
      });
    }
  }

  return json({
    success: false,
    loading: false,
    error: 'Invalid request method',
  });
};

export default function CustomersDashboardPage() {
  const { permissions } = useOutletContext<OutletContext>();
  const [antdForm] = AntdForm.useForm();
  const {
    data,
    tab: tabSelection,
    uniqueCodesByBatchId,
    loader,
  } = useLoaderData<LoaderData>();
  const { multipleBatchCreateSuccess, loading, scanCode } =
    useActionData<ActionData>() || {};
  const formRef = useRef<HTMLFormElement>(null);
  const actionData = useActionData<ActionData>();
  const [excludeArray, setExcludeArray] = useState<string[]>([]);
  const [searchText, setSearchText] = useState<string>('');
  const [initialRowsData, setInitialRowsData] = useState<any[]>([]);
  const [rowsData, setRowsData] = useState<any[]>([]);
  const [skuData, setSkuData] = useState<Array<{ id: string; name: string }>>([]);
  const [uniqueCodeTabsPermissions, setUniqueCodeTabsPermissions] = useState<string[]>(
    []
  );
  const [isloading, setisLoading] = useState<boolean>(true);

  useEffect(() => {
    setisLoading(loader);
  }, [loader]);

  useEffect(() => {
    if (permissions) {
      const cusPermissions = hasUniqueCodePermissions(permissions);
      if (cusPermissions.length) {
        setUniqueCodeTabsPermissions(cusPermissions);
      }
    }
  }, [permissions]);

  useEffect(() => {
    if (multipleBatchCreateSuccess) {
      antdForm.resetFields();
    }
  }, [multipleBatchCreateSuccess, antdForm]);

  useEffect(() => {
    if (!data) return;

    setRowsData(data?.batchList.message);
    setInitialRowsData(data?.batchList.message);
  }, [data]);

  useEffect(() => {
    if (!uniqueCodesByBatchId || !uniqueCodesByBatchId?.length) return;
    setRowsData(uniqueCodesByBatchId);
    setInitialRowsData(uniqueCodesByBatchId);
  }, [uniqueCodesByBatchId]);

  useEffect(() => {
    if (!actionData) return;
    if (actionData?.success) {
      message.success(actionData?.responseData?.message);
      if (formRef.current) {
        formRef.current.reset();
      }
      const activityMessage = `${actionData?.responseData?.message} at Code Generator Page.`;
      logActivity(activityMessage);
    } else {
      message.error(actionData?.responseData?.message);
      if (formRef.current) {
        formRef.current.reset();
      }
    }
  }, [actionData]);

  const handleArrayChange = (value: string[]): void => {
    setExcludeArray(value);
  };

  function searchBarOnChange(value: string): void {
    setSearchText(value);

    if (!value) {
      setSearchText('');
      setRowsData(initialRowsData);
    } else {
      const filteredData = filterByValue(initialRowsData, value);

      if (filteredData.length) {
        setRowsData(filteredData);
      } else {
        setRowsData([]);
      }
    }
  }

  const onSearch = (): void => {
    if (!searchText) return;
  };

  const submit = useSubmit();
  const handleClickMultipleBatches = (): void => {
    const antdData = antdForm.getFieldsValue();
    if (!antdData?.multipleBatches?.length) return;

    const mapData = antdData.multipleBatches.map((data: MultipleBatchItem) => {
      return {
        ...data,
        prefix: data.prefix || '',
        suffix: data.suffix || '',
        url: data.url || '',
      };
    });

    const formData = new FormData();
    formData.append('formType', 'multipleBatches');
    formData.append('data', JSON.stringify(mapData));

    submit(formData, {
      method: 'post',
      encType: 'multipart/form-data',
    });
  };

  const searchCode = (ucCode: string): void => {
    if (!ucCode) return;

    const formData = new FormData();
    formData.append('formType', 'queryCode');
    formData.append('code', ucCode);

    submit(formData, {
      method: 'post',
      encType: 'multipart/form-data',
    });
  };

  // Use the custom hook to handle permission check and redirection
  usePermissionRedirect(permissions, UserPermissionNames.CAN_VIEW_CODE_GENERATOR);

  const handleDownload = (): void => {
    try {
      // Pass undefined for utils and writeFile, as excelExport ignores them for CSV
      exportExcelSheet(rowsData, excelExport, {} as any, {} as any);
      const activityMessage = `Downloaded Instances Manual Report at Code Generator Management Page.`;
      logActivity(activityMessage);
    } catch (error) {
      console.error('Error during download:', error);
    }
  };

  return (
    <>
      {isloading ? (
        <div className="loader-container">
          <Spin indicator={<LoadingOutlined spin />} size="large" />
          <span>Loading...</span>
        </div>
      ) : (
        <div className="setting-container">
          <div className="setting-layout">
            <div className="setting-card-layout">
              <div className="d-flex">
                {uniqueCodeTabsPermissions.map((eachTab, idx) => {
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

              <div>
                {tabSelection === uniqueCodeTabs.genSet && (
                  <GenSetForm
                    data={data}
                    Form={Form}
                    ref={formRef}
                    handleArrayChange={handleArrayChange}
                    excludeArray={excludeArray.join(',')}
                    loading={loading || false}
                    permissions={permissions}
                  />
                )}
                {tabSelection === uniqueCodeTabs.singleGen && (
                  <SingleGenForm
                    data={data}
                    Form={Form}
                    ref={formRef}
                    loading={loading || false}
                    setSkuData={setSkuData}
                    skuData={skuData}
                    permissions={permissions}
                  />
                )}
                {tabSelection === uniqueCodeTabs.multipleGen && (
                  <div className="mx-3 my-3">
                    <h3>Multiple Code Batches Generation</h3>

                    <AntdForm
                      form={antdForm}
                      className="mt-3"
                      name="multipleBatches"
                      autoComplete="off"
                      layout="vertical"
                      onFinish={handleClickMultipleBatches}
                    >
                      <AntdForm.List name="multipleBatches">
                        {(fields, { add, remove }) => (
                          <>
                            {fields.map(({ key, name, ...restField }, index) => (
                              <Space
                                key={key}
                                className="d-flex flex-wrap  border mb-3 p-3"
                                align="baseline"
                              >
                                <AntdForm.Item
                                  {...restField}
                                  name={[name, 'genId']}
                                  label={index === 0 ? 'Select Gen-Set' : ''}
                                  rules={[
                                    {
                                      required: true,
                                      message: 'Missing genId',
                                    },
                                  ]}
                                  className="width-140"
                                >
                                  <Select
                                    showSearch
                                    placeholder="Search to Select"
                                    optionFilterProp="label"
                                    filterSort={(optionA, optionB) =>
                                      String(optionA?.label ?? '')
                                        .toLowerCase()
                                        .localeCompare(
                                          String(optionB?.label ?? '').toLowerCase()
                                        )
                                    }
                                    options={data?.genListId?.genlists.map(
                                      (list: GenList) => {
                                        return {
                                          value: list.id,
                                          label: list.name || list.id,
                                        };
                                      }
                                    )}
                                  />
                                </AntdForm.Item>

                                <AntdForm.Item
                                  {...restField}
                                  name={[name, 'brandId']}
                                  label={index === 0 ? 'Brand' : ''}
                                  rules={[
                                    {
                                      required: true,
                                      message: 'Missing brandId',
                                    },
                                  ]}
                                  className="width-230"
                                >
                                  <Select
                                    showSearch
                                    placeholder="Search to Select"
                                    optionFilterProp="label"
                                    filterSort={(optionA, optionB) =>
                                      (optionA?.label ?? '')
                                        .toLowerCase()
                                        .localeCompare(
                                          (optionB?.label ?? '').toLowerCase()
                                        )
                                    }
                                    onChange={(e: string) => {
                                      const brandId = e;
                                      const brand = data?.fetchData.find(
                                        brand => brand.id === brandId
                                      );
                                      setSkuData(brand?.sku || []);
                                    }}
                                    options={data?.fetchData?.map(brand => {
                                      return {
                                        value: brand.id,
                                        label: brand.name,
                                      };
                                    })}
                                  />
                                </AntdForm.Item>

                                <AntdForm.Item
                                  {...restField}
                                  name={[name, 'skuId']}
                                  label={index === 0 ? 'Sku' : ''}
                                  rules={[
                                    {
                                      required: true,
                                      message: 'Missing skuId',
                                    },
                                  ]}
                                  className="width-200"
                                >
                                  <Select
                                    showSearch
                                    placeholder="Search to Select"
                                    optionFilterProp="label"
                                    filterSort={(optionA, optionB) =>
                                      (optionA?.label ?? '')
                                        .toLowerCase()
                                        .localeCompare(
                                          (optionB?.label ?? '').toLowerCase()
                                        )
                                    }
                                    options={skuData?.map(sku => ({
                                      value: sku.id,
                                      label: sku.name,
                                    }))}
                                  />
                                </AntdForm.Item>

                                <AntdForm.Item
                                  {...restField}
                                  name={[name, 'label']}
                                  label={index === 0 ? 'Name' : ''}
                                  rules={[
                                    {
                                      required: true,
                                      message: 'Label is required',
                                    },
                                  ]}
                                >
                                  <Input placeholder="Label " />
                                </AntdForm.Item>
                                <AntdForm.Item
                                  {...restField}
                                  name={[name, 'quantity']}
                                  label={index === 0 ? 'Quantity' : ''}
                                  rules={[
                                    {
                                      required: true,
                                      message: 'Quantity is required',
                                      type: 'number',
                                    },
                                  ]}
                                >
                                  <InputNumber min={1} placeholder="Quantity" />
                                </AntdForm.Item>

                                <Space key={key} className="d-flex" align="baseline">
                                  <AntdForm.Item
                                    {...restField}
                                    name={[name, 'description']}
                                    label={index === 0 ? 'Description' : ''}
                                    rules={[
                                      {
                                        required: false,
                                        message: 'Description is required',
                                      },
                                    ]}
                                  >
                                    <Input placeholder="Description" />
                                  </AntdForm.Item>

                                  <AntdForm.Item
                                    {...restField}
                                    name={[name, 'prefix']}
                                    label={index === 0 ? 'Prefix' : ''}
                                    rules={[
                                      {
                                        required: false,
                                      },
                                    ]}
                                  >
                                    <Input
                                      placeholder="Prefix"
                                      onInput={(e: React.FormEvent<HTMLInputElement>) =>
                                        ((e.target as HTMLInputElement).value = (
                                          e.target as HTMLInputElement
                                        ).value.toUpperCase())
                                      }
                                    />
                                  </AntdForm.Item>
                                  <AntdForm.Item
                                    {...restField}
                                    name={[name, 'suffix']}
                                    label={index === 0 ? 'Suffix' : ''}
                                    rules={[
                                      {
                                        required: false,
                                      },
                                    ]}
                                  >
                                    <Input
                                      placeholder="Suffix"
                                      onInput={(e: React.FormEvent<HTMLInputElement>) =>
                                        ((e.target as HTMLInputElement).value = (
                                          e.target as HTMLInputElement
                                        ).value.toUpperCase())
                                      }
                                    />
                                  </AntdForm.Item>
                                  <AntdForm.Item
                                    {...restField}
                                    name={[name, 'url']}
                                    label={index === 0 ? 'Url' : ''}
                                    rules={[
                                      {
                                        required: false,
                                      },
                                    ]}
                                  >
                                    <Input placeholder="Url" />
                                  </AntdForm.Item>
                                </Space>
                                <MinusCircleOutlined onClick={() => remove(name)} />
                              </Space>
                            ))}
                            <AntdForm.Item>
                              <Button
                                type="dashed"
                                onClick={() => add()}
                                block
                                icon={<PlusOutlined />}
                              >
                                Add Batch Generation
                              </Button>
                            </AntdForm.Item>
                          </>
                        )}
                      </AntdForm.List>

                      {permissions?.includes(
                        UserPermissionNames.CAN_CREATE_MULTIPLE_GEN_BATCH
                      ) && (
                        <AntdForm.Item>
                          <Button
                            loading={loading}
                            className="custom-md-button"
                            htmlType="submit"
                          >
                            Submit
                          </Button>
                        </AntdForm.Item>
                      )}
                    </AntdForm>
                  </div>
                )}
                {tabSelection === uniqueCodeTabs.genList && (
                  <div>
                    <h3 className="text-center py-2">Code Batch List</h3>
                    <Input
                      prefix={<SearchOutlined />}
                      className="width-250"
                      placeholder="Search"
                      value={searchText}
                      onChange={e => searchBarOnChange(e.target.value)}
                      onPressEnter={onSearch}
                    />
                    <Table
                      className="mt-2"
                      columns={columnGenList}
                      dataSource={
                        rowsData
                          ? rowsData.map((i, idx) => {
                              return {
                                key: idx,
                                id: i.id,
                                genSetName: i.Gensetting?.name,
                                skuName: i.Sku?.name,
                                ...i,
                              };
                            })
                          : []
                      }
                      scroll={{ x: 500 }}
                      bordered
                    />

                    <div>
                      <h4 className="py-2">Query Code</h4>
                      <Search
                        placeholder="input search text"
                        allowClear
                        enterButton="Search"
                        size="large"
                        onSearch={(e: string) => {
                          searchCode(e);
                        }}
                        className="width-300"
                      />
                      <Table
                        className="mt-2"
                        columns={queryCodeHeaders}
                        dataSource={
                          scanCode
                            ? [
                                {
                                  key: 1,
                                  comUserId: scanCode.comUserId,
                                  code: scanCode.code,
                                  isScanned: scanCode.isScanned ? 'Scanned' : 'Available',
                                  createdAt: scanCode.createdAt
                                    ? new Date(scanCode.createdAt).toLocaleString()
                                    : '-',
                                  scannedAt: scanCode.scannedAt
                                    ? new Date(scanCode.scannedAt).toLocaleString()
                                    : '-',
                                  batchName: scanCode.scancode_batch?.name,
                                  skuName: scanCode.scancode_batch?.Sku?.name,
                                },
                              ]
                            : []
                        }
                        scroll={{ x: 500 }}
                        bordered
                      />
                    </div>
                  </div>
                )}

                {tabSelection === 'viewInstances' && (
                  <div>
                    <h3 className="text-center py-2">Code Generator Management</h3>
                    <Input
                      prefix={<SearchOutlined />}
                      className="width-250"
                      placeholder="Search"
                      value={searchText}
                      onChange={e => searchBarOnChange(e.target.value)}
                      onPressEnter={onSearch}
                    />
                    <Table
                      className="mt-2"
                      columns={codesListHeaders}
                      dataSource={
                        rowsData?.length
                          ? rowsData.map((code, idx) => {
                              return {
                                key: idx,
                                number: idx + 1,
                                code: code.code,
                                isScanned: code.isScanned ? 'Scanned' : 'Available',
                                scannedAt: code.scannedAt
                                  ? new Date(code.scannedAt).toLocaleString()
                                  : '-',
                              };
                            })
                          : []
                      }
                      scroll={{ x: 500 }}
                      bordered
                      footer={() => (
                        <div>
                          <Button
                            className="br-button me-3"
                            onClick={handleDownload}
                            type="primary"
                          >
                            Download Excel
                          </Button>
                          <span className="ms-5">
                            {rowsData?.length ? `1 of ${rowsData.length}` : ''}
                          </span>
                        </div>
                      )}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
