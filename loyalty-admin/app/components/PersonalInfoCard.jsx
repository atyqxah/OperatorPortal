import { useEffect, useState } from 'react';

import {
  DownOutlined,
  GiftOutlined,
  HomeOutlined,
  LoadingOutlined,
  MailOutlined,
  PhoneOutlined,
  RightOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Card, Form, Input, Space, Typography, message } from 'antd';

import { validateLine1, validateName, validatePhone } from '../utils/helpers';

const { Title, Text } = Typography;

// Reusable info field component
const InfoField = ({ icon, iconColor, title, value, children }) => (
  <div>
    <Space align="start" size="middle" style={{ width: '100%' }}>
      <div
        style={{
          backgroundColor: iconColor,
          borderRadius: '50%',
          width: '36px',
          height: '36px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ flex: 1, width: children ? '100%' : 'auto' }}>
        <Text type="primary" className="personal-info-title">
          {title}
        </Text>
        {children || (
          <Text
            style={{
              fontSize: '14px',
              color: '#262626',
              display: 'block',
              marginTop: '4px',
              wordBreak: title === 'Email Address' ? 'break-word' : 'normal',
            }}
          >
            {value || 'N/A'}
          </Text>
        )}
      </div>
    </Space>
  </div>
);

const PersonalInfoCard = ({
  orderEntry,
  isAddressComplete,
  formatAddressDisplay,
  form,
  onAddressChange,
  onValidationTrigger,
  isViewMode = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [isLoadingPostcode, setIsLoadingPostcode] = useState(false);
  const isAddressEditable =
    !isViewMode &&
    (orderEntry?.status === 'PENDING' ||
      orderEntry?.status === 'PROCESSING' ||
      orderEntry?.status === 'IN_REVIEW');

  const fetchCityStateByPostcode = async postcode => {
    if (!postcode || postcode.length !== 5 || isLoadingPostcode) {
      return null;
    }

    setIsLoadingPostcode(true);
    try {
      const response = await fetch('/api/order/postcode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postcode }),
      });

      const payload = await response.json();

      if (!response.ok) {
        const msg = payload?.message || payload?.error || 'Postcode lookup failed';
        message.error(msg);
        return null;
      }

      const dataArray = payload?.data;
      if (dataArray?.length > 0) {
        const firstItem = dataArray[0];
        if (firstItem.city || firstItem.stateNm) {
          return {
            city: firstItem.city || '',
            state: firstItem.stateNm || '',
          };
        }
      }

      return { error: 'No city/state found for this postcode' };
    } catch (error) {
      console.error('Error fetching city/state:', error);
      message.error('Failed to fetch city/state from postcode');
      return null;
    } finally {
      setIsLoadingPostcode(false);
    }
  };

  const validatePostcode = async (_, value) => {
    if (!value?.trim()) {
      return Promise.resolve();
    }

    if (!/^\d{5}$/.test(value)) {
      return Promise.reject(new Error('Postcode must be exactly 5 digits'));
    }

    const numValue = parseInt(value, 10);
    if (numValue < 1000 || numValue > 98859) {
      return Promise.reject(new Error('Invalid postcode range'));
    }

    const result = await fetchCityStateByPostcode(value);
    if (result?.error) {
      return Promise.reject(new Error(result.error));
    }

    return Promise.resolve();
  };

  const updateFormAndAddress = (cityStateResult, postcodeValue) => {
    const formValues = form.getFieldsValue();

    form.setFieldsValue({
      address_city: cityStateResult.city,
      address_state: cityStateResult.state,
    });

    form.validateFields(['address_city', 'address_state']).catch(() => {});

    const updatedAddress = {
      line1: formValues.address_line1 || '',
      line2: formValues.address_line2 || '',
      postcode: postcodeValue,
      city: cityStateResult.city,
      state: cityStateResult.state,
      name: formValues.recipient_name || '',
      phone: formValues.recipient_phone || '',
    };

    onAddressChange?.(updatedAddress);
    onValidationTrigger && setTimeout(onValidationTrigger, 50);
  };

  const handlePostcodeChange = async e => {
    const postcode = e.target.value.replace(/[^0-9]/g, '');
    form.setFieldsValue({ address_postcode: postcode });
    handleFieldChange('postcode', postcode);

    if (postcode.length === 5 && !isLoadingPostcode) {
      const result = await fetchCityStateByPostcode(postcode);
      if (result && !result.error) {
        updateFormAndAddress(result, postcode);
      }
    }
  };

  const handleFieldChange = (field, value) => {
    if (!onAddressChange || isViewMode) return;

    const formValues = form.getFieldsValue();
    const fieldMap = {
      line1: 'address_line1',
      line2: 'address_line2',
      postcode: 'address_postcode',
      city: 'address_city',
      state: 'address_state',
      name: 'recipient_name',
      phone: 'recipient_phone',
    };

    const updatedAddress = Object.keys(fieldMap).reduce((acc, key) => {
      acc[key] = key === field ? value : formValues[fieldMap[key]] || '';
      return acc;
    }, {});

    onAddressChange(updatedAddress);
    onValidationTrigger && setTimeout(onValidationTrigger, 0);
  };

  const triggerValidation = (delay = 150) => {
    if (onValidationTrigger && isAddressEditable) {
      setTimeout(onValidationTrigger, delay);
    }
  };

  // Initialize form with address data and auto-populate city/state
  useEffect(() => {
    if (!isAddressEditable || !form) return;

    const address = orderEntry?.address;
    if (!address) {
      triggerValidation();
      return;
    }

    const formValues = {
      address_line1: address.line1 || '',
      address_line2: address.line2 || '',
      address_postcode: address.postcode || '',
      address_city: address.city || '',
      address_state: address.state || '',
      recipient_name: address.name || '',
      recipient_phone: address.phone || '',
    };

    form.setFieldsValue(formValues);

    const hasPostcode = address.postcode?.length === 5;
    const needsAutoPopulate = hasPostcode && (!address.city || !address.state);

    if (hasPostcode) {
      setTimeout(
        () => {
          fetchCityStateByPostcode(address.postcode).then(result => {
            if (result && !result.error) {
              const currentValues = form.getFieldsValue();
              form.setFieldsValue({
                address_city: result.city,
                address_state: result.state,
              });

              form.validateFields(['address_city', 'address_state']).catch(() => {});

              const updatedAddress = {
                line1: currentValues.address_line1 || address.line1 || '',
                line2: currentValues.address_line2 || address.line2 || '',
                postcode: address.postcode,
                city: result.city,
                state: result.state,
                name: currentValues.recipient_name || address.name || '',
                phone: currentValues.recipient_phone || address.phone || '',
              };

              onAddressChange?.(updatedAddress);
              triggerValidation(150);
            }
          });
        },
        needsAutoPopulate ? 100 : 200
      );
    }

    setTimeout(() => {
      form
        .validateFields([
          'recipient_name',
          'recipient_phone',
          'address_postcode',
          'address_state',
          'address_line1',
          'address_city',
        ])
        .catch(() => {});
      triggerValidation(100);
    }, 100);
  }, [orderEntry?.address, orderEntry?.id, isAddressEditable, form]);

  // Trigger initial validation on mount
  useEffect(() => {
    if (orderEntry && !isViewMode) {
      triggerValidation();
    }
  }, [orderEntry?.id, isViewMode]);

  return (
    <Card
      title={
        <Space size="middle">
          <UserOutlined style={{ color: '#1890ff', fontSize: '18px' }} />
          <Title style={{ margin: 0, fontWeight: 600, fontSize: '18px' }}>
            Personal Information
          </Title>
        </Space>
      }
      style={{
        height: '100%',
        borderRadius: '12px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
        border: '1px solid #f0f0f0',
      }}
    >
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        {/* Recipient Information Section */}
        <div
          style={{
            padding: '20px',
            backgroundColor: isViewMode ? '#f9f9f9' : '#fafbfc',
            borderRadius: '8px',
            border: '1px solid #f0f0f0',
          }}
        >
          <Text className="order-info-subtitle">
            <GiftOutlined style={{ color: '#1890ff', fontSize: '14px' }} />
            RECIPIENT INFORMATION
          </Text>

          <Space
            direction="vertical"
            size="middle"
            style={{ width: '100%', gap: 22, marginTop: 20 }}
          >
            {/* Recipient Name */}
            <InfoField
              icon={<UserOutlined style={{ color: 'white', fontSize: '16px' }} />}
              iconColor="#52c41a"
              title="Full Name"
            >
              {isAddressEditable ? (
                <Form form={form} style={{ marginTop: '4px' }}>
                  <Form.Item
                    name="recipient_name"
                    rules={[
                      { required: true, message: 'Name is required' },
                      { validator: validateName },
                    ]}
                    style={{ marginBottom: 0 }}
                  >
                    <Input
                      placeholder="Name"
                      style={{ fontSize: '14px' }}
                      onInput={e => {
                        e.target.value = e.target.value.replace(/[0-9]/g, '');
                      }}
                      onChange={e => handleFieldChange('name', e.target.value)}
                    />
                  </Form.Item>
                </Form>
              ) : (
                <Text
                  style={{
                    fontSize: '14px',
                    color: '#262626',
                    display: 'block',
                    marginTop: '4px',
                  }}
                >
                  {orderEntry?.address?.name || 'N/A'}
                </Text>
              )}
            </InfoField>

            {/* Recipient Phone */}
            <InfoField
              icon={<PhoneOutlined style={{ color: 'white', fontSize: '16px' }} />}
              iconColor="#722ed1"
              title="Phone Number"
            >
              {isAddressEditable ? (
                <Form form={form} style={{ marginTop: '4px' }}>
                  <Form.Item
                    name="recipient_phone"
                    rules={[
                      { required: true, message: 'Phone is required' },
                      { validator: validatePhone },
                    ]}
                    style={{ marginBottom: 0 }}
                  >
                    <Input
                      placeholder="Phone number"
                      style={{ fontSize: '14px' }}
                      onInput={e => {
                        e.target.value = e.target.value.replace(/[^0-9]/g, '');
                      }}
                      onChange={e => handleFieldChange('phone', e.target.value)}
                    />
                  </Form.Item>
                </Form>
              ) : (
                <Text
                  style={{
                    fontSize: '14px',
                    color: '#262626',
                    display: 'block',
                    marginTop: '4px',
                  }}
                >
                  {orderEntry?.address?.phone || 'N/A'}
                </Text>
              )}
            </InfoField>

            {/* Recipient Address */}
            <InfoField
              icon={<HomeOutlined style={{ color: 'white', fontSize: '16px' }} />}
              iconColor="#eb2f96"
              title={
                <>
                  Delivery Address
                  {!isAddressComplete && !isAddressEditable && !isViewMode && (
                    <Text
                      style={{
                        fontSize: '14px',
                        fontWeight: 600,
                        marginLeft: '4px',
                        color: '#fd4d4d',
                      }}
                    >
                      (Incomplete)
                    </Text>
                  )}
                </>
              }
            >
              {isAddressEditable ? (
                <Form form={form} style={{ marginTop: '8px' }}>
                  <Form.Item
                    name="address_line1"
                    rules={[
                      { required: true, message: 'Line 1 is required' },
                      { validator: validateLine1 },
                    ]}
                    style={{ marginBottom: '12px' }}
                  >
                    <Input
                      placeholder="Line 1"
                      style={{ fontSize: '14px' }}
                      onChange={e => handleFieldChange('line1', e.target.value)}
                    />
                  </Form.Item>

                  <Form.Item name="address_line2" style={{ marginBottom: '12px' }}>
                    <Input
                      placeholder="Line 2 (optional)"
                      style={{ fontSize: '14px' }}
                      onChange={e => handleFieldChange('line2', e.target.value)}
                    />
                  </Form.Item>

                  <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                    <Form.Item
                      name="address_postcode"
                      rules={[
                        { required: true, message: 'Postcode is required' },
                        { validator: validatePostcode },
                      ]}
                      style={{ width: '120px', marginBottom: 0 }}
                      validateTrigger={['onChange', 'onBlur']}
                    >
                      <Input
                        placeholder="Postcode"
                        maxLength={5}
                        style={{ fontSize: '14px' }}
                        suffix={isLoadingPostcode ? <LoadingOutlined /> : null}
                        onInput={e => {
                          e.target.value = e.target.value.replace(/[^0-9]/g, '');
                        }}
                        onChange={handlePostcodeChange}
                      />
                    </Form.Item>
                    <Form.Item
                      name="address_city"
                      rules={[{ required: true, message: 'City is required' }]}
                      style={{ flex: 1, marginBottom: 0 }}
                    >
                      <Input
                        placeholder="City (auto-filled)"
                        style={{ fontSize: '14px' }}
                        onChange={e => handleFieldChange('city', e.target.value)}
                      />
                    </Form.Item>
                  </div>

                  <Form.Item
                    name="address_state"
                    rules={[{ required: true, message: 'State is required' }]}
                    style={{ marginBottom: 0 }}
                    validateTrigger={['onChange', 'onBlur']}
                  >
                    <Input
                      placeholder="State (auto-filled)"
                      style={{ fontSize: '14px' }}
                      onChange={e => handleFieldChange('state', e.target.value)}
                    />
                  </Form.Item>
                </Form>
              ) : (
                <Text
                  style={{
                    fontSize: '14px',
                    color: isAddressComplete || isViewMode ? '#262626' : '#ff4d4f',
                    display: 'block',
                    marginTop: '4px',
                  }}
                >
                  {formatAddressDisplay(orderEntry?.address) || 'No address provided'}
                </Text>
              )}
            </InfoField>
          </Space>
        </div>

        {/* User Information Section */}
        <div
          style={{
            padding: '20px',
            backgroundColor: isViewMode ? '#f9f9f9' : '#fafbfc',
            borderRadius: '8px',
            border: '1px solid #f0f0f0',
          }}
        >
          <div
            onClick={() => setExpanded(!expanded)}
            style={{
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              padding: expanded ? '0 0 6px' : '0',
              borderBottom: expanded ? '1px solid #f0f0f0' : 'none',
            }}
          >
            {expanded ? (
              <DownOutlined style={{ color: '#1890ff', fontSize: '14px' }} />
            ) : (
              <RightOutlined style={{ color: '#1890ff', fontSize: '14px' }} />
            )}
            <Text className="order-info-subtitle" style={{ marginLeft: '8px' }}>
              {expanded ? 'Hide' : 'Show'} USER INFORMATION
            </Text>
          </div>

          {expanded && (
            <Space
              direction="vertical"
              size="middle"
              style={{ width: '100%', gap: 22, marginTop: 20 }}
            >
              <InfoField
                icon={<UserOutlined style={{ color: 'white', fontSize: '16px' }} />}
                iconColor="#52c41a"
                title="Full Name"
                value={orderEntry?.companyUser}
              />
              <InfoField
                icon={<PhoneOutlined style={{ color: 'white', fontSize: '16px' }} />}
                iconColor="#722ed1"
                title="Phone Number"
                value={orderEntry?.phone}
              />
              <InfoField
                icon={<MailOutlined style={{ color: 'white', fontSize: '16px' }} />}
                iconColor="#fa8c16"
                title="Email Address"
                value={orderEntry?.email}
              />
            </Space>
          )}
        </div>
      </Space>
    </Card>
  );
};

export default PersonalInfoCard;
