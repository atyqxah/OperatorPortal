import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
  CalendarOutlined,
  CarOutlined,
  HomeOutlined,
  InfoCircleOutlined,
  LeftSquareFilled,
  RightSquareFilled,
  StopOutlined,
  SyncOutlined,
  TruckOutlined,
} from '@ant-design/icons';
import { useOutletContext } from '@remix-run/react';
import {
  Button,
  Card,
  Carousel,
  Form,
  Modal,
  Popconfirm,
  Typography,
  message,
} from 'antd';
import PropTypes from 'prop-types';

import { UserPermissionNames } from '../consts/permissions';
import ApiService from '../services/ApiService';
import { formatAddressDisplay, validateAddress, validatePhone } from '../utils/helpers';
import OrderInfoCard from './OrderInfoCard';
import PersonalInfoCard from './PersonalInfoCard';

const { Text } = Typography;
const allStatus = [
  'PENDING',
  'PROCESSING',
  'IN_REVIEW',
  'READY_FOR_PICKUP',
  'PENDING_DELIVERY',
  'ISSUE',
  'CANCELLED',
];

const manualStatus = ['PROCESSING', 'COMPLETED'];

const ItemDeliveryActionModal = ({
  orderEntry,
  previousSlide,
  currentIndex,
  nextSlide,
  lastIndex,
  validateNow,
  validatorId,
  isViewMode = false,
  manual = false,
}) => {
  ItemDeliveryActionModal.propTypes = {
    orderEntry: PropTypes.object,
    previousSlide: PropTypes.func.isRequired,
    currentIndex: PropTypes.number.isRequired,
    nextSlide: PropTypes.func.isRequired,
    lastIndex: PropTypes.number.isRequired,
    validateNow: PropTypes.func.isRequired,
    validatorId: PropTypes.string,
    companyId: PropTypes.string.isRequired,
    isViewMode: PropTypes.bool,
    manual: PropTypes.bool,
  };

  const { permissions } = useOutletContext();
  const [form] = Form.useForm();
  const slider = useRef(null);
  const [hasPermissionToEdit, setHasPermissionToEdit] = useState(false);
  const [expandedItems, setExpandedItems] = useState(new Set());
  const [showOrderDimensions, setShowOrderDimensions] = useState(true);
  const [isRecipientComplete, setIsRecipientComplete] = useState(false);
  const [isAddressComplete, setIsAddressComplete] = useState(false);
  const [isOrderComplete, setIsOrderComplete] = useState(false);
  const [previousIndex, setPreviousIndex] = useState(currentIndex);
  const [isCancelMode, setIsCancelMode] = useState(false);
  const [currentAddress, setCurrentAddress] = useState(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const posLajuData = orderEntry?.extendedField?.posLajuData || {};
  const shippingFee = parseFloat(posLajuData?.estimated_cost || 0) || 0;
  const insuranceAmount =
    parseFloat(orderEntry?.extendedField?.insurance?.amount ?? 0) || 0;

  const showModal = () => {
    setIsModalVisible(true);
  };

  const handleModalClose = () => {
    setIsModalVisible(false);
  };

  const renderOrderDetails = (order, orderNumber) => {
    const isParentOrder = orderNumber === 1;
    let items = [];
    let orderTotal = 0;

    console.log('orderEntry', orderEntry);

    if (orderEntry?.separateParent && orderEntry?.separateChildren) {
      if (isParentOrder) {
        items = order?.allItemsForEdit || order?.itemsArr || [];
      } else {
        items = order?.allItemsForEdit || order?.itemsArr || [];
      }
    } else {
      items = order?.allItemsForEdit || order?.itemsArr || [];
    }

    orderTotal = items.reduce((sum, item) => {
      const itemPrice = parseFloat(item?.price || 0);
      const itemQty = parseInt(item?.qty || 1);
      return sum + itemPrice * itemQty;
    }, 0);

    return (
      <div style={{ marginBottom: '20px' }}>
        <Card
          size="small"
          title={
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text strong style={{ fontSize: '16px', color: '#0958d9' }}>
                Order #{orderNumber}
              </Text>
              <Text type="secondary" style={{ fontSize: '14px' }}>
                <CalendarOutlined /> {order.createdAt || 'N/A'}
              </Text>
              <Text type="secondary" style={{ fontSize: '14px' }}>
                ID: {order?.id || 'N/A'}
              </Text>
            </div>
          }
          styles={{
            header: { backgroundColor: '#e6f4ff', borderRadius: '8px 8px 0 0' },
          }}
          style={{ borderRadius: '8px' }}
        >
          {items.length > 0 && (
            <div
              style={{
                border: '1px solid #f0f0f0',
                borderRadius: '6px',
                backgroundColor: '#ffffff',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '2fr 80px 100px 100px',
                  gap: '12px',
                  padding: '8px 16px',
                  backgroundColor: '#fafbfc',
                  borderBottom: '1px solid #f0f0f0',
                  fontWeight: 600,
                  fontSize: '13px',
                }}
              >
                <div>Item Name</div>
                <div style={{ textAlign: 'center' }}>Qty</div>
                <div style={{ textAlign: 'center' }}>Unit Price</div>
                <div style={{ textAlign: 'center' }}>Total</div>
              </div>
              {items.map((item, index) => {
                const itemPrice = parseFloat(item?.price || 0);
                const itemQty = parseInt(item?.qty || 1);
                const itemTotal = itemPrice * itemQty;
                return (
                  <div
                    key={`item-${item?.id || index}`}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '2fr 80px 100px 100px',
                      gap: '12px',
                      padding: '12px 16px',
                      borderBottom:
                        index < items.length - 1 ? '1px solid #f5f5f5' : 'none',
                      backgroundColor: index % 2 === 0 ? '#ffffff' : '#fafbfc',
                    }}
                  >
                    <div>
                      <div style={{ marginBottom: '2px' }}>
                        {item?.shopItem?.name || item?.name || 'Unnamed Item'}
                      </div>
                      {(item?.shopItem?.description || item?.description) && (
                        <div
                          style={{
                            color: '#666',
                            fontSize: '12px',
                            lineHeight: '1.3',
                          }}
                        >
                          {item.shopItem?.description || item.description}
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'center' }}>{itemQty}</div>
                    <div style={{ textAlign: 'center' }}>RM {itemPrice.toFixed(2)}</div>
                    <div style={{ textAlign: 'center', fontWeight: 500 }}>
                      RM {itemTotal.toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    );
  };

  const isMultipleItemsOrder = () => {
    if (!orderEntry?.allItemsForEdit) return false;
    if (orderEntry.allItemsForEdit.length > 1) return true;
    return orderEntry.allItemsForEdit.some(item => parseInt(item?.qty) > 1);
  };

  const computeSubtotal = order => {
    if (!order) return 0;
    if (order?.separateParent && order?.separateChildren) {
      const parentItems =
        order.separateParent?.allItemsForEdit || order.separateParent?.itemsArr || [];
      const parentTotal = parentItems.reduce(
        (sum, item) =>
          sum + parseFloat(item?.price || 0) * (parseInt(item?.qty || 1) || 1),
        0
      );
      const childrenTotal = (order?.separateChildren || []).reduce((sum, child) => {
        const childItems = child?.allItemsForEdit || child?.itemsArr || [];
        return (
          sum +
          childItems.reduce(
            (s, it) => s + parseFloat(it?.price || 0) * (parseInt(it?.qty || 1) || 1),
            0
          )
        );
      }, 0);
      return parentTotal + childrenTotal;
    }
    const parentItems = order?.allItemsForEdit || [];
    const parentTotal = parentItems.reduce(
      (sum, item) => sum + parseFloat(item?.price || 0) * (parseInt(item?.qty || 1) || 1),
      0
    );
    const childrenTotal = (order?.children || []).reduce(
      (sum, child) => sum + (parseFloat(child?.total || 0) || 0),
      0
    );
    return parentTotal + childrenTotal;
  };

  const collectChildrenOrderIds = entry => {
    if (!entry) return [];
    if (entry?.separateParent && Array.isArray(entry?.separateChildren)) {
      return entry.separateChildren
        .map(child => (child && child.id ? child.id : null))
        .filter(Boolean);
    }
    if (Array.isArray(entry?.children)) {
      return entry.children
        .map(child => (child && child.id ? child.id : null))
        .filter(Boolean);
    }
    return [];
  };

  const validateOrderCompleteness = useCallback(
    values => {
      if (!values || !orderEntry?.allItemsForEdit) return false;
      const allFormValues = form.getFieldsValue(true);
      const isMultipleItems = isMultipleItemsOrder();

      if (isMultipleItems) {
        const requiredFields = [
          'order_width',
          'order_height',
          'order_length',
          'order_weight',
        ];
        const isComplete = requiredFields.every(field => {
          const value = allFormValues[field];
          const isValid = value && value.toString().trim() && parseFloat(value) > 0;
          return isValid;
        });
        return isComplete;
      } else {
        for (let index = 0; index < orderEntry.allItemsForEdit.length; index++) {
          const requiredFields = [
            `item_${index}_width`,
            `item_${index}_height`,
            `item_${index}_length`,
            `item_${index}_weight`,
          ];
          const allFieldsComplete = requiredFields.every(field => {
            const value = allFormValues[field];
            const isValid = value && value.toString().trim() && parseFloat(value) > 0;
            return isValid;
          });
          if (!allFieldsComplete) {
            return false;
          }
        }
      }
      return true;
    },
    [orderEntry?.allItemsForEdit, form]
  );

  const handleAddressChange = useCallback(
    async updatedAddress => {
      const completeAddress = {
        line1: updatedAddress?.line1 || '',
        line2: updatedAddress?.line2 || '',
        postcode: updatedAddress?.postcode || '',
        city: updatedAddress?.city || '',
        state: updatedAddress?.state || '',
        name: updatedAddress?.name || '',
        phone: updatedAddress?.phone || '',
      };
      setCurrentAddress(completeAddress);
      const hasName = !!(completeAddress.name && completeAddress.name.toString().trim());
      const hasPhone = !!(
        completeAddress.phone && completeAddress.phone.toString().trim()
      );
      let phoneValid = false;
      if (hasPhone) {
        try {
          await validatePhone(null, completeAddress.phone);
          phoneValid = true;
        } catch {
          phoneValid = false;
        }
      }
      setIsRecipientComplete(hasName && phoneValid);
      const addressOnly = {
        line1: completeAddress.line1,
        line2: completeAddress.line2,
        postcode: completeAddress.postcode,
        city: completeAddress.city,
        state: completeAddress.state,
      };
      const addressValid = validateAddress(addressOnly);
      setIsAddressComplete(addressValid);
      if (orderEntry?.status === 'PROCESSING' || orderEntry?.status === 'IN_REVIEW') {
        form.setFieldsValue({
          address_line1: completeAddress.line1,
          address_line2: completeAddress.line2,
          address_postcode: completeAddress.postcode,
          address_city: completeAddress.city,
          address_state: completeAddress.state,
          address_name: completeAddress.name,
          address_phone: completeAddress.phone,
        });
      }
    },
    [orderEntry?.status, form]
  );

  const handleFormValuesChange = useCallback(
    async (changedValues = {}, allValues = {}) => {
      const formValues = form.getFieldsValue();
      const isComplete = validateOrderCompleteness(formValues);
      setIsOrderComplete(isComplete);
      if (orderEntry?.status === 'PROCESSING' || orderEntry?.status === 'IN_REVIEW') {
        const addressFieldNames = [
          'address_line1',
          'address_line2',
          'address_postcode',
          'address_city',
          'address_state',
          'address_name',
          'address_phone',
        ];
        const recipientFieldNames = ['recipient_name', 'recipient_phone'];

        const hasAddressChanges = Object.keys(changedValues).some(key =>
          addressFieldNames.includes(key)
        );
        const hasRecipientChanges = Object.keys(changedValues).some(key =>
          recipientFieldNames.includes(key)
        );

        if (hasRecipientChanges) {
          const name = formValues.recipient_name || formValues.address_name || '';
          const phone = formValues.recipient_phone || formValues.address_phone || '';
          const hasName = !!(name && name.toString().trim());
          const hasPhone = !!(phone && phone.toString().trim());
          let phoneValid = false;
          if (phone && phone.toString().trim()) {
            try {
              await validatePhone(null, phone);
              phoneValid = true;
            } catch {
              phoneValid = false;
            }
          }
          setIsRecipientComplete(hasName && phoneValid);
        }

        if (hasAddressChanges) {
          const address = {
            line1: formValues.address_line1 || '',
            line2: formValues.address_line2 || '',
            postcode: formValues.address_postcode || '',
            city: formValues.address_city || '',
            state: formValues.address_state || '',
            name: formValues.address_name || '',
            phone: formValues.address_phone || '',
          };
          setCurrentAddress(prev => {
            if (
              prev?.line1 === address.line1 &&
              prev?.line2 === address.line2 &&
              prev?.city === address.city &&
              prev?.postcode === address.postcode &&
              prev?.state === address.state &&
              prev?.name === address.name &&
              prev?.phone === address.phone
            ) {
              return prev;
            }
            return address;
          });
          const addressOnly = {
            line1: address.line1,
            line2: address.line2,
            postcode: address.postcode,
            city: address.city,
            state: address.state,
          };
          setIsAddressComplete(validateAddress(addressOnly));
          const name = formValues.address_name || formValues.recipient_name || '';
          const phone = formValues.address_phone || formValues.recipient_phone || '';
          const hasName = !!(name && name.toString().trim());
          let phoneValid = false;
          if (phone && phone.toString().trim()) {
            try {
              await validatePhone(null, phone);
              phoneValid = true;
            } catch {
              phoneValid = false;
            }
          }
          setIsRecipientComplete(hasName && phoneValid);
        }
      }
    },
    [form, validateOrderCompleteness, orderEntry?.status]
  );

  useEffect(() => {
    const checkCompleteness = () => {
      const formValues = form.getFieldsValue();
      const isComplete = validateOrderCompleteness(formValues);
      setIsOrderComplete(isComplete);
    };

    const interval = setInterval(checkCompleteness, 100);

    return () => clearInterval(interval);
  }, [form, validateOrderCompleteness]);

  const populateFormData = () => {
    const isMultipleItems = isMultipleItemsOrder();
    const initialValues = {};

    const currentFormValues = form.getFieldsValue();
    const parcelDetails = orderEntry?.extendedField?.parcelDetails;
    const hasExistingParcelDetails =
      parcelDetails &&
      typeof parcelDetails === 'object' &&
      (parcelDetails.width ||
        parcelDetails.height ||
        parcelDetails.length ||
        parcelDetails.weight);

    if (isMultipleItems) {
      if (
        currentFormValues.order_width ||
        currentFormValues.order_height ||
        currentFormValues.order_length ||
        currentFormValues.order_weight
      ) {
        initialValues['order_width'] = currentFormValues.order_width || '';
        initialValues['order_height'] = currentFormValues.order_height || '';
        initialValues['order_length'] = currentFormValues.order_length || '';
        initialValues['order_weight'] = currentFormValues.order_weight || '';
      } else if (hasExistingParcelDetails) {
        initialValues['order_width'] = parcelDetails.width || '';
        initialValues['order_height'] = parcelDetails.height || '';
        initialValues['order_length'] = parcelDetails.length || '';
        initialValues['order_weight'] = parcelDetails.weight || '';
      } else {
        const packageInfo = orderEntry?.allItemsForEdit?.[0]?.shopItemData?.info || {};
        initialValues['order_width'] = packageInfo.width || '';
        initialValues['order_height'] = packageInfo.height || '';
        initialValues['order_length'] = packageInfo.length || '';
        initialValues['order_weight'] = packageInfo.weight || '';
      }
    } else {
      orderEntry?.allItemsForEdit?.forEach((item, index) => {
        const hasCurrentFormValues =
          currentFormValues[`item_${index}_width`] ||
          currentFormValues[`item_${index}_height`] ||
          currentFormValues[`item_${index}_length`] ||
          currentFormValues[`item_${index}_weight`];
        if (hasCurrentFormValues) {
          initialValues[`item_${index}_width`] =
            currentFormValues[`item_${index}_width`] || '';
          initialValues[`item_${index}_height`] =
            currentFormValues[`item_${index}_height`] || '';
          initialValues[`item_${index}_length`] =
            currentFormValues[`item_${index}_length`] || '';
          initialValues[`item_${index}_weight`] =
            currentFormValues[`item_${index}_weight`] || '';
        } else {
          let itemInfo = {};
          if (hasExistingParcelDetails) {
            itemInfo = {
              width: parcelDetails.width || '',
              height: parcelDetails.height || '',
              length: parcelDetails.length || '',
              weight: parcelDetails.weight || '',
            };
          } else if (item.shopItem?.info) {
            itemInfo = item.shopItem.info;
          } else if (item.shopItemData?.info) {
            itemInfo = item.shopItemData.info;
          }
          initialValues[`item_${index}_width`] = itemInfo.width || '';
          initialValues[`item_${index}_height`] = itemInfo.height || '';
          initialValues[`item_${index}_length`] = itemInfo.length || '';
          initialValues[`item_${index}_weight`] = itemInfo.weight || '';
        }
      });
    }

    if (orderEntry?.status === 'PROCESSING' || orderEntry?.status === 'IN_REVIEW') {
      const address = orderEntry?.address || {};
      initialValues['address_line1'] =
        currentFormValues.address_line1 || address.line1 || '';
      initialValues['address_line2'] =
        currentFormValues.address_line2 || address.line2 || '';
      initialValues['address_city'] =
        currentFormValues.address_city || address.city || '';
      initialValues['address_postcode'] =
        currentFormValues.address_postcode || address.postcode || '';
      initialValues['address_state'] =
        currentFormValues.address_state || address.state || '';
      initialValues['address_name'] =
        currentFormValues.address_name || address.name || '';
      initialValues['address_phone'] =
        currentFormValues.address_phone || address.phone || '';
      setCurrentAddress(address);
    }

    if (manual) {
      if (currentFormValues.isShipped !== undefined) {
        initialValues['isShipped'] = currentFormValues.isShipped;
      } else if (orderEntry?.isShipped !== undefined) {
        initialValues['isShipped'] = orderEntry.isShipped === true ? 'yes' : 'no';
      } else {
        initialValues['isShipped'] = 'no';
      }

      if (currentFormValues.trackingCode) {
        initialValues['trackingCode'] = currentFormValues.trackingCode;
      } else if (orderEntry?.trackingCode) {
        initialValues['trackingCode'] = orderEntry.trackingCode;
      } else {
        initialValues['trackingCode'] = '';
      }

      if (currentFormValues.status) {
        initialValues['status'] = currentFormValues.status;
      } else if (orderEntry?.status) {
        initialValues['status'] = orderEntry.status;
      } else {
        initialValues['status'] = 'PROCESSING';
      }

      initialValues['remark'] = '';
    } else {
      if (currentFormValues.insured !== undefined) {
        initialValues['insured'] = currentFormValues.insured;
      } else if (orderEntry?.extendedField?.parcelDetails?.insured !== undefined) {
        initialValues['insured'] = orderEntry.extendedField.parcelDetails.insured;
      } else {
        const p = orderEntry?.extendedField?.posLajuData;
        initialValues['insured'] = !!p?.insured || !!p?.isInsured;
      }
      const shouldClearRemarkOnOpen =
        !isViewMode && allStatus.includes(orderEntry?.status);
      if (shouldClearRemarkOnOpen) {
        initialValues['remark'] = '';
      } else if (!currentFormValues.remark && orderEntry?.remark) {
        const remarkRaw = orderEntry.remark;
        let remarkStr = '';
        if (Array.isArray(remarkRaw)) {
          for (let i = remarkRaw.length - 1; i >= 0; i--) {
            const r = remarkRaw[i];
            if (typeof r === 'string' && r.trim()) {
              remarkStr = r.trim();
              break;
            } else if (r && typeof r === 'object' && (r.value || r?.value === '')) {
              if ((r.value || '').toString().trim()) {
                remarkStr = r.value.toString().trim();
                break;
              }
            }
          }
        } else if (typeof remarkRaw === 'string') {
          remarkStr = remarkRaw;
        }
        initialValues['remark'] = remarkStr;
      }
      if (
        (orderEntry?.status === 'PROCESSING' || orderEntry?.status === 'IN_REVIEW') &&
        !currentFormValues.parcel_notes
      ) {
        initialValues['parcel_notes'] = '';
      } else if (
        !currentFormValues.parcel_notes &&
        orderEntry?.extendedField?.parcelDetails?.[0]?.parcel_notes
      ) {
        const parcelNotesRaw = orderEntry.extendedField.parcelDetails[0].parcel_notes;
        let parcelNotesStr = '';
        if (Array.isArray(parcelNotesRaw)) {
          for (let i = parcelNotesRaw.length - 1; i >= 0; i--) {
            const note = parcelNotesRaw[i];
            if (typeof note === 'string' && note.trim()) {
              parcelNotesStr = note.trim();
              break;
            } else if (
              note &&
              typeof note === 'object' &&
              (note.value || note?.value === '')
            ) {
              if ((note.value || '').toString().trim()) {
                parcelNotesStr = note.value.toString().trim();
                break;
              }
            }
          }
        } else if (typeof parcelNotesRaw === 'string') {
          parcelNotesStr = parcelNotesRaw;
        }
        initialValues['parcel_notes'] = parcelNotesStr;
      }
    }

    const shouldForceUpdate = orderEntry?.id !== form.getFieldValue('_orderId');
    if (shouldForceUpdate) {
      form.resetFields();
      form.setFieldsValue({ ...initialValues, _orderId: orderEntry?.id });
    } else {
      form.setFieldsValue(initialValues);
    }

    const formValues = form.getFieldsValue();
    const isComplete = validateOrderCompleteness(formValues);
    setIsOrderComplete(isComplete);
  };

  useEffect(() => {
    if (permissions && permissions.length) {
      const checkPermission = permissions.includes(
        UserPermissionNames.CAN_EDIT_ITEM_DELIVERY
      );
      setHasPermissionToEdit(checkPermission);
    }
  }, [permissions]);

  useEffect(() => {
    const recipientToCheck =
      orderEntry?.status === 'PROCESSING' || orderEntry?.status === 'IN_REVIEW'
        ? currentAddress
        : orderEntry?.address;
    (async () => {
      if (recipientToCheck) {
        const addressOnly = {
          line1: recipientToCheck.line1 || '',
          line2: recipientToCheck.line2 || '',
          postcode: recipientToCheck.postcode || '',
          city: recipientToCheck.city || '',
          state: recipientToCheck.state || '',
        };
        const addrValid = validateAddress(addressOnly);
        setIsAddressComplete(addrValid);
        const hasName = !!(
          recipientToCheck.name && recipientToCheck.name.toString().trim()
        );
        const hasPhone = !!(
          recipientToCheck.phone && recipientToCheck.phone.toString().trim()
        );
        let phoneValid = false;
        if (hasPhone) {
          try {
            await validatePhone(null, recipientToCheck.phone);
            phoneValid = true;
          } catch {
            phoneValid = false;
          }
        }
        setIsRecipientComplete(hasName && phoneValid);
      } else {
        setIsRecipientComplete(false);
        setIsAddressComplete(false);
      }
    })();
  }, [orderEntry?.address, currentAddress, orderEntry?.status]);

  useEffect(() => {
    if (orderEntry) {
      const formValues = form.getFieldsValue();
      const isComplete = validateOrderCompleteness(formValues);
      setIsOrderComplete(isComplete);
    }
  }, [orderEntry?.id, validateOrderCompleteness, form]);

  useEffect(() => {
    if (currentIndex !== previousIndex) {
      if (orderEntry) {
        populateFormData();
      }
      setPreviousIndex(currentIndex);
      const allItemsExpanded = new Set();
      if (orderEntry?.allItemsForEdit) {
        orderEntry.allItemsForEdit.forEach((_, index) => {
          allItemsExpanded.add(index);
        });
      }
      setExpandedItems(allItemsExpanded);
      setShowOrderDimensions(true);
    }
  }, [currentIndex, orderEntry]);

  useEffect(() => {
    setIsCancelMode(false);
    if (orderEntry) {
      populateFormData();
    }
  }, [orderEntry?.id]);

  const toggleItemExpansion = itemIndex => {
    const newExpandedItems = new Set(expandedItems);
    if (newExpandedItems.has(itemIndex)) {
      newExpandedItems.delete(itemIndex);
    } else {
      newExpandedItems.add(itemIndex);
    }
    setExpandedItems(newExpandedItems);
  };

  const toggleOrderDimensions = () => {
    setShowOrderDimensions(!showOrderDimensions);
  };

  const shouldHideSection = [
    'CANCELLED',
    'READY_FOR_PICKUP',
    'PENDING_DELIVERY',
    'COMPLETED',
  ].includes(orderEntry?.status);

  const remarkValue = Form.useWatch
    ? Form.useWatch('remark', form)
    : form.getFieldValue('remark');
  const currentParcelNotes = form.getFieldValue('parcel_notes');
  const currentInsured = form.getFieldValue('insured');
  const isRemarkFilled = !!(remarkValue && remarkValue.toString().trim().length > 0);

  const hasRemarkData =
    (remarkValue && remarkValue.toString().trim()) ||
    (() => {
      const r = orderEntry?.remark;
      if (!r) return false;
      if (Array.isArray(r)) {
        return r.some(
          x =>
            (typeof x === 'string' ? x : x && x.value) &&
            (typeof x === 'string' ? x.trim() : x.value.toString().trim())
        );
      }
      return typeof r === 'string' ? r.trim() : !!(r.value && r.value.toString().trim());
    })();

  const hasParcelNotesData =
    (currentParcelNotes && currentParcelNotes.toString().trim()) ||
    (() => {
      const p = orderEntry?.extendedField?.parcelDetails?.[0]?.parcel_notes;
      if (!p) return false;
      if (Array.isArray(p)) {
        return p.some(n =>
          typeof n === 'string' ? n.trim() : n && n.value && n.value.toString().trim()
        );
      }
      return typeof p === 'string' ? p.trim() : !!(p.value && p.value.toString().trim());
    })();

  const isEditable = allStatus.includes(orderEntry?.status);
  const posLajuInsured = orderEntry?.extendedField?.posLajuData?.insured ?? false;
  const hasTrueInsured = currentInsured === true || posLajuInsured === true;
  const showInsuredSection =
    orderEntry?.status !== 'PENDING' && (isEditable || hasTrueInsured);

  const showRemarksSection =
    !shouldHideSection ||
    hasRemarkData ||
    (orderEntry?.status === 'READY_FOR_PICKUP' && !isViewMode) ||
    (orderEntry?.status === 'PENDING_DELIVERY' && !isViewMode);
  const showParcelNotesSection =
    orderEntry?.status !== 'PENDING' && (!shouldHideSection || hasParcelNotesData);

  const validateOrderEntry = async (updatedData, statusType) => {
    try {
      const formData = form.getFieldsValue();
      const isMultipleItems = isMultipleItemsOrder();
      const childrenIds = collectChildrenOrderIds(orderEntry);
      let updatedItemsArr;
      let shopItemUpdates = [];

      if (isMultipleItems) {
        const packageDimensions = {
          width: formData.order_width || '',
          height: formData.order_height || '',
          length: formData.order_length || '',
          weight: formData.order_weight || '',
        };
        updatedItemsArr = orderEntry?.allItemsForEdit?.map(item => ({
          ...item,
          shopItemData: {
            ...item.shopItemData,
            info: {
              ...item.shopItemData?.info,
              ...packageDimensions,
            },
          },
        }));
      } else {
        updatedItemsArr = orderEntry?.allItemsForEdit?.map((item, index) => {
          const info = item.shopItem?.info || {};
          const newDimensions = {
            width: formData[`item_${index}_width`] || '',
            height: formData[`item_${index}_height`] || '',
            length: formData[`item_${index}_length`] || '',
            weight: formData[`item_${index}_weight`] || '',
          };
          const hasNewDimensions = Object.values(newDimensions).some(
            val =>
              val &&
              !info[Object.keys(newDimensions)[Object.values(newDimensions).indexOf(val)]]
          );
          if (hasNewDimensions && item.shopItem?.id) {
            shopItemUpdates.push({
              id: item.shopItem.id,
              info: {
                ...info,
                ...newDimensions,
              },
            });
          }
          const updatedInfo = { ...info };
          ['width', 'height', 'length', 'weight'].forEach(field => {
            if (!info[field] && newDimensions[field]) {
              updatedInfo[field] = newDimensions[field];
            }
          });
          return {
            ...item,
            shopItem: {
              ...item.shopItem,
              info: updatedInfo,
            },
          };
        });
      }

      let finalUpdatedData = { ...updatedData };
      if (orderEntry?.status === 'IN_REVIEW' && currentAddress) {
        finalUpdatedData.address = currentAddress;
      }

      const allData = {
        ...orderEntry,
        ...finalUpdatedData,
        itemsArr: updatedItemsArr,
        childrenOrderIds: childrenIds.length > 0 ? childrenIds : undefined,
        companyId: orderEntry.companyId,
      };

      const response = await ApiService.patch(`/api/order`, allData);
      if (response && response.success) {
        if (formData.action === 'COMPLETED') {
          form.resetFields();
        }
        setTimeout(() => {
          message.success(
            `Successfully updated. ${childrenIds.length > 0 ? `Updated ${childrenIds.length} child order(s).` : ''}`
          );
          validateNow(statusType);
        }, 500);
      } else {
        message.error(response.message || 'Update failed');
      }
    } catch (error) {
      message.error(error.message || 'An error occurred');
    }
  };

  const handleOk = async statusType => {
    let updatedData = {};
    if (validatorId) {
      updatedData.validatorId = validatorId;
    }
    const values = form.getFieldsValue();
    if (currentAddress) {
      updatedData.address = currentAddress;
    }

    if (statusType === 'Processing') {
      const values = form.getFieldsValue();
      const isMultipleItems = isMultipleItemsOrder();
      let parcelDetails = {};
      if (isMultipleItems) {
        parcelDetails = {
          width: parseFloat(values.order_width) || 0,
          height: parseFloat(values.order_height) || 0,
          length: parseFloat(values.order_length) || 0,
          weight: parseFloat(values.order_weight) || 0,
        };
      } else {
        parcelDetails = {
          width: parseFloat(values.item_0_width) || 0,
          height: parseFloat(values.item_0_height) || 0,
          length: parseFloat(values.item_0_length) || 0,
          weight: parseFloat(values.item_0_weight) || 0,
        };
      }
      const hasParcelData = Object.values(parcelDetails).some(val =>
        typeof val === 'boolean' ? true : val > 0
      );
      let extendedFieldUpdate = {};
      if (hasParcelData) {
        const existingExtendedField = orderEntry.extendedField || {};
        extendedFieldUpdate = {
          extendedField: {
            ...existingExtendedField,
            parcelDetails: parcelDetails,
          },
        };
      }
      updatedData = {
        ...orderEntry,
        ...updatedData,
        actionStatus: 'PROCESSING',
        modifiedAt: new Date().toISOString(),
        modifiedBy: validatorId,
        remark: values.remark ? [values.remark.trim()] : [],
        ...extendedFieldUpdate,
      };
      // -------------------------- PICKUP ----------------------------- //
    } else if (statusType === 'Pickup') {
      const values = form.getFieldsValue();
      const childrenIds = collectChildrenOrderIds(orderEntry);
      if (
        orderEntry?.status === 'PROCESSING' ||
        (orderEntry?.status === 'IN_REVIEW' && currentAddress)
      ) {
        updatedData.address = {
          line1: currentAddress.line1 || '',
          line2: currentAddress.line2 || '',
          postcode: currentAddress.postcode || '',
          city: currentAddress.city || '',
          state: currentAddress.state || '',
          name: currentAddress.name || '',
          phone: currentAddress.phone || '',
        };
      }
      updatedData = {
        ...orderEntry,
        ...updatedData,
        modifiedAt: new Date().toISOString(),
        modifiedBy: validatorId,
      };
      try {
        const updateResponse = await ApiService.patch(`/api/order`, {
          ...orderEntry,
          ...updatedData,
          itemsArr: orderEntry?.allItemsForEdit,
        });
        if (!updateResponse || !updateResponse.success) {
          message.error(updateResponse?.message || 'Failed to update order');
          return;
        }
        const isMultipleItems = isMultipleItemsOrder();
        let parcelDetails = {};
        if (isMultipleItems) {
          parcelDetails = {
            weight: parseFloat(values.order_weight) || 0,
            length: parseFloat(values.order_length) || 0,
            width: parseFloat(values.order_width) || 0,
            height: parseFloat(values.order_height) || 0,
            parcel_notes: values.parcel_notes || '',
          };
        } else {
          parcelDetails = {
            weight: parseFloat(values.item_0_weight) || 0,
            length: parseFloat(values.item_0_length) || 0,
            width: parseFloat(values.item_0_width) || 0,
            height: parseFloat(values.item_0_height) || 0,
            parcel_notes: values.parcel_notes || '',
          };
        }
        const isInsured =
          values.insured !== undefined
            ? !!values.insured
            : !!orderEntry?.extendedField?.posLajuData?.isInsured;
        const subtotal = computeSubtotal(orderEntry);
        const insuranceAmountToSend = isInsured
          ? parseFloat((0.01 * subtotal).toFixed(2))
          : 0;
        const posLajuOrderData = {
          companyId: orderEntry.companyId,
          parentOrderId: orderEntry.id,
          childrenOrderIds: childrenIds.length ? childrenIds : undefined,
          parcel_details: parcelDetails,
          isInsured: isInsured,
          insuranceAmount: String(isInsured ? insuranceAmountToSend.toFixed(2) : '0.00'),
          remark: values?.remark ?? currentRemark ?? undefined,
        };
        const posLajuResponse = await ApiService.post(
          '/api/order/createPosLajuOrder',
          posLajuOrderData
        );
        if (posLajuResponse && posLajuResponse.success) {
          console.log('PosLaju response:', posLajuResponse);
          message.success(
            `Order ready for pickup. ${childrenIds.length > 0 ? `${childrenIds.length} child order(s) updated.` : ''}`
          );
          validateNow('Pickup');
        } else {
          console.error('PosLaju API failed:', posLajuResponse);
          message.error(posLajuResponse?.message || 'Failed to create PosLaju order');
          return;
        }
      } catch (error) {
        console.error('Error in Pickup process:', error);
        message.error(error.message || 'Failed to process pickup request');
      }
      return;
    } else if (statusType === 'Pending Delivery') {
      const userRemark = values.remark;
      if (!userRemark || !userRemark.trim()) {
        message.error('Please provide a remark for the issue.');
        return;
      }
      updatedData = {
        ...orderEntry,
        remark: [userRemark.trim()],
        actionStatus: 'PENDING_DELIVERY',
        modifiedAt: new Date().toISOString(),
        modifiedBy: validatorId,
      };
    } else if (statusType === 'Delivered') {
      const userRemark = values.remark;
      if (!userRemark || !userRemark.trim()) {
        message.error('Please provide a remark for the issue.');
        return;
      }
      updatedData = {
        ...orderEntry,
        remark: [userRemark.trim()],
        actionStatus: 'COMPLETED',
        modifiedAt: new Date().toISOString(),
        modifiedBy: validatorId,
      };
    } else if (statusType === 'Issue') {
      const userRemark = values.remark;
      if (!userRemark || !userRemark.trim()) {
        message.error('Please provide a remark for the issue.');
        return;
      }
      updatedData = {
        ...orderEntry,
        ...updatedData,
        remark: [userRemark.trim()],
        actionStatus: 'IN_REVIEW',
        modifiedAt: new Date().toISOString(),
        modifiedBy: validatorId,
      };
    } else if (statusType === 'Cancel') {
      const userRemark = values.remark;
      if (!userRemark || !userRemark.trim()) {
        message.error('Please provide a remark for the cancellation.');
        return;
      }
      updatedData = {
        ...orderEntry,
        ...updatedData,
        remark: [userRemark.trim()],
        actionStatus: 'CANCELLED',
        modifiedAt: new Date().toISOString(),
        modifiedBy: validatorId,
      };
    }
    await validateOrderEntry(updatedData, statusType);
  };

  const totalPrice =
    orderEntry?.allItemsForEdit?.reduce(
      (total, item) =>
        total + (parseFloat(item?.price) || 0) * (parseInt(item?.qty) || 1),
      0
    ) || 0;

  const showActionButtons =
    !isViewMode &&
    hasPermissionToEdit &&
    [
      'PENDING',
      'PROCESSING',
      'IN_REVIEW',
      'READY_FOR_PICKUP',
      'PENDING_DELIVERY',
    ].includes(orderEntry?.status);

  const getFieldProps = (isFormField = false, fieldName = '') => {
    if (
      fieldName === 'remark' &&
      (orderEntry?.status === 'READY_FOR_PICKUP' ||
        orderEntry?.status === 'PENDING_DELIVERY') &&
      !isViewMode
    ) {
      return {
        disabled: false,
        className: '',
      };
    }
    return {
      disabled: isViewMode || (isFormField && shouldHideSection),
      className:
        isViewMode || (isFormField && shouldHideSection)
          ? 'additional-disabled-input'
          : '',
    };
  };

  const handleManualSave = async () => {
    try {
      const values = await form.validateFields();
      const isShippedBool = (values.isShipped || '').toString().toLowerCase() === 'yes';
      const selectedStatus = values.status;

      const isMultipleItems = isMultipleItemsOrder();
      let parcelDetails = {};

      if (isMultipleItems) {
        parcelDetails = {
          width: parseFloat(values.order_width) || 0,
          height: parseFloat(values.order_height) || 0,
          length: parseFloat(values.order_length) || 0,
          weight: parseFloat(values.order_weight) || 0,
        };
      } else {
        parcelDetails = {
          width: parseFloat(values.item_0_width) || 0,
          height: parseFloat(values.item_0_height) || 0,
          length: parseFloat(values.item_0_length) || 0,
          weight: parseFloat(values.item_0_weight) || 0,
        };
      }

      let updatedItemsArr;
      if (isMultipleItems) {
        const packageDimensions = {
          width: values.order_width || '',
          height: values.order_height || '',
          length: values.order_length || '',
          weight: values.order_weight || '',
        };
        updatedItemsArr = orderEntry?.allItemsForEdit?.map(item => ({
          ...item,
          shopItemData: {
            ...item.shopItemData,
            info: { ...item.shopItemData?.info, ...packageDimensions },
          },
        }));
      } else {
        updatedItemsArr = orderEntry?.allItemsForEdit?.map((item, index) => {
          const newDimensions = {
            width: values[`item_${index}_width`] || '',
            height: values[`item_${index}_height`] || '',
            length: values[`item_${index}_length`] || '',
            weight: values[`item_${index}_weight`] || '',
          };
          return {
            ...item,
            shopItem: {
              ...item.shopItem,
              info: { ...item.shopItem?.info, ...newDimensions },
            },
          };
        });
      }

      let updatedData = {
        ...orderEntry,
        modifiedAt: new Date().toISOString(),
        modifiedBy: validatorId,
        isShipped: isShippedBool,
        trackingCode: values.trackingCode?.trim() || null,
        remark: values.remark ? [values.remark.trim()] : [],
      };

      const hasParcelData = Object.values(parcelDetails).some(val => val > 0);
      if (hasParcelData) {
        const existingExtendedField = orderEntry.extendedField || {};
        updatedData.extendedField = {
          ...existingExtendedField,
          parcelDetails: parcelDetails,
        };
      }

      if (selectedStatus === 'PROCESSING') {
        updatedData.actionStatus = 'PROCESSING';
      } else if (selectedStatus === 'COMPLETED') {
        updatedData.actionStatus = 'COMPLETED';
      }

      if (currentAddress) {
        updatedData.address = {
          line1: currentAddress.line1 || '',
          line2: currentAddress.line2 || '',
          postcode: currentAddress.postcode || '',
          city: currentAddress.city || '',
          state: currentAddress.state || '',
          name: currentAddress.name || '',
          phone: currentAddress.phone || '',
        };
      }

      const payload = {
        ...orderEntry,
        ...updatedData,
        itemsArr: updatedItemsArr || orderEntry?.allItemsForEdit,
      };

      const resp = await ApiService.patch('/api/order', payload);

      if (resp && resp.success) {
        message.success('Order updated successfully');
        form.resetFields();
        validateNow(selectedStatus);
      } else {
        message.error(resp?.message || 'Failed to update order');
      }
    } catch (error) {
      console.error('Form validation failed or API error:', error);
      message.error(error?.message || 'Please fill in all required fields');
    }
  };

  const renderActionButtons = () => {
    if (manual) {
      return (
        <div className="d-flex mt-1 mt-4 justify-content-between flex-wrap">
          <div></div>
          <div className="d-flex me-4">
            <Button
              type="primary"
              style={{ backgroundColor: '#FA8C16' }}
              onClick={handleManualSave}
            >
              Save
            </Button>
          </div>
        </div>
      );
    }

    if (!hasPermissionToEdit || !showActionButtons) return null;

    return (
      <div className="d-flex mt-1 mt-4 justify-content-between flex-wrap">
        <div></div>
        <div className="d-flex me-4">
          {orderEntry?.status === 'PENDING' && (
            <Popconfirm
              title="Move order to processing?"
              okText="Yes"
              cancelText="No"
              onConfirm={() => handleOk('Processing')}
              disabled={!isRecipientComplete}
            >
              <Button
                type="primary"
                icon={<SyncOutlined className="font-19 white-color" />}
                className="mx-2"
                disabled={!isRecipientComplete}
                style={{
                  opacity: !isRecipientComplete ? 0.5 : 1,
                  cursor: !isRecipientComplete ? 'not-allowed' : 'pointer',
                  backgroundColor: !isRecipientComplete ? '' : '#FA8C16',
                }}
              >
                Processing
              </Button>
            </Popconfirm>
          )}

          {(orderEntry?.status === 'PROCESSING' ||
            orderEntry?.status === 'IN_REVIEW') && (
            <Popconfirm
              title="Move order to ready for pickup?"
              okText="Yes"
              cancelText="No"
              onConfirm={() => handleOk('Pickup')}
              disabled={!isRecipientComplete || !isOrderComplete}
            >
              <Button
                type="primary"
                icon={<CarOutlined className="font-19 white-color" />}
                className="mx-2"
                disabled={!isRecipientComplete || !isOrderComplete || !isAddressComplete}
                style={{
                  opacity:
                    !isRecipientComplete || !isOrderComplete || !isAddressComplete
                      ? 0.5
                      : 1,
                  cursor:
                    !isRecipientComplete || !isOrderComplete || !isAddressComplete
                      ? 'not-allowed'
                      : 'pointer',
                  backgroundColor:
                    !isRecipientComplete || !isOrderComplete || !isAddressComplete
                      ? ''
                      : '#FA8C16',
                }}
              >
                Ready for Pickup
              </Button>
            </Popconfirm>
          )}

          {orderEntry?.status === 'READY_FOR_PICKUP' && (
            <Popconfirm
              title="Move order to pending delivery?"
              okText="Yes"
              cancelText="No"
              onConfirm={() => handleOk('Pending Delivery')}
            >
              <Button
                type="primary"
                icon={<TruckOutlined className="font-19 white-color" />}
                className="mx-2"
                style={{ cursor: 'pointer', backgroundColor: '#FA8C16' }}
              >
                Pending Delivery
              </Button>
            </Popconfirm>
          )}

          {orderEntry?.status === 'PENDING_DELIVERY' && (
            <Popconfirm
              title="Move order to delivered?"
              okText="Yes"
              cancelText="No"
              onConfirm={() => handleOk('Delivered')}
            >
              <Button
                type="primary"
                icon={<HomeOutlined className="font-19 white-color" />}
                className="mx-2"
                style={{ cursor: 'pointer', backgroundColor: '#FA8C16' }}
              >
                Delivered
              </Button>
            </Popconfirm>
          )}

          {(orderEntry?.status === 'PENDING' || orderEntry?.status === 'PROCESSING') && (
            <Popconfirm
              title="Mark order as issue?"
              okText="Yes"
              cancelText="No"
              onConfirm={() => handleOk('Issue')}
              disabled={!isRemarkFilled}
            >
              <Button
                type="default"
                danger
                icon={<InfoCircleOutlined className="font-19" />}
                className="mx-2"
                disabled={!isRemarkFilled}
                style={{
                  opacity: !isRemarkFilled ? 0.5 : 1,
                  cursor: !isRemarkFilled ? 'not-allowed' : 'pointer',
                }}
              >
                Issue
              </Button>
            </Popconfirm>
          )}

          {orderEntry?.status === 'IN_REVIEW' && (
            <Popconfirm
              title="Cancel this order?"
              okText="Yes"
              cancelText="No"
              onConfirm={() => handleOk('Cancel')}
              disabled={!isRemarkFilled}
            >
              <Button
                type="default"
                danger
                icon={<StopOutlined className="font-19" />}
                className="mx-2"
                disabled={!isRemarkFilled}
                style={{
                  opacity: !isRemarkFilled ? 0.5 : 1,
                  cursor: !isRemarkFilled ? 'not-allowed' : 'pointer',
                }}
              >
                Cancel Order
              </Button>
            </Popconfirm>
          )}
        </div>
      </div>
    );
  };

  const renderOrderDetailsModal = () => (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '20px' }}>📦</span>
          <Text strong style={{ fontSize: '18px' }}>
            Order Details
          </Text>
        </div>
      }
      open={isModalVisible}
      onCancel={handleModalClose}
      footer={[
        <Button key="close" type="primary" onClick={handleModalClose}>
          Close
        </Button>,
      ]}
      width={800}
      styles={{
        body: { padding: '20px' },
      }}
    >
      <div style={{ maxHeight: '70vh', overflowY: 'auto', paddingRight: '16px' }}>
        {orderEntry?.separateParent && orderEntry?.separateChildren ? (
          <>
            <div key={`parent-${orderEntry.separateParent?.id || 'parent'}`}>
              {renderOrderDetails(orderEntry.separateParent, 1)}
            </div>
            {orderEntry.separateChildren.map((child, index) => (
              <div key={`child-${child?.id || index}-${index}`}>
                {renderOrderDetails(child, index + 2)}
              </div>
            ))}
          </>
        ) : (
          <>
            <div key={`main-${orderEntry?.id || 'main'}`}>
              {renderOrderDetails(orderEntry, 1)}
            </div>
            {orderEntry?.children && orderEntry.children.length > 0 && (
              <>
                {orderEntry.children.map((child, index) => (
                  <div key={`legacy-child-${child?.id || index}-${index}`}>
                    {renderOrderDetails(child, index + 2)}
                  </div>
                ))}
              </>
            )}
          </>
        )}
        <Card
          style={{
            border: 'none',
          }}
          styles={{
            body: { padding: 0 },
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: '8px',
                borderBottom: '1px solid #f0f0f0',
              }}
            >
              <Text style={{ fontSize: '16px', color: '#262626' }}>Order Subtotal</Text>
              <Text style={{ fontSize: '16px', color: '#262626' }}>
                RM{' '}
                {(() => {
                  let subtotal = 0;
                  if (orderEntry?.separateParent && orderEntry?.separateChildren) {
                    const parentItems =
                      orderEntry.separateParent?.allItemsForEdit ||
                      orderEntry.separateParent?.itemsArr ||
                      [];
                    const parentTotal = parentItems.reduce((sum, item) => {
                      return sum + parseFloat(item.price || 0) * parseInt(item.qty || 1);
                    }, 0);
                    const childrenTotal = orderEntry.separateChildren.reduce(
                      (sum, child) => {
                        const childItems =
                          child?.allItemsForEdit || child?.itemsArr || [];
                        return (
                          sum +
                          childItems.reduce((itemSum, item) => {
                            return (
                              itemSum +
                              parseFloat(item.price || 0) * parseInt(item.qty || 1)
                            );
                          }, 0)
                        );
                      },
                      0
                    );
                    subtotal = parentTotal + childrenTotal;
                  } else {
                    const parentItems = orderEntry?.allItemsForEdit || [];
                    const parentTotal = parentItems.reduce((sum, item) => {
                      return sum + parseFloat(item.price || 0) * parseInt(item.qty || 1);
                    }, 0);
                    const childrenTotal = (orderEntry?.children || []).reduce(
                      (sum, child) => {
                        return sum + parseFloat(child?.total || 0);
                      },
                      0
                    );
                    subtotal = parentTotal + childrenTotal;
                  }
                  return subtotal.toFixed(2);
                })()}
              </Text>
            </div>
            {orderEntry?.status !== 'PENDING' &&
              orderEntry?.status !== 'PROCESSING' &&
              orderEntry?.status !== 'IN_REVIEW' && (
                <>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingBottom: '8px',
                      borderBottom: '1px solid #f0f0f0',
                    }}
                  >
                    <Text style={{ fontSize: '16px', color: '#262626' }}>
                      Estimated Shipping Fee
                    </Text>
                    <Text style={{ fontSize: '16px', color: '#262626' }}>
                      RM {parseFloat(shippingFee).toFixed(2)}
                    </Text>
                  </div>
                </>
              )}
            {orderEntry?.status !== 'PENDING' &&
              orderEntry?.status !== 'PROCESSING' &&
              orderEntry?.status !== 'IN_REVIEW' && (
                <>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingBottom: '8px',
                      borderBottom: '1px solid #f0f0f0',
                    }}
                  >
                    <Text style={{ fontSize: '16px', color: '#262626' }}>
                      Insurance Fee
                    </Text>
                    <Text style={{ fontSize: '16px', color: '#262626' }}>
                      RM {parseFloat(insuranceAmount).toFixed(2)}
                    </Text>
                  </div>
                </>
              )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: '8px',
                color: '#0958d9',
                fontSize: '18px',
                fontWeight: 600,
              }}
            >
              <Text>Order Total</Text>
              <Text>
                RM{' '}
                {(
                  computeSubtotal(orderEntry) +
                  parseFloat(shippingFee || 0) +
                  parseFloat(insuranceAmount || 0)
                ).toFixed(2)}
              </Text>
            </div>
          </div>
        </Card>
      </div>
    </Modal>
  );

  const renderMainContent = () => (
    <div className="position-relative">
      <div className="left-arrow cursor-pointer" onClick={() => previousSlide()}>
        <LeftSquareFilled
          className={`font-2-5rem ${currentIndex === 0 ? 'gray-color' : 'dark-blue-color'}`}
        />
      </div>

      <Carousel dots={false} effect="fade" ref={slider} draggable={true}>
        <div className="d-flex" style={{ gap: '12px', padding: '10px' }}>
          <div style={{ width: '80%', marginLeft: '30px', overflowY: 'auto' }}>
            <PersonalInfoCard
              orderEntry={orderEntry}
              isAddressComplete={isAddressComplete}
              formatAddressDisplay={formatAddressDisplay}
              form={form}
              onAddressChange={handleAddressChange}
              onValidationTrigger={handleFormValuesChange}
              isViewMode={isViewMode}
            />
          </div>

          <div style={{ width: '100%', marginLeft: '30px', overflowY: 'auto' }}>
            <OrderInfoCard
              orderEntry={orderEntry}
              form={form}
              isMultipleItemsOrder={isMultipleItemsOrder}
              expandedItems={expandedItems}
              toggleItemExpansion={toggleItemExpansion}
              showOrderDimensions={showOrderDimensions}
              toggleOrderDimensions={toggleOrderDimensions}
              totalPrice={totalPrice}
              isViewMode={isViewMode}
              showModal={showModal}
              manual={manual}
              showInsuredSection={showInsuredSection}
              showParcelNotesSection={showParcelNotesSection}
              showRemarksSection={showRemarksSection}
              hasTrueInsured={hasTrueInsured}
              hasParcelNotesData={hasParcelNotesData}
              hasRemarkData={hasRemarkData}
              isEditable={isEditable}
              getFieldProps={getFieldProps}
              manualStatus={manualStatus}
            />
          </div>
        </div>
      </Carousel>

      <div className="right-arrow">
        <RightSquareFilled
          onClick={() => nextSlide()}
          className={`font-2-5rem cursor-pointer ${
            currentIndex + 1 === lastIndex ? 'gray-color' : 'dark-blue-color'
          }`}
        />
      </div>

      {!isViewMode && renderActionButtons()}

      {renderOrderDetailsModal()}
    </div>
  );

  return <div key={orderEntry?.id}>{orderEntry ? renderMainContent() : null}</div>;
};

export default ItemDeliveryActionModal;
