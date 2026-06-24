import { useEffect, useRef, useState } from 'react';

import {
  CheckCircleOutlined,
  EditOutlined,
  InfoCircleOutlined,
  LeftSquareFilled,
  MinusCircleOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  RightSquareFilled,
  StopOutlined,
} from '@ant-design/icons';
import { StatusReceipt } from '@prisma/client';
import { useOutletContext } from '@remix-run/react';
import {
  Alert,
  AutoComplete,
  Button,
  Carousel,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Tag,
  Tooltip,
  message,
} from 'antd';
import moment from 'moment';
import PropTypes from 'prop-types';
import ReactPanZoom from 'react-image-pan-zoom-rotate';
import { useNavigate } from 'react-router-dom';

import { UserPermissionNames } from '../consts/permissions';
import ApiService from '../services/ApiService';
import { calculateApproveReceipt, downloadImage } from '../utils/helpers';
import { logActivity } from '../utils/userActivity';
import { hasReceiptPermissions, permissionChecker } from '../utils/userPermissionFunc';
import OpenAIRemarkModal from './OpenAIRemarkModal';

const ReceiptModalComponent = ({
  currentReceipt,
  previousSlide,
  currentIndex,
  nextSlide,
  lastIndex,
  skuData,
  validateNow,
  retailers,
  validatorId,
  companyId,
}) => {
  const { permissions } = useOutletContext();
  ReceiptModalComponent.propTypes = {
    currentReceipt: PropTypes.object, // Add prop validation for currentReceipt
    previousSlide: PropTypes.func.isRequired,
    currentIndex: PropTypes.number.isRequired,
    nextSlide: PropTypes.func.isRequired,
    lastIndex: PropTypes.number.isRequired,
    skuData: PropTypes.array.isRequired,
    validateNow: PropTypes.func.isRequired,
    retailers: PropTypes.array,
    validatorId: PropTypes.string,
    companyId: PropTypes.string.isRequired,
  };

  const [form] = Form.useForm();
  const [openBypass, setOpenBypass] = useState(false);
  const [bypassModalText, setBypassModalText] = useState('');
  const [bypassLoading, setBypassLoading] = useState(false);
  const [bypassReceiptData, setBypassReceiptData] = useState({});
  const [formRetailer] = Form.useForm();
  const slider = useRef(null);
  const formRef = useRef(null);
  const [status, setStatus] = useState('');
  const [retailerId, setRetailerId] = useState('');
  const [retailerList, setRetailerList] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [isPdf, setIsPdf] = useState(false);
  const [initialStatus, setInitialStatus] = useState([]);
  const [isModalAddRetailer, setIsModalAddRetailer] = useState(false);
  const [responseRetailer, setResponseRetailer] = useState({});
  const [loading, setLoading] = useState(false);
  const [showCarousel, setShowCarousel] = useState(true);
  const navigate = useNavigate();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedJson, setSelectedJson] = useState(null);
  const handleViewAdditional = () => {
    setSelectedJson({
      remark: currentReceipt.remark,
      additionalData: currentReceipt.additionalData,
    });
    setIsModalOpen(true);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    setSelectedJson(null);
  };

  const calTotalAmountAndQty = () => {
    let totalAmount = 0;
    let totalQuantity = 0;
    const values = form.getFieldsValue();
    values.items?.forEach(item => {
      totalAmount += Number(item.price) * Number(item.quantity);
      totalQuantity += Number(item.quantity);
    });
    form.setFieldsValue({
      totalReceiptAmount: totalAmount,
      totalQuantity: totalQuantity,
    });
  };

  const canViewCustomerCare = permissions?.includes(
    UserPermissionNames.CAN_VIEW_CUSTOMER_CARE
  );

  useEffect(() => {
    if (currentReceipt) {
      setRetailerId('');
      const skuData =
        currentReceipt?.skuDataList && currentReceipt?.skuDataList?.length
          ? currentReceipt?.skuDataList?.map(each => {
              return {
                ...each,
                skuId: each?.skuName,
              };
            })
          : [];

      if (currentReceipt?.status === 'IN_REVIEW') {
        let additionalData = currentReceipt?.additionalData;
        const openaiItems = additionalData?.openaiRawData?.data?.receipt?.items || [];

        // merge aliases into skuData by index:
        openaiItems.forEach((item, idx) => {
          if (skuData[idx]) {
            skuData[idx].skuAlias = item.skuName;
          } else {
            // extra alias, create new row
            skuData.push({
              skuId: '',
              quantity: 1,
              price: 0,
              skuAlias: item.skuName,
            });
          }
        });
      }

      // console.log('skuData ---', skuData)
      form.setFieldsValue({
        receiptDate:
          currentReceipt?.receiptDate &&
          moment(currentReceipt?.receiptDate, 'DD/MM/YYYY').format('YYYY-MM-DD'),
        amount: currentReceipt?.amount,
        isPromo: false,
        invoiceNo: currentReceipt?.invoiceNo,
        items: skuData,
        channel: currentReceipt?.channel,
        reason: currentReceipt?.reason,
      });
      calTotalAmountAndQty();
    }
  }, [currentReceipt, currentIndex, form, formRetailer, responseRetailer]);

  // console.log('data', {
  //   currentReceipt,
  //   formValues: form.getFieldsValue(),
  // });

  useEffect(() => {
    if (retailers && retailers.length) {
      const retailersList = retailers?.map((item, idx) => {
        return {
          id: item.id,
          label: item.name + '  ' + item.channel + ' ' + item.storeCode || idx,
          value: item.name + '  ' + item.channel + ' ' + item.storeCode || idx,
          address: item.address,
        };
      });

      const existRetailer = retailersList.find(
        each => each.id === currentReceipt?.retailerId
      );

      if (existRetailer) {
        setRetailerId(existRetailer.id);
        form.setFieldsValue({
          retailerId: existRetailer.value,
          address: existRetailer.address,
        });
      } else {
        setRetailerId('');
        form.setFieldsValue({
          retailerId: '',
          address: '',
        });
      }
      setRetailerList(retailersList);
    }
  }, [retailers, currentIndex, currentReceipt, form, formRetailer, responseRetailer]);

  useEffect(() => {
    if (!currentReceipt?.fullImageUrl) return;
    const imageUrl = currentReceipt.fullImageUrl;
    const checkIsPdf = imageUrl.toLowerCase().includes('.pdf');
    setIsPdf(checkIsPdf);
  }, [currentReceipt]);

  useEffect(() => {
    if (permissions && permissions.length) {
      const checkPermission = hasReceiptPermissions(permissions);
      setInitialStatus(checkPermission);
    }
  }, [permissions, currentReceipt, form]);

  const [rejectedReasons, setRejectedReasons] = useState({ EN: [], ZH: [], BM: [] });

  useEffect(() => {
    const fetchRejectedReasons = async () => {
      try {
        const response = await fetch('/api/dynamic-content');
        const data = await response.json();
        setRejectedReasons(data);
      } catch (error) {
        console.error('Failed to fetch rejected reasons:', error);
        message.error('Failed to load rejected reasons. Please try again later.');
      }
    };

    fetchRejectedReasons();
  }, []);

  if (!currentReceipt?.fullImageUrl) return null;

  const handleBypassModal = receipt => {
    const duplicate = receipt?.duplicateReceipts?.[0];
    // Format values safely
    const campaignName = duplicate?.campaignEntry?.campaign?.name || '-';
    const amount = duplicate?.amount != null ? duplicate.amount : '-';
    let receiptDate = '-';
    if (duplicate?.receiptDate) {
      receiptDate = moment(duplicate.receiptDate).format('DD/MM/YYYY');
    }
    const email = duplicate?.companyUser?.email || '';
    const phone = duplicate?.companyUser?.phone || '';
    // Build a better designed message using Ant Design Typography and icon
    const message = (
      <div style={{ padding: '8px 0' }}>
        <div style={{ marginBottom: 8 }}>
          <strong>Campaign:</strong>{' '}
          <span style={{ color: '#1890ff' }}>{campaignName}</span>
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>Amount:</strong> <span style={{ color: '#52c41a' }}>RM{amount}</span>
        </div>
        <div style={{ marginBottom: 8 }}>
          <strong>Receipt Date:</strong> <span>{receiptDate}</span>
        </div>
        <div style={{ marginBottom: 16 }}>
          <strong>User (Email/Name):</strong>{' '}
          <span>
            {email}
            {email && phone ? ' / ' : ''}
            {phone}
          </span>
        </div>
        <div style={{ fontWeight: 500, color: '#fa541c' }}>
          Do you want to bypass this receipt?
        </div>
      </div>
    );
    setBypassModalText(message);
    setOpenBypass(true);
  };
  const handleBypassBtn = async () => {
    const { data: updatedData, updateApprovedReceipt } = bypassReceiptData;
    if (!updatedData) return;
    // If remark already exists and is an array, append new remark; else, create array
    const newRemark = 'Bypass by ' + validatorId;
    let remarkArr = [];
    if (Array.isArray(updatedData.remark)) {
      // Only add if not already present
      remarkArr = updatedData.remark.includes(newRemark)
        ? [...updatedData.remark]
        : [...updatedData.remark, newRemark];
    } else if (updatedData.remark) {
      remarkArr =
        updatedData.remark === newRemark
          ? [updatedData.remark]
          : [updatedData.remark, newRemark];
    } else {
      remarkArr = [newRemark];
    }
    const updateData = {
      ...updatedData,
      remark: remarkArr,
      bypass: true,
    };
    const activityMessage = `Bypass Rule at Receipt Validation Page.`;
    const metaData = {
      sourceId: updatedData.id,
      sourceType: 'Receipts Validation',
    };
    logActivity(activityMessage, metaData);
    await validateCurrentReceipt(updateData, updateApprovedReceipt);
  };
  const validateCurrentReceipt = async (updatedData, updateApprovedReceipt) => {
    try {
      const isBypassActive = updatedData.bypass && initialStatus.includes('Bypass');
      if (isBypassActive) {
        setBypassLoading(true);
      }
      const response = updateApprovedReceipt
        ? await ApiService.put(`/api/receipt/validate`, updatedData)
        : await ApiService.patch(`/api/receipt/validate`, updatedData);

      if (response && response.success) {
        if (isBypassActive) {
          setBypassLoading(false);
          setOpenBypass(false);
        }
        form.resetFields();
        setTimeout(() => {
          message.success(response.message);
          validateNow();
          setRetailerId('');
        }, 500);
        const activityMessage = `${response.message} at Receipt Validation Page.`;
        const metaData = {
          sourceId: updatedData.id,
          sourceType: 'Receipts Validation',
        };
        logActivity(activityMessage, metaData);
      } else {
        if (isBypassActive) {
          setBypassLoading(false);
          setOpenBypass(false);
        }
        if (
          response.message.includes('Duplicate detected') &&
          initialStatus.includes('Bypass')
        ) {
          console.error('Duplicate detected:', response.message);
          setBypassReceiptData({ data: updatedData, updateApprovedReceipt });
          handleBypassModal(response.data);
        }
        message.error(response.message);
      }
    } catch (error) {
      console.error('An error occurred:', error);
      message.error(error.message || 'An error occurred');
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmitForm = async values => {
    if (status === 'Approve') {
      setSubmitting(false);
      if (values.items && !values.items.length) {
        return message.error('Please select SKU from the list');
      }

      if (
        values.channel &&
        values.channel?.toLowerCase() !== currentReceipt?.channel?.toLowerCase()
      ) {
        return message.error('Receipt channel is not same, reject it.');
      }
    }

    if (status === 'Reject' || status === 'Issue') {
      const formValues = form.getFieldsValue();
      if (!formValues.reason?.length) {
        setSubmitting(false);
        return message.error('Please select a reason');
      }
    }

    const result = [];
    // If the same SKU ID is entered multiple times
    values.items.forEach(item => {
      const sameSkuItems = values.items.filter(i => i.skuId === item.skuId);
      if (sameSkuItems.length > 1) {
        const totalQuantity = sameSkuItems.reduce(
          (sum, i) => sum + parseFloat(i.quantity),
          0
        );
        const weightedTotalPrice = sameSkuItems.reduce(
          (sum, i) => sum + parseFloat(i.price) * parseFloat(i.quantity),
          0
        );
        const totalPrice = weightedTotalPrice / totalQuantity;
        const totalQuantityStr = String(totalQuantity);
        const totalPriceStr = String(totalPrice.toFixed(2));
        if (!result.some(r => r.skuId === item.skuId)) {
          result.push({
            skuId: item.skuId,
            price: totalPriceStr,
            quantity: totalQuantityStr,
          });
        }
      } else {
        if (!result.some(r => r.skuId === item.skuId)) {
          result.push(item);
        }
      }
    });

    const updatedData = calculateApproveReceipt(
      { ...values, items: result },
      status,
      currentReceipt,
      skuData
    );

    // updatedData.companyId = companyId
    if (retailerId || currentReceipt?.retailerId) {
      updatedData.retailerId = retailerId || currentReceipt?.retailerId;
    }

    if (validatorId) {
      updatedData.validatorId = validatorId;
    }

    if (!retailerId && !currentReceipt?.retailerId) {
      return message.error('Please reselect retailer');
    }

    // check sku is correct or not
    if (updatedData.message && !updatedData.success) {
      return message.error(updatedData.message);
    }

    if (currentReceipt.status === StatusReceipt.APPROVED && status === 'Update') {
      return await validateCurrentReceipt(updatedData, 'Update');
    }

    return await validateCurrentReceipt(updatedData, '');
  };

  const handleOk = async statusType => {
    setStatus(statusType);
    setSubmitting(true);
    if (statusType === 'Reject' || statusType === 'Issue') {
      const formValues = form.getFieldsValue();

      if (!formValues.reason?.length) {
        setSubmitting(false);
        return message.error('Please select a reason');
      }

      const updatedData = {
        ...currentReceipt,
        status:
          statusType === 'Reject' ? StatusReceipt.REJECTED : StatusReceipt.IN_REVIEW,
        reason: formValues.reason,
        validatorId,
        receiptDate: currentReceipt.receiptDate
          ? moment(currentReceipt.receiptDate, 'DD/MM/YYYY').format('YYYY-MM-DD')
          : null,
      };

      if (retailerId || currentReceipt?.retailerId) {
        updatedData.retailerId = retailerId || currentReceipt?.retailerId;
      }

      if (formValues.receiptDate) {
        updatedData.receiptDate = moment(formValues.receiptDate).format('YYYY-MM-DD');
      }

      if (formValues.invoiceNo) {
        updatedData.invoiceNo = formValues.invoiceNo;
      }

      if (formValues.items && formValues.items.length > 0) {
        const result = [];
        formValues.items.forEach(item => {
          result.push({
            id: item.skuRealId,
            skuName: item.skuId,
            price: item.price,
            quantity: item.quantity,
          });
        });

        updatedData.items = result;
      }

      if (formValues.remark) {
        updatedData.remark = formValues.remark;
      }

      return await validateCurrentReceipt(updatedData);
    } else {
      const items = form.getFieldValue('items') || [];

      const hasRemainingAlias = items.some(
        item => item.skuAlias && item.skuAlias.trim() !== ''
      );

      if (hasRemainingAlias) {
        setSubmitting(false);
        return message.error('Please handle all SKU aliases before submitting.');
      }

      setTimeout(() => {
        document.getElementById('submitFunction').click();
      }, 100);
    }
  };

  const handleAddRetailer = () => {
    setIsModalAddRetailer(true);
  };
  const handleCancel = () => {
    setIsModalAddRetailer(false);
  };
  const handleBypassCancel = () => {
    setOpenBypass(false);
  };

  const onSubmitRetailer = async values => {
    const campaignId = currentReceipt.campaignId;
    const payload = { ...values, campaignId };
    try {
      const response = await ApiService.post(`/api/receipt/validate`, payload);
      if (response && response.success) {
        formRetailer.resetFields();
        setTimeout(() => {
          message.success(response.message);
          setIsModalAddRetailer(false);
          setResponseRetailer(response);
          window.location.reload();
        }, 500);
        const activityMessage = `${response.message} at Receipt Validation Page.`;
        const metaData = {
          sourceId: response.data.id,
          sourceType: 'Add Retailer',
        };
        logActivity(activityMessage, metaData);
      } else {
        message.error(response.message);
      }
    } catch (error) {
      console.error('An error occurred:', error);
      message.error(error.message || 'An error occurred');
    }
  };

  const updateToPending = async statusType => {
    const formValues = form.getFieldsValue();
    if (!formValues.remark || !formValues.remark.length) {
      setSubmitting(false);
      return message.error('Please fill in the remarks for update status');
    }

    if (
      currentReceipt.status === StatusReceipt.APPROVED &&
      statusType === StatusReceipt.APPROVED
    ) {
      const data = currentReceipt;
      data.remark = formValues.remark;
      data.validatorId = validatorId;
      data.receiptDate = currentReceipt.receiptDate
        ? moment(currentReceipt.receiptDate, 'DD/MM/YYYY').format('YYYY-MM-DD')
        : null;

      try {
        const response = await ApiService.post(
          `/api/receipt/revertApproveToPending`,
          data
        );
        if (response && response.success) {
          form.resetFields();
          setTimeout(() => {
            message.success(response.message);
            validateNow();
            setRetailerId('');
          }, 500);
          const activityMessage = `${response.message} at Receipt Validation Page.`;
          const metaData = {
            sourceId: currentReceipt.id,
            sourceType: 'Receipts Validation',
          };
          logActivity(activityMessage, metaData);
        } else {
          setTimeout(() => {
            message.error(response.message);
          }, 500);
        }
      } catch (error) {
        console.error('An error occurred:', error);
        message.error(error.message || 'An error occurred');
      }
    } else if (
      currentReceipt.status === StatusReceipt.REJECTED &&
      statusType === StatusReceipt.REJECTED
    ) {
      const data = currentReceipt;
      data.remark = formValues.remark;
      data.validatorId = validatorId;
      data.receiptDate = currentReceipt.receiptDate
        ? moment(currentReceipt.receiptDate, 'DD/MM/YYYY').format('YYYY-MM-DD')
        : null;

      try {
        const response = await ApiService.post(
          `/api/receipt/revertRejectToPending`,
          data
        );
        if (response && response.success) {
          form.resetFields();
          setTimeout(() => {
            message.success(response.message);
            validateNow();
            setRetailerId('');
          }, 500);
          const activityMessage = `${response.message} at Receipt Validation Page.`;
          const metaData = {
            sourceId: currentReceipt.id,
            sourceType: 'Receipts Validation',
          };
          logActivity(activityMessage, metaData);
        } else {
          message.error(response.message);
        }
      } catch (error) {
        console.error('An error occurred:', error);
        message.error(error.message || 'An error occurred');
      }
    }
  };

  const deactivateReceipt = async () => {
    const formValues = form.getFieldsValue();
    if (!formValues.remark || !formValues.remark.length) {
      setSubmitting(false);
      return message.error('Please fill in the remarks to deactivate receipt');
    }

    try {
      const campaignEntryId = currentReceipt.campaignEntryId;
      const receiptId = currentReceipt.id;
      const remarks = [
        'Reasons deactivated: ' + formValues.remark,
        'Deactivated by: ' + validatorId,
      ];

      const response = await ApiService.post(`/api/receipt/deactivate`, {
        campaignEntryId,
        receiptId,
        remarks,
      });

      if (response && response.success) {
        setTimeout(() => {
          message.success(response.message);
          setShowCarousel(false);
          validateNow();
        }, 500);
        const activityMessage = `${response.message} at Receipt Validation Page.`;
        const metaData = {
          sourceId: currentReceipt.id,
          sourceType: 'Receipts Validation',
        };
        logActivity(activityMessage, metaData);
      } else {
        setTimeout(() => {
          message.error(response.message);
        }, 500);
      }
    } catch (error) {
      console.error('An error occurred:', error);
      message.error(error.message || 'An error occurred');
    }
  };

  const handleApproveSKUAlias = async name => {
    setSubmitting(true);

    const skuAlias = form.getFieldValue(['items', name, 'skuAlias']);
    const selectedSkuName = form.getFieldValue(['items', name, 'skuId']);

    const matchedSku = skuData.find(item => item.name === selectedSkuName);
    const skuId = matchedSku ? matchedSku.id : null;
    if (!skuId) {
      setSubmitting(false);
      return message.error(
        'Please select a SKU that matches this alias before approving.'
      );
    }

    try {
      const response = await ApiService.post(`/api/receipt/addSKUAlias`, {
        skuAlias,
        skuId,
      });

      if (response && response.success) {
        setTimeout(() => {
          message.success(response.message);
        }, 500);
        const activityMessage = `${response.message} at Receipt Validation Page.`;
        const metaData = {
          sourceId: currentReceipt.id,
          sourceType: 'Receipts Validation',
          skuInfo: {
            skuAlias: skuAlias,
            skuId: skuId,
          },
        };
        logActivity(activityMessage, metaData);

        form.setFields([
          {
            name: ['items', name, 'skuAlias'],
            value: '',
          },
        ]);
      } else {
        if (response.message === 'Alias already exists for this SKU.') {
          form.setFields([
            {
              name: ['items', name, 'skuAlias'],
              value: '',
            },
          ]);
        }
        message.error(response.message);
      }
    } catch (error) {
      console.error('An error occurred:', error);
      message.error(error.message || 'An error occurred');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div key={currentReceipt?.id}>
      {currentReceipt ? (
        <div className="position-relative">
          {showCarousel && (
            <>
              <div className="left-arrow cursor-pointer" onClick={() => previousSlide()}>
                <LeftSquareFilled
                  className={`font-2-5rem ${
                    currentIndex === 0 ? 'gray-color' : 'dark-blue-color'
                  }`}
                />
              </div>
              <Carousel dots={false} effect="fade" ref={slider} draggable={true}>
                <>
                  <div className="d-flex height80vh white-color">
                    <div className="left-image-container">
                      {currentReceipt?.fullImageUrl && (
                        <div>
                          {isPdf ? (
                            <iframe
                              src={currentReceipt.fullImageUrl}
                              width="100%"
                              height="1000rem"
                              title="PDF Viewer"
                            />
                          ) : (
                            <div>
                              <ReactPanZoom
                                image={currentReceipt.fullImageUrl}
                                alt="receipt"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="right-input-container">
                      <div className="d-flex justify-content-end py-3">
                        {permissionChecker(
                          permissions,
                          UserPermissionNames.CAN_ADD_RETAILER
                        ) && (
                          <Button type="primary" onClick={handleAddRetailer}>
                            Add Retailer
                          </Button>
                        )}
                      </div>
                      <div className="py-1">
                        <Alert
                          message="Informational Customer Receipt"
                          className="custom-alert"
                          description={
                            <>
                              <ul>
                                <li>
                                  <span>
                                    <strong>Name:</strong> {currentReceipt.name}
                                  </span>
                                </li>
                                <li>
                                  <span>
                                    <strong>Phone Number:</strong> {currentReceipt.phone}
                                  </span>
                                </li>
                              </ul>
                              {canViewCustomerCare && (
                                <div
                                  className="d-flex justify-content-center"
                                  style={{ transform: 'translateX(-10%)' }}
                                >
                                  <Button
                                    onClick={() =>
                                      navigate(
                                        `/customers/customer/${currentReceipt.comUserId}`
                                      )
                                    }
                                  >
                                    <EditOutlined /> Edit
                                  </Button>
                                </div>
                              )}
                            </>
                          }
                          type="info"
                          showIcon
                        />
                      </div>

                      <div className="py-1">
                        <Alert
                          type="info"
                          showIcon
                          className="custom-alert"
                          message={
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                              }}
                            >
                              <span>Open AI Remark</span>
                              <Button
                                type="link"
                                size="small"
                                onClick={handleViewAdditional}
                              >
                                View
                              </Button>
                            </div>
                          }
                        />
                      </div>

                      <Form
                        ref={formRef}
                        onFinish={onSubmitForm}
                        onFinishFailed={() => {
                          setSubmitting(false); // Reset submitting state when validation fails
                        }}
                        className="py-1 "
                        form={form}
                        layout="vertical"
                      >
                        {currentReceipt.channelNames?.length ? (
                          <div className="mb-3">
                            <div className="fw-bold">Participated Channels</div>
                            {currentReceipt.channelNames.map((each, idx) => {
                              return (
                                <Tag key={idx} color="purple">
                                  {each}
                                </Tag>
                              );
                            })}
                          </div>
                        ) : null}
                        <Form.Item name="channel" label="Channel">
                          <Input type="text" readOnly={true} />
                        </Form.Item>
                        <Form.Item
                          name="retailerId"
                          label="Retailer"
                          fieldKey="retailerId"
                          rules={[
                            {
                              required: true,
                              message: 'Input value!',
                            },
                          ]}
                        >
                          <AutoComplete
                            onSelect={(value, option) => {
                              setRetailerId(option.id);
                              form.setFieldsValue({ address: option.address });
                            }}
                            options={retailerList}
                            placeholder="Search for state"
                            allowClear
                            filterOption={(inputValue, option) => {
                              return option.label
                                .toUpperCase()
                                .includes(inputValue.toUpperCase());
                            }}
                          />
                        </Form.Item>
                        <Form.Item name="address" label="Retailer Address">
                          <Input
                            type="text"
                            readOnly={true}
                            value={
                              retailers?.find(each => each.id === retailerId)?.address ||
                              ''
                            }
                          />
                        </Form.Item>
                        <Form.Item
                          name="invoiceNo"
                          label="Invoice No"
                          rules={[
                            {
                              required: true,
                              message: 'Input value!',
                            },
                          ]}
                        >
                          <Input type="text" />
                        </Form.Item>
                        <Form.Item
                          name="receiptDate"
                          label="Receipt Date"
                          rules={[
                            {
                              required: true,
                              message: 'Input value!',
                            },
                          ]}
                        >
                          <Input type="date" />
                        </Form.Item>
                        <Form.Item
                          name="isPromo"
                          label="Promotion"
                          rules={[
                            {
                              required: true,
                              message: 'Input value!',
                            },
                          ]}
                        >
                          <Select
                            placeholder="Select promotion"
                            allowClear
                            className="width-100percent"
                          >
                            <Select.Option value={Boolean(true)}>Yes</Select.Option>
                            <Select.Option value={Boolean(false)}>No</Select.Option>
                          </Select>
                        </Form.Item>
                        <Form.List name="items" className="mt-2">
                          {(fields, { add, remove }) => (
                            <>
                              {fields.map(
                                ({ key, name, fieldKey, ...restField }, index) => {
                                  const skuAlias = form.getFieldValue([
                                    'items',
                                    name,
                                    'skuAlias',
                                  ]);

                                  return (
                                    <div key={key}>
                                      <Form.Item
                                        {...restField}
                                        name={[name, 'skuId']}
                                        label="Product"
                                        fieldKey={[fieldKey, 'skuId']}
                                        rules={[
                                          { required: true, message: 'Input value!' },
                                        ]}
                                        className="mt-2"
                                      >
                                        <AutoComplete
                                          options={skuData?.map(item => ({
                                            id: item.id,
                                            label: item.name,
                                            value: item.name,
                                          }))}
                                          placeholder="Search for sku"
                                          allowClear
                                          filterOption={(inputValue, option) =>
                                            option.label
                                              .toUpperCase()
                                              .includes(inputValue.toUpperCase())
                                          }
                                          onSelect={(value, option) => {
                                            const currentItems =
                                              form.getFieldValue('items') || [];
                                            const updatedItems = [...currentItems];

                                            updatedItems[name] = {
                                              ...updatedItems[name],
                                              skuId: value,
                                              skuName: value,
                                              skuRealId: option.id,
                                            };

                                            form.setFieldsValue({ items: updatedItems });
                                          }}
                                        />
                                      </Form.Item>

                                      {currentReceipt?.status === 'IN_REVIEW' &&
                                        skuAlias && (
                                          <div
                                            style={{
                                              marginBottom: 8,
                                              padding: 12,
                                              background: '#FFF9DB',
                                              border: '1px solid #FFE58F',
                                              borderRadius: 8,
                                              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'space-between',
                                            }}
                                          >
                                            <div style={{ color: '#333' }}>
                                              <strong>SKU Alias:</strong> {skuAlias}
                                            </div>

                                            <div style={{ display: 'flex', gap: 8 }}>
                                              <Popconfirm
                                                title="Are you sure this is an alias for the chosen SKU?"
                                                okText="Yes"
                                                cancelText="No"
                                                onConfirm={() =>
                                                  handleApproveSKUAlias(name)
                                                }
                                                onCancel={() => {}}
                                              >
                                                <Button
                                                  type="primary"
                                                  loading={submitting}
                                                  icon={
                                                    <CheckCircleOutlined className="font-19 white-color" />
                                                  }
                                                />
                                              </Popconfirm>

                                              <Button
                                                type="primary"
                                                danger
                                                icon={<MinusCircleOutlined />}
                                                onClick={() => remove(name)}
                                              />
                                            </div>
                                          </div>
                                        )}

                                      <Space>
                                        <Form.Item
                                          {...restField}
                                          name={[name, 'quantity']}
                                          label="Quantity"
                                          rules={[
                                            { required: true, message: 'Input value!' },
                                          ]}
                                        >
                                          <Input
                                            onChange={() => calTotalAmountAndQty()}
                                            type="number"
                                            min={0}
                                          />
                                        </Form.Item>

                                        <Form.Item
                                          {...restField}
                                          name={[name, 'price']}
                                          label="Price"
                                          rules={[
                                            { required: true, message: 'Input value!' },
                                            {
                                              validator: (_, value) => {
                                                const num = parseFloat(value);
                                                if (isNaN(num) || num < 0.01) {
                                                  return Promise.reject(
                                                    new Error(
                                                      'Price must be greater than 0'
                                                    )
                                                  );
                                                }
                                                return Promise.resolve();
                                              },
                                            },
                                          ]}
                                        >
                                          <Input
                                            onChange={() => calTotalAmountAndQty()}
                                            // type="number"
                                            // step="0.01"
                                            // min={0.01}
                                          />
                                        </Form.Item>

                                        <div>
                                          {fields.length > 0 && (
                                            <MinusCircleOutlined
                                              className="red-color"
                                              onClick={() => remove(name)}
                                            />
                                          )}
                                        </div>
                                      </Space>
                                    </div>
                                  );
                                }
                              )}
                              <Form.Item className="mt-2">
                                <Button
                                  type="dashed"
                                  onClick={() => add()}
                                  block
                                  icon={<PlusOutlined />}
                                >
                                  Add SKU
                                </Button>
                              </Form.Item>
                            </>
                          )}
                        </Form.List>

                        <Form.Item
                          name="reason"
                          label={
                            <span>
                              Reasons&nbsp;
                              <Tooltip title="To reject and Issue the receipt">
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
                        >
                          <AutoComplete
                            options={rejectedReasons?.EN?.map(reason => {
                              return {
                                label: reason,
                                value: reason,
                              };
                            })}
                            placeholder="Search for reason"
                            allowClear
                            filterOption={(inputValue, option) => {
                              return option.label
                                .toUpperCase()
                                .includes(inputValue.toUpperCase());
                            }}
                          />
                        </Form.Item>

                        <Form.Item
                          name="remark"
                          label={
                            <span>
                              Remarks&nbsp;
                              <Tooltip title="To revert receipt status to pending or deactivate">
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
                        >
                          <Input
                            type="text"
                            placeholder="Enter remarks for update status"
                          />
                        </Form.Item>

                        <button id="submitFunction" type="submit" className="d-none">
                          submit
                        </button>
                      </Form>
                    </div>
                  </div>
                </>
              </Carousel>
              <div className="right-arrow">
                <RightSquareFilled
                  onClick={() => nextSlide()}
                  className={`font-2-5rem cursor-pointer ${
                    currentIndex + 1 === lastIndex ? 'gray-color' : 'dark-blue-color'
                  }`}
                />
              </div>

              <div className="d-flex mt-1 mt-4 justify-content-between flex-wrap">
                <div>
                  {isPdf ? (
                    <Button>
                      <a
                        href={currentReceipt.fullImageUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open PDF
                      </a>
                    </Button>
                  ) : (
                    <div>
                      {currentReceipt?.imageUrl ? (
                        <Button
                          onClick={() => downloadImage(currentReceipt?.imageUrl, '')}
                        >
                          Download
                        </Button>
                      ) : (
                        <div> </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="d-flex me-4">
                  {currentReceipt?.status === StatusReceipt.APPROVED ? (
                    <>
                      {initialStatus.includes('MoveToPending') && (
                        <Popconfirm
                          title="Confirm to mark as pending?"
                          okText="Yes"
                          cancelText="No"
                          onConfirm={() => updateToPending('APPROVED')}
                          onCancel={() => ''}
                        >
                          <Button
                            block
                            type="default"
                            htmlType="button"
                            className="move-to-pending-btn"
                          >
                            <span>Move To Pending</span>
                          </Button>
                        </Popconfirm>
                      )}
                      {initialStatus.includes('Edit') && (
                        <Popconfirm
                          title="Are you sure?"
                          okText="Yes"
                          cancelText="No"
                          onConfirm={() => handleOk('Update')}
                          onCancel={() => ''}
                        >
                          <Button block type={'primary'} htmlType="submit">
                            <span> Save </span>
                          </Button>
                        </Popconfirm>
                      )}
                      {initialStatus.includes('Deactivate') && (
                        <Popconfirm
                          title="Confirm to permanently deactivate?"
                          okText="Yes"
                          cancelText="No"
                          onConfirm={() => deactivateReceipt()}
                          onCancel={() => ''}
                        >
                          <Button
                            block
                            type={'default'}
                            icon={<InfoCircleOutlined className="font-19 white-color" />}
                            htmlType="button"
                            className="move-to-deactivate-btn"
                          >
                            <span>Deactivate</span>
                          </Button>
                        </Popconfirm>
                      )}
                    </>
                  ) : currentReceipt?.status === StatusReceipt.REJECTED ? (
                    <>
                      {initialStatus.includes('MoveToPending') && (
                        <Popconfirm
                          title="Confirm to mark as pending?"
                          okText="Yes"
                          cancelText="No"
                          onConfirm={() => updateToPending('REJECTED')}
                          onCancel={() => {}}
                        >
                          <Button
                            type={'primary'}
                            htmlType="button"
                            loading={submitting && status === 'Pending'}
                            className="pending-btn"
                          >
                            <span>Move To Pending</span>
                          </Button>
                        </Popconfirm>
                      )}
                      {initialStatus.includes('Deactivate') && (
                        <Popconfirm
                          title="Confirm to permanently deactivate?"
                          okText="Yes"
                          cancelText="No"
                          onConfirm={() => deactivateReceipt()}
                          onCancel={() => ''}
                        >
                          <Button
                            block
                            type={'default'}
                            icon={<InfoCircleOutlined className="font-19 white-color" />}
                            htmlType="button"
                            className="move-to-deactivate-btn"
                          >
                            <span>Deactivate</span>
                          </Button>
                        </Popconfirm>
                      )}
                    </>
                  ) : currentReceipt?.status === StatusReceipt.IN_REVIEW ? (
                    <>
                      {initialStatus.includes('Approve') && (
                        <Popconfirm
                          title="Are you sure?"
                          okText="Yes"
                          cancelText="No"
                          onConfirm={() => handleOk('Approve')}
                          onCancel={() => ''}
                        >
                          <Button
                            classNames="d-flex"
                            type={'primary'}
                            icon={<CheckCircleOutlined className="font-19 white-color" />}
                            className="mx-2"
                            htmlType="submit"
                            loading={submitting}
                          >
                            <span>Approve</span>
                          </Button>
                        </Popconfirm>
                      )}

                      {initialStatus.includes('Reject') && (
                        <Popconfirm
                          title="Are you sure?"
                          okText="Yes"
                          cancelText="No"
                          onConfirm={() => handleOk('Reject')}
                          onCancel={() => ''}
                        >
                          <Button
                            classNames="d-flex"
                            type={'default'}
                            icon={<StopOutlined className="font-19" />}
                            className="mx-2"
                            htmlType="submit"
                            danger
                            loading={submitting}
                          >
                            <span>Reject</span>
                          </Button>
                        </Popconfirm>
                      )}
                    </>
                  ) : currentReceipt?.status === StatusReceipt.PENDING ? (
                    <>
                      {initialStatus.includes('Approve') && (
                        <Popconfirm
                          title="Are you sure?"
                          okText="Yes"
                          cancelText="No"
                          onConfirm={() => handleOk('Approve')}
                          onCancel={() => ''}
                        >
                          <Button
                            classNames="d-flex"
                            type={'primary'}
                            icon={<CheckCircleOutlined className="font-19 white-color" />}
                            className="mx-2"
                            htmlType="submit"
                            loading={submitting}
                          >
                            <span>Approve</span>
                          </Button>
                        </Popconfirm>
                      )}
                      {initialStatus.includes('Issue') && (
                        <Popconfirm
                          title="Are you sure?"
                          okText="Yes"
                          cancelText="No"
                          onConfirm={() => handleOk('Issue')}
                          onCancel={() => ''}
                        >
                          <Button
                            classNames="d-flex"
                            type={'default'}
                            icon={<InfoCircleOutlined className="font-19" />}
                            className="mx-2"
                            htmlType="submit"
                            loading={submitting}
                          >
                            <span>Issue</span>
                          </Button>
                        </Popconfirm>
                      )}
                      {initialStatus.includes('Reject') && (
                        <Popconfirm
                          title="Are you sure?"
                          okText="Yes"
                          cancelText="No"
                          onConfirm={() => handleOk('Reject')}
                          onCancel={() => ''}
                        >
                          <Button
                            classNames="d-flex"
                            type={'default'}
                            icon={<StopOutlined className="font-19" />}
                            className="mx-2"
                            htmlType="submit"
                            danger
                            loading={submitting}
                          >
                            <span>Reject</span>
                          </Button>
                        </Popconfirm>
                      )}
                    </>
                  ) : null}
                </div>
              </div>
            </>
          )}
          <Modal
            visible={isModalAddRetailer}
            onCancel={handleCancel}
            footer={null} // removes "OK" and "Cancel" buttons
          >
            <div className="m-1">
              <h4>Add New Retailer</h4>
              <Form
                ref={formRef}
                onFinish={onSubmitRetailer}
                onFinishFailed={() => {
                  setSubmitting(false);
                }}
                className="padding-1rem"
                form={formRetailer}
                layout="vertical"
                size="large"
              >
                <Form.Item
                  name="name"
                  label="Retailer Name"
                  rules={[
                    {
                      required: true,
                      message: 'Input value!',
                    },
                  ]}
                >
                  <Input required type="text" placeholder="Retailer Name" />
                </Form.Item>

                <Form.Item name="storeCode" label="Store Code">
                  <Input type="text" placeholder="Store Code" />
                </Form.Item>

                <Form.Item name="channel" label="Channel">
                  <Input type="text" placeholder="Channel" />
                </Form.Item>

                <Form.Item name="storeType" label="Store Type">
                  <Input type="text" placeholder="Store Type" />
                </Form.Item>

                <Form.Item name="region" label="Region">
                  <Input type="text" placeholder="Region" />
                </Form.Item>

                <Form.Item name="address" label="Address">
                  <Input.TextArea placeholder="Address" rows={5} />
                </Form.Item>

                <Form.Item name="state" label="State">
                  <Input type="text" placeholder="State" />
                </Form.Item>

                <Form.Item name="postcode" label="Postcode">
                  <Input type="text" placeholder="Postcode" />
                </Form.Item>

                <div className="mt-5 w-100">
                  <button
                    type="submit"
                    className="custom-md-button block"
                    loading={loading}
                  >
                    Submit
                  </button>
                </div>
              </Form>
            </div>
          </Modal>

          {initialStatus.includes('Bypass') && (
            <Modal
              title={
                <span style={{ fontWeight: 700, fontSize: 18 }}>
                  <i
                    className="anticon anticon-warning"
                    style={{ color: '#faad14', marginRight: 8 }}
                  >
                    <svg
                      viewBox="64 64 896 896"
                      focusable="false"
                      data-icon="warning"
                      width="1em"
                      height="1em"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M930.9 779.3L557.2 151.7c-19.6-33.9-68.8-33.9-88.4 0L93.1 779.3c-19.9 34.4 4.3 77.7 44.2 77.7h749.4c39.9 0 64.1-43.3 44.2-77.7zM512 384c17.7 0 32 14.3 32 32v192c0 17.7-14.3 32-32 32s-32-14.3-32-32V416c0-17.7 14.3-32 32-32zm0 384a48 48 0 1 1 0-96 48 48 0 0 1 0 96z"></path>
                    </svg>
                  </i>
                  Receipt Duplication Detected
                </span>
              }
              open={openBypass}
              onOk={handleBypassBtn}
              confirmLoading={bypassLoading}
              onCancel={handleBypassCancel}
              centered
              okText="Bypass"
              cancelText="Cancel"
              bodyStyle={{ minWidth: 340, maxWidth: 480 }}
            >
              {bypassModalText}
            </Modal>
          )}

          <OpenAIRemarkModal
            isModalOpen={isModalOpen}
            handleClose={handleClose}
            selectedJson={selectedJson}
          />
        </div>
      ) : null}
    </div>
  );
};

export default ReceiptModalComponent;
