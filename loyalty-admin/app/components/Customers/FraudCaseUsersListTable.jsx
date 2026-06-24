/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';

import { FraudcaseStatus } from '@prisma/client';
import { Link } from '@remix-run/react';
import { Button, Form, Input, Modal, Select, Table, Tag, message } from 'antd';
import moment from 'moment';

import { colorRender } from '../../utils/helpers';

export default function FraudCaseUsersListTable(props) {
  const { data, onChangePage = () => {}, pagination } = props;
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userData, setUserData] = useState([]);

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

  const colors = colorRender();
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
    { dataIndex: 'name', title: 'Name', width: '10%' },
    { dataIndex: 'phone', title: 'Phone', width: '10%' },
    { dataIndex: 'email', title: 'Email', width: '10%' },
    {
      dataIndex: 'fraudHistoryId',
      title: 'Detail',
      width: '10%',
      render: fraudId => {
        return (
          <Link to={`/customers/fraud-detection/${fraudId}`}>
            {fraudId ? 'View More' : 'N/A'}
          </Link>
        );
      },
    },

    { dataIndex: 'type', title: 'Fraud Case Type', width: '10%' },
    { dataIndex: 'status', title: 'Status', width: '10%' },
    {
      dataIndex: 'remark',
      title: 'Remark',
      width: '10%',
      render: text => {
        return (
          <div>
            {text && text.length
              ? text.map((item, index) => {
                  return (
                    <Tag key={index} color={colors[index]}>
                      {item}
                    </Tag>
                  );
                })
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
      <Table rowKey="id" columns={columns} dataSource={dataSource} scroll={{ x: 1000 }} />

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
            {FraudcaseStatus.map(status => (
              <Select.Option key={status} value={status}>
                {status}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>
        <Form.Item
          name="remarks"
          label="Remarks"
          rules={[{ required: true, message: 'Please enter remarks' }]}
        >
          <Input.TextArea rows={4} placeholder="Enter remarks here..." />
        </Form.Item>
      </Form>
    </Modal>
  );
}
