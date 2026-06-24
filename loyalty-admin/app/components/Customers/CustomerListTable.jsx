/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';

import { StatusActive } from '@prisma/client';
import { Link, useOutletContext } from '@remix-run/react';
import { Badge, Button, Form, Input, Modal, Select, Table, message } from 'antd';
import moment from 'moment';

import { UserPermissionNames } from '../../consts/permissions';

export default function CustomersListTable(props) {
  const { permissions } = useOutletContext();
  const { data, onChangePage = () => {}, pagination, loading } = props;
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userData, setUserData] = useState([]);

  const [hasPermissionToEditStatus, setHasPermissionToEditStatus] = useState(false);

  useEffect(() => {
    if (permissions && permissions.length) {
      const checkPermission = permissions.includes(
        UserPermissionNames.CAN_EDIT_USER_STATUS
      );
      setHasPermissionToEditStatus(checkPermission);
    }
  }, [permissions]);

  useEffect(() => {
    if (data) {
      setUserData(data);
    }
  }, [data]);

  const handleEditClick = record => {
    setSelectedUser(record);
    setIsModalVisible(true);
  };

  const handleModalCancel = () => {
    setSelectedUser(null);
    setIsModalVisible(false);
  };

  const handleModalSubmit = async values => {
    try {
      const response = await fetch('/api/customer_care', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          comUserId: selectedUser.id,
          status: values.status,
          remarks: values.remarks,
        }),
      });

      const userUpdated = await response.json();
      if (userUpdated.success) {
        message.success('User status updated successfully');
        setIsModalVisible(false);
        if (userUpdated.userData) {
          setUserData([userUpdated.userData]);
        }
      } else {
        message.error('Failed to update user status');
      }
    } catch (error) {
      console.error('Error in updateCustomerStatus: -------', error);
      message.error(error.message || 'Failed to update user status');
    }
  };

  const columns = [
    // Run no.
    {
      dataIndex: 'key',
      title: 'No.',
      width: '5%',
      render: (text, record, index) => {
        return <span>{index + 1 + (pagination.page - 1) * pagination.pageSize}</span>;
      },
    },
    {
      dataIndex: 'name',
      title: 'Name',
      width: '10%',
      render: (text, record) => {
        return (
          <Link to={`/customers/customer/${record.id}`}>
            {record?.name.trim().length ? record?.name : 'N/A'}
          </Link>
        );
      },
    },
    { dataIndex: 'phone', title: 'Phone', width: '10%' },
    { dataIndex: 'email', title: 'Email', width: '10%' },
    {
      dataIndex: 'status',
      title: 'Status',
      width: '15%',
      render: (text, record) => {
        const statusText = {
          ACTIVE: <Badge status="success" text="Active" />,
          INACTIVE: <Badge status="default" text="Inactive" />,
          DEACTIVATED: <Badge status="warning" text="Deactivated" />,
          SUSPENDED: <Badge status="error" text="Suspended" />,
        };
        return (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            {statusText[text] || <Badge status="default" text="Unknown" />}
            {hasPermissionToEditStatus ? (
              <Button type="link" onClick={() => handleEditClick(record)}>
                Edit
              </Button>
            ) : null}
          </div>
        );
      },
    },
    {
      dataIndex: 'registerSource',
      title: 'Register Source',
      width: '20%',
      render: value => {
        const tryParse = v => {
          if (typeof v === 'string') {
            try {
              return JSON.parse(v);
            } catch {
              return v;
            }
          }
          return v;
        };
        const isPlainObject = v => v && typeof v === 'object' && !Array.isArray(v);

        const renderValue = val => {
          const data = tryParse(val);

          if (Array.isArray(data)) {
            const items = data.filter(v => v != null && v !== '');
            if (!items.length) return 'N/A';
            return (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {items.map((item, idx) => (
                  <li key={idx}>
                    {isPlainObject(item) || Array.isArray(item)
                      ? renderValue(item)
                      : String(item)}
                  </li>
                ))}
              </ul>
            );
          }

          if (isPlainObject(data)) {
            const entries = Object.entries(data).filter(
              ([_, v]) => v != null && v !== ''
            );
            if (!entries.length) return 'N/A';
            return (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {entries.map(([k, v]) => (
                  <li key={k}>
                    <strong>{k}:</strong>{' '}
                    {isPlainObject(v) || Array.isArray(v) ? renderValue(v) : String(v)}
                  </li>
                ))}
              </ul>
            );
          }

          return data && data !== '' ? String(data) : 'N/A';
        };

        return renderValue(value);
      },
    },
    { dataIndex: 'totalUnitsBalance', title: 'Point Balance', width: '10%' },
    {
      dataIndex: 'createdAt',
      title: 'Registered At',
      width: '10%',
      render: text => {
        return (
          <pre>
            <code>{text ? moment(text).format('DD/MM/YYYY') : ''}</code>
          </pre>
        );
      },
    },
  ];

  const dataSource = userData.map((item, index) => {
    return {
      ...item,
      key: index,
      registerSource: item.registerSource ?? 'N/A',
      totalSpent: item.totalSpent ?? 'N/A',
      totalUnitsBalance: item.totalUnitsBalance ?? 'N/A',
      createdAt: item.createdAt ?? 'N/A',
    };
  });

  return (
    <>
      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={dataSource}
        pagination={{
          onChange: onChangePage,
          pageSize: pagination?.pageSize ?? 50,
          total: pagination?.total,
          showSizeChanger: false,
        }}
        scroll={{ x: 1000 }}
      />

      {isModalVisible && (
        <EditStatusModal
          open={isModalVisible}
          onCancel={handleModalCancel}
          onSubmit={handleModalSubmit}
          user={selectedUser}
        />
      )}
    </>
  );
}

function EditStatusModal({ open, onCancel, onSubmit, user }) {
  const [form] = Form.useForm();

  return (
    <Modal
      title={`Edit Status for ${user?.name || 'User'}`}
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText="Save"
      cancelText="Cancel"
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={onSubmit}
        initialValues={{ status: user?.status, remarks: '' }}
      >
        <Form.Item
          name="status"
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
        <Form.Item name="remarks" label="Remarks" rules={[{ required: false }]}>
          <Input.TextArea rows={4} placeholder="Enter remarks here..." />
        </Form.Item>
      </Form>
    </Modal>
  );
}
