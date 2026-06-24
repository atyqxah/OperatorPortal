import { DownOutlined, RightOutlined } from '@ant-design/icons';
import { Form, Input, Typography } from 'antd';

const { Text } = Typography;

const DimensionWeightOrder = ({
  namePrefix,
  isPackage = false,
  onToggle,
  expanded = true,
  status,
  form,
  disabledFields = {},
  isViewMode = false,
}) => {
  const dimensionLabel = isPackage ? 'Package Dimensions' : 'Dimensions';
  const weightLabel = isPackage ? 'Package Weight' : 'Weight';
  const editableStatuses = ['PENDING', 'PROCESSING', 'IN_REVIEW'];

  const validateWeight = (_, value) => {
    if (value === undefined || value === null || value === '') return Promise.resolve();
    const num = parseFloat(value);
    if (Number.isNaN(num)) return Promise.reject(new Error('Weight must be a number'));
    if (num >= 60) return Promise.reject(new Error('Weight must be less than 60 kg'));
    return Promise.resolve();
  };

  const rawWidth = form?.getFieldValue(`${namePrefix}_width`);
  const rawLength = form?.getFieldValue(`${namePrefix}_length`);
  const rawHeight = form?.getFieldValue(`${namePrefix}_height`);
  const rawWeight = form?.getFieldValue(`${namePrefix}_weight`);

  const hasAnyValue = [rawWidth, rawLength, rawHeight, rawWeight].some(
    v => v !== undefined && v !== null && v !== ''
  );

  if (status === 'PENDING') return null;
  if (isViewMode && !hasAnyValue) return null;

  const getFieldDisabledStatus = fieldType => {
    if (isViewMode) return true;

    switch (status) {
      case 'PROCESSING':
        return false;

      case 'READY_FOR_PICKUP':
      case 'PENDING_DELIVERY':
        return true;

      case 'IN_REVIEW':
        return false;

      default:
        return disabledFields[fieldType] || false;
    }
  };

  const getFieldValue = fieldName => {
    const value = form?.getFieldValue(fieldName);
    return value || '';
  };

  const isFieldEditable = fieldType => !getFieldDisabledStatus(fieldType);

  return (
    <div
      style={{
        padding: '16px',
        backgroundColor: '#fff7e6',
        borderRadius: '8px',
        border: '1px solid #ffd591',
        marginTop: '12px',
      }}
    >
      {/* Toggle Button */}
      <div
        onClick={onToggle}
        style={{
          display: 'flex',
          alignItems: 'center',
          cursor: 'pointer',
          padding: expanded ? '0 0 4px' : '0',
          borderBottom: expanded ? '1px solid #ffd591' : 'none',
          marginBottom: expanded ? '12px' : '0',
        }}
      >
        {expanded ? (
          <DownOutlined className="order-dimension-weight" />
        ) : (
          <RightOutlined className="order-dimension-weight" />
        )}
        <Text className="order-arrows">
          {expanded ? 'Hide' : 'Show'} {dimensionLabel} & Weight
        </Text>
      </div>

      {expanded && (
        <div>
          {/* Dimensions Input/Display Row */}
          <div style={{ marginBottom: '12px' }}>
            <Text
              style={{
                fontSize: '13px',
                fontWeight: 500,
                color: '#595959',
                marginBottom: '8px',
                display: 'block',
              }}
            >
              {dimensionLabel} - Width × Length × Height
            </Text>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              {/* Width */}
              <div
                style={{
                  width:
                    isViewMode || !editableStatuses.includes(status) ? 'auto' : '85px',
                }}
              >
                {isFieldEditable('width') ? (
                  <Form.Item name={`${namePrefix}_width`} style={{ marginBottom: 0 }}>
                    <Input
                      size="small"
                      type="number"
                      min="0"
                      step="0.1"
                      suffix="cm"
                      style={{ borderRadius: '4px' }}
                      disabled={getFieldDisabledStatus('width')}
                      className={
                        getFieldDisabledStatus('width') ? 'order-disabled-input' : ''
                      }
                    />
                  </Form.Item>
                ) : (
                  <Text
                    style={{
                      fontSize: '14px',
                      color: '#262626',
                      minHeight: '24px',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {getFieldValue(`${namePrefix}_width`)
                      ? `${getFieldValue(`${namePrefix}_width`)} cm`
                      : 'N/A'}
                  </Text>
                )}
              </div>
              <Text strong style={{ color: '#8c8c8c', fontSize: '14px' }}>
                ×
              </Text>
              {/* Length */}
              <div
                style={{
                  width:
                    isViewMode || !editableStatuses.includes(status) ? 'auto' : '85px',
                }}
              >
                {isFieldEditable('length') ? (
                  <Form.Item name={`${namePrefix}_length`} style={{ marginBottom: 0 }}>
                    <Input
                      size="small"
                      type="number"
                      min="0"
                      step="0.1"
                      suffix="cm"
                      style={{ borderRadius: '4px' }}
                      disabled={getFieldDisabledStatus('length')}
                      className={
                        getFieldDisabledStatus('length') ? 'order-disabled-input' : ''
                      }
                    />
                  </Form.Item>
                ) : (
                  <Text
                    style={{
                      fontSize: '14px',
                      color: '#262626',
                      minHeight: '24px',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {getFieldValue(`${namePrefix}_length`)
                      ? `${getFieldValue(`${namePrefix}_length`)} cm`
                      : 'N/A'}
                  </Text>
                )}
              </div>
              <Text strong style={{ color: '#8c8c8c', fontSize: '14px' }}>
                ×
              </Text>
              {/* Height */}
              <div
                style={{
                  width:
                    isViewMode || !editableStatuses.includes(status) ? 'auto' : '85px',
                }}
              >
                {isFieldEditable('height') ? (
                  <Form.Item name={`${namePrefix}_height`} style={{ marginBottom: 0 }}>
                    <Input
                      size="small"
                      type="number"
                      min="0"
                      step="0.1"
                      suffix="cm"
                      style={{ borderRadius: '4px' }}
                      disabled={getFieldDisabledStatus('height')}
                      className={
                        getFieldDisabledStatus('height') ? 'order-disabled-input' : ''
                      }
                    />
                  </Form.Item>
                ) : (
                  <Text
                    style={{
                      fontSize: '14px',
                      color: '#262626',
                      minHeight: '24px',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {getFieldValue(`${namePrefix}_height`)
                      ? `${getFieldValue(`${namePrefix}_height`)} cm`
                      : 'N/A'}
                  </Text>
                )}
              </div>
            </div>
          </div>

          {/* Weight Input */}
          <div>
            <Text
              style={{
                fontSize: '13px',
                fontWeight: 500,
                color: '#595959',
                marginBottom: '8px',
                display: 'block',
              }}
            >
              {weightLabel}
            </Text>
            {isFieldEditable('weight') ? (
              <Form.Item
                name={`${namePrefix}_weight`}
                style={{ marginBottom: 0, width: '85px' }}
                rules={[{ validator: validateWeight }]}
              >
                <Input
                  size="small"
                  type="number"
                  min="0"
                  step="0.1"
                  suffix="kg"
                  placeholder="< 60"
                  style={{ borderRadius: '4px' }}
                  disabled={getFieldDisabledStatus('weight')}
                  className={
                    getFieldDisabledStatus('weight') ? 'order-disabled-input' : ''
                  }
                />
              </Form.Item>
            ) : (
              <Text
                style={{
                  fontSize: '14px',
                  color: '#262626',
                  minHeight: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  width: '85px',
                }}
              >
                {getFieldValue(`${namePrefix}_weight`)
                  ? `${getFieldValue(`${namePrefix}_weight`)} kg`
                  : 'N/A'}
              </Text>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DimensionWeightOrder;
