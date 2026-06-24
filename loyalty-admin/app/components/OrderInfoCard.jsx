import React from 'react';

import {
  QuestionCircleOutlined,
  ShoppingCartOutlined,
  TruckOutlined,
} from '@ant-design/icons';
import { Card, Form, Input, Select, Space, Switch, Tooltip, Typography } from 'antd';

import OrderSummary from './OrderSummary';

const { Title, Text } = Typography;

const OrderInfoCard = ({
  orderEntry,
  form,
  isMultipleItemsOrder,
  expandedItems,
  toggleItemExpansion,
  showOrderDimensions,
  toggleOrderDimensions,
  totalPrice,
  isViewMode,
  showModal,
  manual = false,
  showInsuredSection = false,
  showParcelNotesSection = false,
  showRemarksSection = true,
  hasTrueInsured = false,
  hasParcelNotesData = false,
  hasRemarkData = false,
  isEditable = false,
  getFieldProps,
  manualStatus = [],
}) => {
  const showAdditionalInfoSection = manual
    ? true
    : showRemarksSection || showParcelNotesSection || showInsuredSection;

  return (
    <Card
      title={
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Space size="middle">
            <ShoppingCartOutlined style={{ color: '#1890ff', fontSize: '18px' }} />
            <Title
              style={{
                margin: 0,
                fontWeight: 600,
                fontSize: '18px',
              }}
            >
              Order Information
            </Title>
          </Space>
          <QuestionCircleOutlined
            style={{
              color: '#8c8c8c',
              fontSize: '16px',
              cursor: 'pointer',
              padding: '4px',
            }}
            className="hover:bg-gray-100 hover:text-blue-500"
            onClick={showModal}
          />
        </div>
      }
      style={{
        height: '100%',
        borderRadius: '12px',
        border: '1px solid #f0f0f0',
        display: 'flex',
        flexDirection: 'column',
        marginRight: '30px',
      }}
    >
      <Form
        form={form}
        layout="vertical"
        onValuesChange={!isViewMode ? form.submit : undefined}
      >
        {/* Order Summary Section */}
        <OrderSummary
          orderEntry={orderEntry}
          isMultipleItemsOrder={isMultipleItemsOrder}
          expandedItems={expandedItems}
          toggleItemExpansion={toggleItemExpansion}
          showOrderDimensions={showOrderDimensions}
          toggleOrderDimensions={toggleOrderDimensions}
          form={form}
          totalPrice={totalPrice}
          isViewMode={isViewMode}
        />

        {/* Additional Information Section */}
        {showAdditionalInfoSection && (
          <div
            style={{
              padding: '20px',
              backgroundColor: isViewMode ? '#f9f9f9' : '#fafbfc',
              borderRadius: '8px',
              border: '1px solid #f0f0f0',
              flex: 1,
            }}
          >
            <div style={{ marginBottom: '16px' }}>
              <Text className="order-info-subtitle">
                <TruckOutlined style={{ color: '#1890ff', fontSize: '14px' }} />
                Additional Information
              </Text>
            </div>

            {/* Manual Delivery Fields */}
            {manual && (
              <>
                {/* Is Shipped Field */}
                {!isViewMode ? (
                  <Form.Item
                    name="isShipped"
                    label={
                      <span>
                        <Text style={{ fontSize: '13px', fontWeight: 500 }}>
                          Is Shipped
                        </Text>
                      </span>
                    }
                  >
                    <Select placeholder="Select shipping status" disabled={isViewMode}>
                      <Select.Option value="yes">Yes</Select.Option>
                      <Select.Option value="no">No</Select.Option>
                    </Select>
                  </Form.Item>
                ) : (
                  <div style={{ marginBottom: 12 }}>
                    <Text style={{ display: 'block', fontSize: 13, fontWeight: 500 }}>
                      Is Shipped
                    </Text>
                    <Text style={{ color: '#595959' }}>
                      {orderEntry?.isShipped === true ? 'Yes' : 'No'}
                    </Text>
                  </div>
                )}

                {/* Tracking Number Field */}
                {!isViewMode ? (
                  <Form.Item
                    name="trackingCode"
                    label={
                      <span>
                        <Text style={{ fontSize: '13px', fontWeight: 500 }}>
                          Tracking Number
                        </Text>
                      </span>
                    }
                  >
                    <Input
                      placeholder={isViewMode ? '—' : 'Enter tracking number'}
                      disabled={isViewMode}
                    />
                  </Form.Item>
                ) : orderEntry?.trackingCode ? (
                  <div style={{ marginBottom: 12 }}>
                    <Text style={{ display: 'block', fontSize: 13, fontWeight: 500 }}>
                      Tracking Number
                    </Text>
                    <Text style={{ color: '#595959' }}>
                      {orderEntry?.trackingCode || '—'}
                    </Text>
                  </div>
                ) : null}

                {/* Status Field */}
                {!isViewMode ? (
                  <Form.Item
                    name="status"
                    label={
                      <span>
                        <Text style={{ fontSize: '13px', fontWeight: 500 }}>Status</Text>
                      </span>
                    }
                  >
                    <Select placeholder="Select status" disabled={isViewMode}>
                      {manualStatus.map(status => (
                        <Select.Option key={status} value={status}>
                          {status.replace(/_/g, ' ')}
                        </Select.Option>
                      ))}
                    </Select>
                  </Form.Item>
                ) : (
                  <div style={{ marginBottom: 12 }}>
                    <Text style={{ display: 'block', fontSize: 13, fontWeight: 500 }}>
                      Status
                    </Text>
                    <Text style={{ color: '#595959' }}>
                      {orderEntry?.status ? orderEntry.status.replace(/_/g, ' ') : '—'}
                    </Text>
                  </div>
                )}

                {/* Manual Remark Field */}
                {!isViewMode ? (
                  <Form.Item
                    name="remark"
                    label={
                      <span>
                        <Text style={{ fontSize: '13px', fontWeight: 500 }}>Remark</Text>
                      </span>
                    }
                  >
                    <Input
                      placeholder={isViewMode ? '—' : 'Enter remark'}
                      disabled={isViewMode}
                    />
                  </Form.Item>
                ) : orderEntry?.remark ? (
                  <div style={{ marginBottom: 12 }}>
                    <Text style={{ display: 'block', fontSize: 13, fontWeight: 500 }}>
                      Remark
                    </Text>
                    <Text style={{ color: '#595959' }}>
                      {Array.isArray(orderEntry.remark)
                        ? orderEntry.remark.find(r =>
                            typeof r === 'string' ? r.trim() : r?.value?.trim()
                          ) || '—'
                        : orderEntry.remark || '—'}
                    </Text>
                  </div>
                ) : null}
              </>
            )}

            {/* PosLaju Delivery Fields */}
            {!manual && (
              <>
                {/* Insured Field */}
                {showInsuredSection && (isViewMode ? hasTrueInsured : true) && (
                  <Form.Item
                    label={
                      <span>
                        <Text style={{ fontSize: '13px', fontWeight: 500 }}>
                          Insurance&nbsp;
                        </Text>
                        <Tooltip title="Insurance coverage (1% of order value)">
                          <QuestionCircleOutlined style={{ color: '#1890ff' }} />
                        </Tooltip>
                      </span>
                    }
                  >
                    {isEditable && !isViewMode ? (
                      <Form.Item name="insured" valuePropName="checked" noStyle>
                        <Switch checkedChildren="Yes" unCheckedChildren="No" />
                      </Form.Item>
                    ) : (
                      hasTrueInsured && (
                        <div>
                          <Text
                            style={{
                              fontSize: '14px',
                              fontWeight: 600,
                              color: '#595959',
                            }}
                          >
                            Yes
                          </Text>
                        </div>
                      )
                    )}
                  </Form.Item>
                )}

                {/* Parcel Notes Field */}
                {showParcelNotesSection && (isViewMode ? hasParcelNotesData : true) && (
                  <Form.Item
                    name="parcel_notes"
                    label={
                      <span>
                        <Text style={{ fontSize: '13px', fontWeight: 500 }}>
                          Parcel Notes&nbsp;
                        </Text>
                        <Tooltip title="Add notes for parcel delivery">
                          <QuestionCircleOutlined style={{ color: '#1890ff' }} />
                        </Tooltip>
                      </span>
                    }
                    rules={[
                      {
                        required: false,
                      },
                      {
                        max: 800,
                        message: 'Parcel notes cannot exceed 800 characters',
                      },
                    ]}
                  >
                    <Input.TextArea
                      rows={3}
                      maxLength={800}
                      showCount={!isViewMode}
                      style={{
                        maxHeight: '180px',
                        minHeight: '80px',
                        resize: 'vertical',
                        overflow: 'hidden',
                        wordWrap: 'break-word',
                        whiteSpace: 'pre-wrap',
                      }}
                      placeholder={
                        isViewMode ? '' : 'Enter parcel delivery notes (optional)'
                      }
                      autoSize={{ minRows: 3, maxRows: 8 }}
                      {...(getFieldProps ? getFieldProps(true) : {})}
                    />
                  </Form.Item>
                )}

                {/* Remarks Field */}
                {showRemarksSection && (isViewMode ? hasRemarkData : true) && (
                  <Form.Item
                    name="remark"
                    label={
                      <span>
                        <Text style={{ fontSize: '13px', fontWeight: 500 }}>
                          Remarks&nbsp;
                        </Text>
                        <Tooltip
                          title={
                            isViewMode
                              ? 'View remarks'
                              : orderEntry?.status === 'IN_REVIEW'
                                ? 'Add remarks for cancellation or order'
                                : orderEntry?.status === 'READY_FOR_PICKUP' ||
                                    orderEntry?.status === 'PENDING_DELIVERY'
                                  ? 'Add optional remarks for delivery'
                                  : 'Add remarks for issue or order'
                          }
                        >
                          <QuestionCircleOutlined style={{ color: '#1890ff' }} />
                        </Tooltip>
                      </span>
                    }
                    rules={[
                      {
                        required: false,
                        message: 'Input value!',
                      },
                    ]}
                    style={{
                      marginBottom: showParcelNotesSection ? '16px' : '0',
                    }}
                  >
                    <Input
                      type="text"
                      placeholder={
                        isViewMode
                          ? ''
                          : orderEntry?.status === 'READY_FOR_PICKUP' ||
                              orderEntry?.status === 'PENDING_DELIVERY'
                            ? 'Enter optional remarks for delivery'
                            : 'Enter remarks'
                      }
                      {...(getFieldProps ? getFieldProps(true, 'remark') : {})}
                    />
                  </Form.Item>
                )}
              </>
            )}
          </div>
        )}
      </Form>
    </Card>
  );
};

export default OrderInfoCard;
