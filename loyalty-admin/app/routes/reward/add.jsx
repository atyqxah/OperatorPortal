import { useEffect, useRef, useState } from 'react';

import { RewardType, VoucherType } from '@prisma/client';
import {
  unstable_composeUploadHandlers as composeUploadHandlers,
  unstable_createMemoryUploadHandler as createMemoryUploadHandler,
  json,
  unstable_parseMultipartFormData as parseMultipartFormData,
} from '@remix-run/node';
import { Form, useActionData, useNavigate, useOutletContext } from '@remix-run/react';
import { Button, message } from 'antd';

import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import { getSession } from '../../session';
import { s3UploadPublicHandler } from '../../utils/aws.server';
import { prismaByCompany } from '../../utils/db.server';
import { logActivity } from '../../utils/userActivity';

const { UserPermissionNames } = require('../../consts/permissions');

export const action = async ({ request }) => {
  // console.log('request hit here ----')
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  switch (request.method) {
    case 'POST': {
      try {
        const key = `${companyId}/rewards/`;
        const uploadHandler = composeUploadHandlers(
          (file, options) => {
            if (file?.name === 'image_url') {
              return s3UploadPublicHandler(file, { key: key });
            }
          }, // Pass key to s3UploadHandler
          createMemoryUploadHandler()
        );

        const formData = await parseMultipartFormData(request, uploadHandler);

        const resData = await prismaByCompany(companyId).reward.create({
          data: {
            name: formData.get('name'),
            shortCode: formData.get('shortCode'),
            description: formData.get('description'),
            type: formData.get('type'),
            voucherType: formData.get('voucherType'),
            rewardValue: formData.get('rewardValue'),
            qtyMax: Number(formData.get('qtyMax')),
            isActive: formData.get('isActive') === 'Active' ? true : false,
            imageUrl: formData.get('image_url'),
            category: { set: [formData.get('category')] },
            companyId: companyId,
          },
        });

        // console.log('formData1', formData1)

        return json({ success: true, data: resData });
        // Rest of your code...
      } catch (error) {
        console.error('Error handling file upload:', error);
        return json({ success: false, data: null, error: 'Upload failed' });
      }
    }
  }
};

const AddReward = () => {
  const { permissions } = useOutletContext();
  const navigate = useNavigate();
  const data = useActionData();
  const formRef = useRef();
  const [loading, setLoading] = useState(false);

  const handleClick = () => {
    setLoading(true);
    if (data) {
      setLoading(false)
    }else{
      setTimeout(() => {
        setLoading(false);
      }, 5000);
    }
  };

  useEffect(() => {
    if (!data) return;
    if (data.success) {
      message.success('Reward Added Successfully');
      if (formRef.current) {
        formRef.current.reset();
      }
      const activityMessage = `Reward Added Successfully at Rewards Page.`;
      const metaData = {
        sourceId: data.data.id,
        sourceName: data.data.name,
        sourceType: 'Add New Reward',
      };
      logActivity(activityMessage, metaData);
    } else if (!data.success) {
      message.error('Something went wrong');
    }
    setLoading(false);
  }, [data]);
  usePermissionRedirect(permissions, UserPermissionNames.CAN_ADD_NEW_REWARD);

  return (
    <div className="my-5">
      <div className="mx-5 my-3">
        <h3>Add Reward</h3>
        <Form
          ref={formRef}
          method="POST"
          encType="multipart/form-data"
          className="card p-5"
        >
          <label htmlFor="category">Select Category</label>
          <select required name="category" className="custom-input">
            {['SHOP_ITEM', 'CAMPAIGN'].map((curr, idx) => (
              <option key={idx} value={curr}>
                {curr}
              </option>
            ))}
          </select>

          <label htmlFor="name">Name</label>
          <input
            required
            placeholder="Name"
            type="text"
            name="name"
            className="custom-input"
          />

          <label className="mt-3" htmlFor="shortCode">
            Short Code
          </label>
          <input
            required
            placeholder="Item ID"
            type="text"
            name="shortCode"
            className="custom-input"
          />

          <label htmlFor="description">Item Description</label>
          <textarea
            type="text"
            placeholder="Description"
            name="description"
            className="custom-input"
          />

          <label htmlFor="type">Reward Type</label>
          <select required name="type" className="custom-input">
            {Object.keys(RewardType).map((curr, idx) => (
              <option key={idx} value={curr}>
                {curr}
              </option>
            ))}
          </select>

          <label htmlFor="voucherType">Voucher Type</label>
          <select required name="voucherType" className="custom-input">
            {Object.keys(VoucherType).map((curr, idx) => (
              <option key={idx} value={curr}>
                {curr}
              </option>
            ))}
          </select>

          <label htmlFor="rewardValue">Points for redemption</label>
          <input
            required
            type="number"
            placeholder="Reward Value"
            name="rewardValue"
            className="custom-input"
          />

          <label htmlFor="rewardValue">Max Quantity</label>
          <input
            required
            type="number"
            placeholder="Max Quantity"
            name="qtyMax"
            className="custom-input"
          />

          <label htmlFor="isActive">Active</label>
          <select required name="isActive" className="custom-input">
            {['Active', 'Inactive'].map((curr, idx) => (
              <option key={idx} value={curr}>
                {curr}
              </option>
            ))}
          </select>

          <label htmlFor="image_url">Reward Image</label>
          <input
            required
            id="point-shop-item-input"
            type="file"
            accept="image/png, image/jpeg, image/jpg"
            name="image_url"
            className="custom-input"
          />

          <div className="mt-5 d-flex justify-content-between flex-wrap">
            <Button
              loading={loading}
              className="custom-md-button"
              htmlType="submit"
              onClick={handleClick}
            >
              Submit
            </Button>
            <button
              className="custom-md-button"
              type="button"
              onClick={() => navigate('/settings/rewards?status=all')}
            >
              Cancel
            </button>
          </div>
        </Form>
      </div>
    </div>
  );
};

export default AddReward;
