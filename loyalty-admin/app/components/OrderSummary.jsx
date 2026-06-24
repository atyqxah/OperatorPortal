import { useEffect } from 'react';

import { ShoppingCartOutlined } from '@ant-design/icons';
import { Space, Typography } from 'antd';

import DimensionWeightOrder from './DimensionWeightOrder';

const { Text } = Typography;

const OrderSummary = ({
  orderEntry,
  isMultipleItemsOrder,
  expandedItems,
  toggleItemExpansion,
  showOrderDimensions,
  toggleOrderDimensions,
  form,
  totalPrice,
  isViewMode = false,
}) => {
  const parcelDetails = orderEntry?.extendedField?.parcelDetails?.[0];
  const hasExistingParcelDetails =
    parcelDetails &&
    (parcelDetails.width ||
      parcelDetails.height ||
      parcelDetails.length ||
      parcelDetails.weight);

  useEffect(() => {
    if (hasExistingParcelDetails && form) {
      const formValues = {};

      // For order-level dimensions (multiple items case)
      if (isMultipleItemsOrder()) {
        if (parcelDetails.width) formValues.order_width = parcelDetails.width;
        if (parcelDetails.height) formValues.order_height = parcelDetails.height;
        if (parcelDetails.length) formValues.order_length = parcelDetails.length;
        if (parcelDetails.weight) formValues.order_weight = parcelDetails.weight;
      } else {
        // For single item case - populate first item's dimensions
        if (parcelDetails.width) formValues.item_0_width = parcelDetails.width;
        if (parcelDetails.height) formValues.item_0_height = parcelDetails.height;
        if (parcelDetails.length) formValues.item_0_length = parcelDetails.length;
        if (parcelDetails.weight) formValues.item_0_weight = parcelDetails.weight;
      }

      // Set form values if we have any to set
      if (Object.keys(formValues).length > 0) {
        form.setFieldsValue(formValues);
      }
    }
  }, [hasExistingParcelDetails, parcelDetails, form, isMultipleItemsOrder]);

  // Populate individual item dimensions from shopItem info
  useEffect(() => {
    if (form && orderEntry?.allItemsForEdit) {
      const formValues = {};

      orderEntry.allItemsForEdit.forEach((item, index) => {
        const info =
          parseInt(item?.qty) === 1
            ? item.shopItem?.info || {}
            : item.shopItemData?.info || {};

        // Only populate if we don't have parcel details (avoid overriding)
        if (!hasExistingParcelDetails) {
          if (info.width) formValues[`item_${index}_width`] = info.width;
          if (info.height) formValues[`item_${index}_height`] = info.height;
          if (info.length) formValues[`item_${index}_length`] = info.length;
          if (info.weight) formValues[`item_${index}_weight`] = info.weight;
        }
      });

      if (Object.keys(formValues).length > 0) {
        form.setFieldsValue(formValues);
      }
    }
  }, [orderEntry?.allItemsForEdit, form, hasExistingParcelDetails]);

  //Get prefilled fields for order level
  const getOrderLevelPrefilledFields = () => {
    if (!hasExistingParcelDetails) return {};

    const prefilled = {};
    if (isMultipleItemsOrder()) {
      if (parcelDetails.width) prefilled['order_width'] = true;
      if (parcelDetails.height) prefilled['order_height'] = true;
      if (parcelDetails.length) prefilled['order_length'] = true;
      if (parcelDetails.weight) prefilled['order_weight'] = true;
    } else {
      if (parcelDetails.width) prefilled['item_0_width'] = true;
      if (parcelDetails.height) prefilled['item_0_height'] = true;
      if (parcelDetails.length) prefilled['item_0_length'] = true;
      if (parcelDetails.weight) prefilled['item_0_weight'] = true;
    }
    return prefilled;
  };

  const getItemPrefilledFields = (item, index) => {
    const prefilled = {};

    // If we have parcel details at order level, those take precedence
    if (hasExistingParcelDetails) {
      if (parcelDetails.width) prefilled[`item_${index}_width`] = true;
      if (parcelDetails.height) prefilled[`item_${index}_height`] = true;
      if (parcelDetails.length) prefilled[`item_${index}_length`] = true;
      if (parcelDetails.weight) prefilled[`item_${index}_weight`] = true;
    } else {
      // Check item-specific info
      const info =
        parseInt(item?.qty) === 1
          ? item.shopItem?.info || {}
          : item.shopItemData?.info || {};

      if (info.width) prefilled[`item_${index}_width`] = true;
      if (info.height) prefilled[`item_${index}_height`] = true;
      if (info.length) prefilled[`item_${index}_length`] = true;
      if (info.weight) prefilled[`item_${index}_weight`] = true;
    }

    return prefilled;
  };

  const getOrderLevelDisabledFields = () => {
    if (!hasExistingParcelDetails) return {};

    return {
      width: !!parcelDetails.width,
      height: !!parcelDetails.height,
      length: !!parcelDetails.length,
      weight: !!parcelDetails.weight,
    };
  };

  const getItemDisabledFields = (item, index) => {
    // If we have parcel details at order level, disable item-level inputs
    if (hasExistingParcelDetails) {
      return {
        width: !!parcelDetails.width,
        height: !!parcelDetails.height,
        length: !!parcelDetails.length,
        weight: !!parcelDetails.weight,
      };
    }

    // Otherwise, check item-specific info
    const info =
      parseInt(item?.qty) === 1
        ? item.shopItem?.info || {}
        : item.shopItemData?.info || {};

    return {
      width: !!info.width,
      height: !!info.height,
      length: !!info.length,
      weight: !!info.weight,
    };
  };

  const orderLevelDisabledFields = getOrderLevelDisabledFields();
  const orderLevelPrefilledFields = getOrderLevelPrefilledFields();

  return (
    <div
      style={{
        padding: '20px',
        backgroundColor: '#fafbfc',
        borderRadius: '8px',
        border: '1px solid #f0f0f0',
        marginBottom: '20px',
      }}
    >
      <div style={{ marginBottom: '12px' }}>
        <Text className="order-info-subtitle">
          <ShoppingCartOutlined style={{ color: '#1890ff', fontSize: '14px' }} />
          Order Items
        </Text>
      </div>

      <Space direction="vertical" size="small" style={{ width: '100%' }}>
        {orderEntry?.allItemsForEdit?.map((item, index) => {
          const disabledFields = getItemDisabledFields(item, index);
          const prefilledFields = getItemPrefilledFields(item, index); // NEW

          return (
            <div key={index}>
              <div
                style={{
                  padding: '16px',
                  backgroundColor: '#ffffff',
                  borderRadius: '8px',
                  border: '1px solid #e8e8e8',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <Text
                      strong
                      style={{
                        fontSize: '14px',
                        color: '#262626',
                        display: 'block',
                      }}
                    >
                      {item?.name || 'Unknown Item'}
                    </Text>
                    <Text
                      style={{
                        fontSize: '12px',
                        color: '#8c8c8c',
                      }}
                    >
                      Quantity: {item?.qty || 1}
                    </Text>
                  </div>
                  <div style={{ marginLeft: '16px', textAlign: 'right' }}>
                    <Text
                      style={{
                        fontSize: '12px',
                        color: '#8c8c8c',
                        display: 'block',
                      }}
                    >
                      RM {parseFloat(item?.price || 0).toFixed(2)} × {item?.qty || 1}
                    </Text>
                    <Text
                      strong
                      style={{
                        color: '#1677ff',
                        fontSize: '14px',
                        fontFamily: 'monospace',
                      }}
                    >
                      RM{' '}
                      {(
                        parseFloat(item?.price || 0) * (parseInt(item?.qty) || 1)
                      ).toFixed(2)}
                    </Text>
                  </div>
                </div>

                {/* Only show item-level dimensions if not multiple items/qty > 1 */}
                {!isMultipleItemsOrder() && (
                  <DimensionWeightOrder
                    namePrefix={`item_${index}`}
                    isPackage={false}
                    expanded={expandedItems.has(index)}
                    onToggle={() => toggleItemExpansion(index)}
                    form={form}
                    disabledFields={disabledFields}
                    status={orderEntry?.status}
                    isViewMode={isViewMode}
                  />
                )}
              </div>
            </div>
          );
        })}
      </Space>

      {/* Order-Level Dimensions & Weight (for multiple items/quantities) */}
      {isMultipleItemsOrder() && (
        <DimensionWeightOrder
          namePrefix="order"
          isPackage={true}
          expanded={showOrderDimensions}
          onToggle={toggleOrderDimensions}
          form={form}
          disabledFields={orderLevelDisabledFields}
          status={orderEntry?.status}
          isViewMode={isViewMode}
        />
      )}

      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid #d9d9d9',
            marginTop: '16px',
            paddingTop: '12px',
          }}
        >
          <Text
            style={{
              color: '#595959',
              fontSize: '14px',
              fontWeight: 500,
            }}
          >
            Total Amount
          </Text>
          <Text
            strong
            style={{
              fontSize: '16px',
              fontFamily: 'monospace',
              color: '#1677ff',
            }}
          >
            RM {totalPrice.toFixed(2)}
          </Text>
        </div>
      </div>
    </div>
  );
};

export default OrderSummary;
