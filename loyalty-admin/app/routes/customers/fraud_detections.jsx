import { useEffect, useState } from 'react';

import { EditOutlined, SearchOutlined, LoadingOutlined } from '@ant-design/icons';
import { FraudcaseStatus, FraudcaseType } from '@prisma/client';
import { json, redirect } from '@remix-run/node';
import {
  Link,
  useLoaderData,
  useLocation,
  useNavigate,
  useOutletContext,
} from '@remix-run/react';
import { Form, Input, Modal, Select, Table, Tag, message, Spin } from 'antd';
import moment from 'moment';

import { getCustomerFraudCases } from '../../controller/customers.controller';
import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import authenticator from '../../services/authenticator';
import { getSession } from '../../session';
import { colorRender, filterByValue, sorterFunc } from '../../utils/helpers';

const { UserPermissionNames } = require('../../consts/permissions');
const ROUTE_NAME = 'Customers Fraud Detection';

// SEO metadata
export const meta = () => {
  return [{ title: ROUTE_NAME }, { name: ROUTE_NAME, content: `${ROUTE_NAME} list` }];
};

const colors = colorRender();
const headerColumns = [
  { dataIndex: 'name', title: 'Name', width: '10%' },
  { dataIndex: 'phone', title: 'Phone', width: '10%' },
  { dataIndex: 'email', title: 'Email', width: '10%' },
  {
    dataIndex: 'history',
    title: 'View History',
    width: '10%',
  },
  { dataIndex: 'type', title: 'Fraud Case Type', width: '10%' },
  { dataIndex: 'status', title: 'Status', width: '10%' },
  { dataIndex: 'action', title: 'Action', width: '10%' },
  {
    dataIndex: 'remark',
    title: 'Remark',
    width: '10%',
    render: text => {
      return (
        <div>
           {text && text.length
          ? text[text.length - 1] 
          : ''}
        </div>
      );
    },
  },
  {
    dataIndex: 'firstHappenedDate',
    title: 'First Happened Date',
    width: '10%',
    render: text => {
      return <div>{text ? moment(text).format('DD/MM/YYYY') : ''}</div>;
    },
  },
  {
    dataIndex: 'lastHappenedDate',
    title: 'Last Happened Date',
    width: '10%',
    render: text => {
      return <div>{text ? moment(text).format('DD/MM/YYYY') : ''}</div>;
    },
  },
  {
    dataIndex: 'lastScannedDate',
    title: 'Last Scanned Date',
    width: '10%',
    render: text => {
      return <div>{text ? moment(text).format('DD/MM/YYYY') : ''}</div>;
    },
  },
];
// backend
export async function loader({ request, search }) {
  const session = await getSession(request.headers.get('Cookie'));
  const isAuthenticated = authenticator.isAuthenticated(session);

  if (!isAuthenticated) {
    return redirect('/');
  }

  const companyId = session.get('companyId');
  // Parse the URL to extract the search parameters
  const url = new URL(request.url);
  const status = url.searchParams.get('status') || 'ACTIVE'; // Default to 'ACTIVE' if not provided
  const type = url.searchParams.get('type') || ''; // Default to '' if not provided
  const data = await getCustomerFraudCases({ companyId, status, type });

  return json({
    fraudCaseData: data.data,
    companyId,
    fraudCaseType: type,
    fraudCaseStatus: status,
    loader: false,
  });
}
// frontend
export default function CustomersPage() {
  const { permissions } = useOutletContext();
  const { fraudCaseData, fraudCaseType, fraudCaseStatus, loader } = useLoaderData();
  const navigate = useNavigate();
  const location = useLocation();
  const { search } = location;
  const [searchText, setSearchText] = useState('');
  const [initialRowsData, setInitialRowsData] = useState([]);
  const [rowsData, setRowsData] = useState({
    rows: [],
    columns: headerColumns,
  });
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [selectedFraudCase, setSelectedFraudCase] = useState(null);
  // const [isUserModalVisible, setUserIsModalVisible] = useState(false)
  const [hasPermissionToEdit, setHasPermissionToEdit] = useState(false);
  const [hasPermissionToView, setHasPermissionToView] = useState(false);
  const [loading, setLoading] = useState(true);

  // console.log('fraudCaseData ----', fraudCaseData)

  useEffect(() => {
    setLoading(loader);
  }, [loader]);

  useEffect(() => {
    if (permissions && permissions.length) {
      const checkPermission = permissions.includes(
        UserPermissionNames.CAN_EDIT_FRAUD_REPORT
      );
      const checkPermissionToView = permissions.includes(
        UserPermissionNames.CAN_VIEW_FRAUD_DETAILS
      );
      setHasPermissionToView(checkPermissionToView);
      setHasPermissionToEdit(checkPermission);
    }
  }, [permissions]);

  useEffect(() => {
    const headerArr = [];
    const addSorter = headerColumns.map(head => {
      if (head.dataIndex === 'action') return head;
      headerArr.push(head.title);

      return {
        ...head,
        sorter: (a, b) => sorterFunc(a, b, head),
      };
    });

    if (fraudCaseData && fraudCaseData?.length) {
      const allReceipts = fraudCaseData.map((fraud, idx) => {
        return {
          ...fraud,
          name: fraud.companyUser?.name ?? 'N/A',
          phone: fraud.companyUser?.phone ?? 'N/A',
          email: fraud.companyUser?.email ?? 'N/A',
          companyUserStatus: fraud.companyUser?.status ?? 'N/A',
          history: (
            <div>
              {fraud.FraudCaseHistory &&
                fraud.FraudCaseHistory.length &&
                hasPermissionToView ? (
                <Link to={`/customers/fraud-detection/${fraud.id}?type=${fraud.setting.type}`}>
                  View More
                </Link>
              ) : null}
            </div>
          ),
          action: hasPermissionToEdit ? (
            <div
              className="cursor-pointer"
              onClick={() => {
                setIsModalVisible(true);
                setSelectedFraudCase(fraud);
              }}
            >
              <EditOutlined />
            </div>
          ) : null,
        };
      });
      setInitialRowsData(allReceipts);
      setRowsData({ rows: allReceipts, columns: addSorter });
    } else {
      setRowsData({ rows: [], columns: addSorter });
    }
  }, [fraudCaseData, hasPermissionToView, hasPermissionToEdit]);

  // Use the custom hook to handle permission check and redirection
  usePermissionRedirect(permissions, UserPermissionNames.CAN_VIEW_FRAUD_REPORT);

  const filterStatus = Object.keys(FraudcaseStatus).map(each => ({
    key: each,
    label: each,
  }));

  const filterTypes = Object.keys(FraudcaseType).map(each => ({
    key: each,
    label: each,
  }));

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
  const onSearch = e => {
    if (!searchText) return;
  };

  const handleFraudStatusModalSubmit = async values => {
    try {
      const response = await fetch('/api/fraud_detection', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fraudId: selectedFraudCase.id,
          status: values.status,
          remarks: values.remarks,
          comUserId: selectedFraudCase.companyUser.id,
        }),
      });

      const userUpdated = await response.json();
      if (userUpdated.success) {
        form.resetFields();
        message.success(userUpdated.message || 'Fraud status updated successfully');
        setIsModalVisible(false);
        navigate(location.pathname + location.search, { replace: true });
      } else {
        message.error('Failed to update user status');
      }
    } catch (error) {
      console.error('Error in updateFraud: -------', error);
      message.error(error.message || 'Failed to update user status');
    }
  };

  const handleOnChangePage = (status, type, value) => {
    const params = new URLSearchParams(search);
    // Update or remove the 'status' parameter
    if (status) {
      params.set('status', value);
    } else {
      params.delete('status');
    }

    // Update or remove the 'type' parameter
    if (type && value) {
      params.set('type', value);
    } else {
      params.delete('type');
    }

    // Navigate with the updated query string
    navigate({
      pathname: '/customers/fraud-detections',
      search: params.toString(), // Serialize the updated query string
    });

    // todo query the data again
  };

  // const handleUserModalSubmit = async values => {
  //   try {
  //     const response = await fetch('/api/customer_care', {
  //       method: 'PATCH',
  //       headers: {
  //         'Content-Type': 'application/json'
  //       },
  //       body: JSON.stringify({
  //         comUserId: selectedFraudCase.companyUser.id,
  //         status: values.userStatus,
  //         remarks: values.remarks
  //       })
  //     })
  //     console.log('hello there-', {
  //       comUserId: selectedFraudCase.companyUser.id,
  //       status: values.userStatus,
  //       remarks: values.remarks
  //     })

  //     const userUpdated = await response.json()
  //     if (userUpdated.success) {
  //       message.success('User status updated successfully')
  //       setUserIsModalVisible(false)
  //       if (userUpdated.userData) {
  //         navigate({
  //           pathname: '/customers/fraud-detections',
  //           search: '?updated=true'
  //         })
  //       }
  //     } else {
  //       message.error('Failed to update user status')
  //     }
  //   } catch (error) {
  //     console.error('Error in updateCustomerStatus: -------', error)
  //     message.error(error.message || 'Failed to update user status')
  //   }
  // }

  // ClientOnly is a component that only renders on the client. (not SSR)
  return (
    <>
    {loading ? 
        <div className='loader-container'>
          <Spin indicator={<LoadingOutlined spin />} size="large" /> 
          <span>Loading...</span>
        </div>
    : (
        <div className="p-3">
          <div>
            <h1>{ROUTE_NAME}</h1>
          </div>

          <div className="d-flex mt-4">
            <div className="width-300">
              <Input
                prefix={<SearchOutlined />}
                onChange={e => searchBarOnChange(e.target.value)}
                placeholder="Search"
                value={searchText}
                onPressEnter={onSearch}
              />
            </div>
            <div>
              <Select
                defaultValue={fraudCaseStatus || filterStatus[0].key}
                className="width-200 ms-3"
                onChange={e => handleOnChangePage('status', '', e)}
                options={[
                  { label: 'All', value: 'All' },
                  ...filterStatus.map(({ key, label }) => ({
                    label: label,
                    value: key,
                  })),
                ]}
              />
            </div>
            <div>
              <Select
                className="ms-3"
                placeholder="Fraud Type"
                style={{ minWidth: '200px', width: 'auto' }}
                onChange={e => handleOnChangePage('', 'type', e)}
                defaultValue={fraudCaseType || ''}
                options={[
                  { value: '', label: 'Fraud Type' },
                  ...filterTypes.map(({ key, label }) => ({
                    label: label,
                    value: key,
                  })),
                ]}
              />
            </div>
          </div>
          <div className="mt-4">
            <Table
              rowKey="id"
              loading={loading}
              columns={rowsData.columns}
              dataSource={rowsData.rows}
              scroll={{ x: 1000 }}
            />
          </div>

          <Modal
            title={`Edit Status`}
            open={isModalVisible}
            onCancel={() => setIsModalVisible(false)}
            onOk={() => form.submit()}
            okText="Save"
            cancelText="Cancel"
          >
            <Form
              form={form}
              layout="vertical"
              onFinish={handleFraudStatusModalSubmit}
              initialValues={{ status: selectedFraudCase?.status }}
            >
              <Form.Item
                name="status"
                label="Status"
                rules={[{ required: true, message: 'Please select a status' }]}
              >
                <Select placeholder="Select a status">
                  {filterStatus.map(status => (
                    <Select.Option key={status.key} value={status.key}>
                      {status.key}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item name="remarks" label="Remarks" rules={[{ required: false }]}>
                <Input.TextArea rows={4} placeholder="Enter remarks here..." />
              </Form.Item>
            </Form>
          </Modal>

          {/* <Modal
            title={`Edit Status for ${
              selectedFraudCase?.companyUser?.name || 'User'
            }`}
            open={isUserModalVisible}
            onCancel={() => setUserIsModalVisible(false)}
            onOk={() => form.submit()}
            okText="Save"
            cancelText="Cancel"
            maskClosable={false}
          >
            <Form
              form={form}
              layout="vertical"
              onFinish={handleUserModalSubmit}
              initialValues={{
                userStatus: selectedFraudCase?.companyUser?.status,
                remarks: ''
              }}
            >
              <Form.Item
                name="userStatus"
                label="Status"
                rules={[{ required: true, message: 'Please select a status' }]}
              >
                <Select placeholder="Select a status">
                  {Object.keys(StatusActive).map(status => (
                    <Select.Option key={status} value={status}>
                      {status}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item
                name="remarks"
                label="Remarks"
                rules={[{ required: false }]}
              >
                <Input.TextArea rows={4} placeholder="Enter remarks here..." />
              </Form.Item>
            </Form>
          </Modal> */}
        </div>
      )}
    </>
  );
}
