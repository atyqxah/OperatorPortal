import { useEffect, useRef, useState } from 'react';

import { QuestionCircleOutlined } from '@ant-design/icons';
import { StatusReceipt } from '@prisma/client';
import { useOutletContext } from '@remix-run/react';
import {
  Alert,
  AutoComplete,
  Button,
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

import ApiService from '../services/ApiService';
import { logActivity } from '../utils/userActivity';
import { hasReceiptPermissions } from '../utils/userPermissionFunc';

const DisplayReceiptInfoModal = ({
  currentReceipt,
  skuData,
  retailers,
  isModalOpen,
  handleOk,
  handleCancel,
  companyUserId,
  companyId,
  adminUserId,
}) => {
  const { permissions } = useOutletContext();
  DisplayReceiptInfoModal.propTypes = {
    currentReceipt: PropTypes.object,
    skuData: PropTypes.array.isRequired,
    retailers: PropTypes.array,
    isModalOpen: PropTypes.bool,
    handleOk: PropTypes.func,
    handleCancel: PropTypes.func,
    companyUserId: PropTypes.string,
    companyId: PropTypes.string,
    adminUserId: PropTypes.string,
  };
  const formRef = useRef();
  const [form] = Form.useForm();
  const fileInputRef = useRef(null);
  const [replaceImgUrl, setReplaceImgUrl] = useState(false);
  const [receiptImageUrl, setReceiptImageUrl] = useState(currentReceipt?.fullImageUrl);
  const [imageLoading, setImageLoading] = useState(false);
  const [retailerList, setRetailerList] = useState([]);
  const [retailerId, setRetailerId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [initialStatus, setInitialStatus] = useState([]);

  useEffect(() => {
    if (currentReceipt) {
      const skuData =
        currentReceipt?.skuDataList && currentReceipt?.skuDataList?.length
          ? currentReceipt?.skuDataList?.map(each => {
              return {
                ...each,
                skuId: each.skuName,
              };
            })
          : [];

      form.setFieldsValue({
        receiptDate:
          currentReceipt?.receiptDate &&
          moment(currentReceipt?.receiptDate, 'DD/MM/YYYY').format('YYYY-MM-DD'),
        amount: currentReceipt?.amount,
        isPromo: currentReceipt?.isPromo ? true : false,
        invoiceNo: currentReceipt?.invoiceNo,
        items: skuData,
        channel: currentReceipt?.channel,
        reason: currentReceipt?.reason,
        address: currentReceipt?.address,
        retailerId: currentReceipt?.storeName,
      });
      setReceiptImageUrl(currentReceipt.fullImageUrl);
    }
  }, [currentReceipt, form]);

  useEffect(() => {
    if (retailers?.length && currentReceipt) {
      const retailersList = retailers.map((item, idx) => ({
        id: item.id,
        label: item.name + ' ' + item.channel + ' ' + item.storeCode || idx,
        value: item.name + ' ' + item.channel + ' ' + item.storeCode || idx,
        address: item.address,
      }));

      setRetailerList(retailersList);

      const existRetailer = retailersList.find(
        each => each.id === currentReceipt.retailerId
      );

      if (existRetailer) {
        setRetailerId(existRetailer.id);
        form.setFieldsValue({
          retailerId: existRetailer.value,
          address: existRetailer.address,
        });
      }
    }
  }, [retailers?.length, currentReceipt]);

  useEffect(() => {
    if (permissions && permissions.length) {
      const checkPermission = hasReceiptPermissions(permissions);
      setInitialStatus(checkPermission);
    }
  }, [permissions, currentReceipt, form]);

  const handleFileChange = event => {
    const file = event.target.files[0];
    if (file) {
      // Do any validation or state update here
      setReceiptImageUrl(URL.createObjectURL(file));
      setReplaceImgUrl(true); // For preview purpose
    }
  };

  const replaceImageButton = () => {
    fileInputRef.current.click();
  };

  const submitFunction = async () => {
    try {
      if (formRef.current) {
        setImageLoading(true);
        const formData = new FormData();

        // Get the file from the file input
        const file = fileInputRef.current.files[0];
        if (file) {
          formData.append('imageData', file);
        }
        // Add any other form data if needed
        formData.append('companyUserId', companyUserId);
        formData.append('campaignId', currentReceipt.campaignId);
        formData.append('companyId', companyId);

        // Fetch call to submit the form data
        const response = await fetch('/api/customers', {
          method: 'POST',
          body: formData,
          headers: {
            Accept: 'application/json',
          },
        });

        if (!response.ok) {
          setImageLoading(false);
          throw new Error('Network response was not ok');
        }

        const result = await response.json();

        // Handle the result as needed
        if (result.success) {
          const response = await fetch('/api/customers', {
            method: 'PATCH',
            body: JSON.stringify({
              receiptId: currentReceipt.id,
              imageUrl: result.url,
            }),
            headers: {
              Accept: 'application/json',
            },
          });

          if (!response.ok) {
            setImageLoading(false);
            throw new Error('Network response was not ok');
          }

          const result2 = await response.json();
          if (result2) {
            setImageLoading(false);
            message.success('Image uploaded successfully');
          }
        } else {
          setImageLoading(false);
          console.error('Error uploading image:', result.error);
        }
      }
    } catch (error) {
      setImageLoading(false);
      console.error('Unexpected error:', error);
    }
  };

  const handleUpdate = async () => {
    try {
      const values = await form.validateFields(); // Validate and get form values
      const updatedData = {
        ...values,
        retailerId,
        companyId,
        companyUserId,
        campaignId: currentReceipt.campaignId,
        campaignEntryId: currentReceipt.campaignEntryId,
        id: currentReceipt.id,
        status: currentReceipt.status,
        totalReceiptAmount: currentReceipt.totalReceiptAmount,
        totalSkuQty: currentReceipt.totalSkuQty,
        adminUserId: currentReceipt.adminUserId,
      };

      const response = await ApiService.put(`/api/receipt/validate`, updatedData);

      if (!response.success) {
        throw new Error('Failed to update receipt information');
      } else {
        message.success('Receipt updated successfully');
        handleOk();
        window.location.reload();
      }
    } catch (error) {
      message.error(`Error: ${error.message}`);
    }
  };

  const [isPdf, setIsPdf] = useState(false);

  useEffect(() => {
    if (!currentReceipt?.fullImageUrl) return;
    const imageUrl = currentReceipt.fullImageUrl;
    const checkIsPdf = imageUrl.toLowerCase().includes('.pdf');
    setIsPdf(checkIsPdf);
  }, [currentReceipt]);

  if (!currentReceipt?.fullImageUrl) return null;

  const UpdateToPending = async (update, statusType) => {
    setSubmitting(true);
    const formValues = form.getFieldsValue();
    if (!formValues.remark || !formValues.remark.length) {
      setSubmitting(false);
      return message.error('Please fill in the remarks for update status');
    }

    if (
      update.status === StatusReceipt.APPROVED &&
      statusType === StatusReceipt.APPROVED
    ) {
      const data = update;
      data.remark = formValues.remark;
      data.adminUserId = adminUserId;
      data.receiptDate = update.receiptDate
        ? moment(update.receiptDate, 'DD/MM/YYYY').format('YYYY-MM-DD')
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
            handleOk();
            window.location.reload();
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
    } else if (
      update.status === StatusReceipt.REJECTED &&
      statusType === StatusReceipt.REJECTED
    ) {
      const data = currentReceipt;
      data.remark = formValues.remark;
      data.adminUserId = adminUserId;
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
            handleOk();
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
    setSubmitting(false);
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
        'Deactivated by: ' + adminUserId,
      ];

      const response = await ApiService.post(`/api/receipt/deactivate`, {
        campaignEntryId,
        receiptId,
        remarks,
      });

      if (response && response.success) {
        setTimeout(() => {
          message.success(response.message);
          handleOk();
          window.location.reload();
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

  return (
    <Modal
      width={1200}
      open={isModalOpen}
      onOk={handleOk}
      onCancel={handleCancel}
      centered
      footer={[
        // status is "approved"
        ...(currentReceipt?.status === StatusReceipt.APPROVED
          ? [
              <>
                <div className="d-flex justify-self-end">
                  <Button key="cancel" onClick={handleCancel}>
                    Cancel
                  </Button>

                  {initialStatus.includes('Edit') && (
                    <Button key="update" type="primary" onClick={handleUpdate}>
                      Update
                    </Button>
                  )}

                  {initialStatus.includes('MoveToPending') && (
                    <Popconfirm
                      title="Confirm to mark as pending?"
                      okText="Yes"
                      cancelText="No"
                      onConfirm={() =>
                        UpdateToPending(currentReceipt, StatusReceipt.APPROVED)
                      }
                      onCancel={() => ''}
                    >
                      <Button
                        key="pending"
                        style={{ backgroundColor: '#FFAC1C', color: 'white' }}
                        loading={submitting}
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
                        key="deactivate"
                        className="move-to-deactivate-btn"
                        loading={submitting}
                      >
                        <span>Deactivate</span>
                      </Button>
                    </Popconfirm>
                  )}
                </div>
              </>,
            ]
          : []),

        // status is "rejected"
        ...(currentReceipt?.status === 'REJECTED'
          ? [
              <>
                <div className="d-flex justify-self-end">
                  {initialStatus.includes('MoveToPending') && (
                    <Popconfirm
                      title="Confirm to mark as pending?"
                      okText="Yes"
                      cancelText="No"
                      onConfirm={() =>
                        UpdateToPending(currentReceipt, StatusReceipt.REJECTED)
                      }
                      onCancel={() => ''}
                    >
                      <Button
                        key="pending"
                        style={{ backgroundColor: '#FFAC1C', color: 'white' }}
                        onClick={() =>
                          UpdateToPending(currentReceipt, StatusReceipt.REJECTED)
                        }
                        loading={submitting}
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
                        type="default"
                        htmlType="button"
                        className="move-to-deactivate-btn"
                      >
                        <span>Deactivate</span>
                      </Button>
                    </Popconfirm>
                  )}
                </div>
              </>,
            ]
          : []),

        // status is "issued"
        ...(currentReceipt?.status === StatusReceipt.IN_REVIEW
          ? [
              <>
                <div className="d-flex justify-self-end">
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
                        type="default"
                        htmlType="button"
                        className="move-to-deactivate-btn"
                      >
                        <span>Deactivate</span>
                      </Button>
                    </Popconfirm>
                  )}
                </div>
              </>,
            ]
          : []),
      ]}
    >
      <div className="d-flex height80vh text-white">
        <div className="left-image-container">
          {receiptImageUrl && (
            <div>
              {isPdf ? (
                <iframe
                  src={receiptImageUrl}
                  width="100%"
                  height="1000rem"
                  title="PDF Viewer"
                />
              ) : (
                <div>
                  <ReactPanZoom image={receiptImageUrl} alt="receipt" />
                </div>
              )}
            </div>
          )}
        </div>
        <div className="right-input-container">
          <div className="mt-4">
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
                </>
              }
              type="info"
              showIcon
            />
          </div>
          <Form className="mt-3" form={form} layout="vertical">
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
                filterOption={(inputValue, option) =>
                  option.label.toUpperCase().includes(inputValue.toUpperCase())
                }
              />
            </Form.Item>

            <Form.Item name="address" label="Retailer Address">
              <Input type="text" readOnly={true} />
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
              <Input type="text" readOnly={true} />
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
              <Input type="date" readOnly={true} />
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
              <Select placeholder="Select promotion" className="width-100percent">
                <Select.Option value={Boolean(true)}>Yes</Select.Option>
                <Select.Option value={Boolean(false)}>No</Select.Option>
              </Select>
            </Form.Item>

            <Form.List name="items" className="mt-2">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, fieldKey, ...restField }, index) => (
                    <div key={key}>
                      <Form.Item
                        {...restField}
                        name={[name, 'skuId']}
                        label="Product"
                        fieldKey={[fieldKey, 'skuId']}
                        rules={[
                          {
                            required: true,
                            message: 'Input value!',
                          },
                        ]}
                        className="mt-2"
                      >
                        <AutoComplete placeholder="Search for sku" />
                      </Form.Item>
                      <Space>
                        <Form.Item
                          {...restField}
                          name={[name, 'quantity']}
                          label="Quantity"
                          rules={[
                            {
                              required: true,
                              message: 'Input value!',
                            },
                          ]}
                        >
                          <Input readOnly={true} type="number" min={0} />
                        </Form.Item>
                        <Form.Item
                          {...restField}
                          name={[name, 'price']}
                          label="Price"
                          rules={[
                            {
                              required: true,
                              message: 'Input value!',
                            },
                          ]}
                        >
                          <Input readOnly={true} type="number" step="0.01" min={0.01} />
                        </Form.Item>
                      </Space>
                    </div>
                  ))}
                </>
              )}
            </Form.List>

            <Form.Item
              name="reason"
              label={
                <span>
                  Reasons&nbsp;
                  <Tooltip title="To reject the receipt">
                    <QuestionCircleOutlined style={{ color: '#1890ff' }} />
                  </Tooltip>
                </span>
              }
              rules={[
                {
                  required: false,
                },
              ]}
            >
              <AutoComplete placeholder="Search for reason" />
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
              <Input type="text" placeholder="Enter remarks for update status" />
            </Form.Item>
          </Form>
        </div>
      </div>
      {initialStatus.includes('Edit') && (
        <Form ref={formRef} method="POST" encType="multipart/form-data">
          <div className="component-button-receipt">
            <div className="button-change-receipt">
              <Button type="primary" onClick={replaceImageButton}>
                Change Receipt
              </Button>

              <input
                id="receipt_image_upload"
                type="file"
                ref={fileInputRef}
                className="d-none"
                onChange={handleFileChange}
                accept="image/png, image/jpeg , image/jpg, image/webp, pdf"
                name="receipt_image"
              />
            </div>

            <div className="button-change-receipt">
              {replaceImgUrl ? (
                <Button
                  loading={imageLoading}
                  htmlType="submit"
                  type="primary"
                  onClick={submitFunction}
                >
                  Save File
                </Button>
              ) : null}
            </div>
          </div>
        </Form>
      )}
    </Modal>
  );
};

export default DisplayReceiptInfoModal;
