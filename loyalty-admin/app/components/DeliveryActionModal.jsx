import { useEffect, useRef, useState } from 'react';

import { LeftSquareFilled, RightSquareFilled } from '@ant-design/icons';
import { useOutletContext } from '@remix-run/react';
import { Button, Carousel, Form, Input, Popconfirm, message } from 'antd';
import PropTypes from 'prop-types';

import { UserPermissionNames } from '../consts/permissions';
import ApiService from '../services/ApiService';

const DeliveryActionModal = ({
  currentReceipt,
  previousSlide,
  currentIndex,
  nextSlide,
  lastIndex,
  validateNow,
  validatorId,
  companyId,
}) => {
  DeliveryActionModal.propTypes = {
    currentReceipt: PropTypes.object, // Add prop validation for currentReceipt
    previousSlide: PropTypes.func.isRequired,
    currentIndex: PropTypes.number.isRequired,
    nextSlide: PropTypes.func.isRequired,
    lastIndex: PropTypes.number.isRequired,
    validateNow: PropTypes.func.isRequired,
    validatorId: PropTypes.string,
    companyId: PropTypes.string.isRequired,
  };
  const { permissions } = useOutletContext();

  const [form] = Form.useForm();
  const slider = useRef(null);
  const [receiptData, setReceiptData] = useState(null);
  const [hasPermissionToEdit, setHasPermissionToEdit] = useState(false);

  useEffect(() => {
    if (permissions && permissions.length) {
      const checkPermission = permissions.includes(
        UserPermissionNames.CAN_EDIT_REWARD_TRANSFER
      );
      setHasPermissionToEdit(checkPermission);
    }
  }, [permissions]);

  useEffect(() => {
    if (currentReceipt) {
      const voucherType = currentReceipt.voucherType;
      setReceiptData(currentReceipt.campaignInput[voucherType]);
    }
  }, [currentReceipt, currentIndex, form]);

  useEffect(() => {
    if (receiptData) {
      Object.keys(receiptData).map((key, index) => {
        return form.setFieldsValue({ [key]: receiptData[key] });
      });
    }
  }, [receiptData, form]);

  const validateCurrentReceipt = async updatedData => {
    try {
      const response = await ApiService.put(`/api/receipt/validate`, {
        ...updatedData,
        voucherType: currentReceipt.voucherType,
      });

      if (response && response.success) {
        form.resetFields();
        setTimeout(() => {
          message.success('Successfully updated');
          validateNow();
        }, 500);
      } else {
        message.error(response.message || response.message);
      }
    } catch (error) {
      console.error('An error occurred:', error);
      message.error(error.message || 'An error occurred');
    }
  };

  // console.log('currentReceipt', currentReceipt)

  const handleOk = async statusType => {
    let updatedData = {};
    if (validatorId) {
      updatedData.validatorId = validatorId;
      updatedData.companyId = companyId;
      updatedData.campaignEntryId = currentReceipt?.campaignEntryId;
      updatedData.updateDelivery = 'updateDelivery'; // this is required to update the delivery
    }
    return await validateCurrentReceipt(updatedData);
  };
  // console.log('currentReceipt', currentReceipt)
  // console.log('retailers', retailers)
  // data fetching
  // console.log('retailerId', retailerId)
  return (
    <div key={currentReceipt?.id}>
      {currentReceipt ? (
        <div className="position-relative">
          <div className="left-arrow cursor-pointer" onClick={() => previousSlide()}>
            <LeftSquareFilled
              className={`large-text ${
                currentIndex === 0 ? 'color-inactive' : 'color-default'
              }`}
            />
          </div>

          <Carousel dots={false} effect="fade" ref={slider} draggable={true}>
            <>
              <div className="d-flex height70vh white-color">
                <div className="left-image-container  bg-white "></div>

                <div className="right-input-container">
                  <Form className="p-4" form={form} layout="vertical">
                    {receiptData &&
                      Object.keys(receiptData).map((key, index) => (
                        <Form.Item
                          key={index}
                          name={key}
                          label={<div className="text-capitalize">{key}</div>}
                        >
                          <Input readOnly={true} type="text" value={receiptData[key]} />
                        </Form.Item>
                      ))}

                    <button id="submitFunction" type="submit" className="display-none">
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
              className={` cursor-pointer large-text ${
                currentIndex + 1 === lastIndex ? 'color-inactive' : 'color-default'
              }`}
            />
          </div>

          <div className="d-flex mt-1 mt-4 justify-content-between flex-wrap">
            <div></div>

            <div className="d-flex me-4">
              {hasPermissionToEdit ? (
                <Popconfirm
                  title="Are you sure?"
                  okText="Yes"
                  cancelText="No"
                  onConfirm={() => handleOk('Update')}
                  onCancel={() => ''}
                >
                  <Button className="width-300" type={'primary'} htmlType="submit">
                    <span> Approve </span>
                  </Button>
                </Popconfirm>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default DeliveryActionModal;
