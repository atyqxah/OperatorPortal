import { useEffect, useRef, useState } from 'react';

import { RewardType, VoucherType } from '@prisma/client';
import {
  unstable_composeUploadHandlers as composeUploadHandlers,
  unstable_createMemoryUploadHandler as createMemoryUploadHandler,
  json,
  unstable_parseMultipartFormData as parseMultipartFormData,
} from '@remix-run/node';
import {
  Form,
  useActionData,
  useLoaderData,
  useNavigate,
  useOutletContext,
} from '@remix-run/react';
import { message } from 'antd';

import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import { getSession } from '../../session';
import { s3UploadPublicHandler } from '../../utils/aws.server';
import { prismaByCompany } from '../../utils/db.server';
import { logActivity } from '../../utils/userActivity';

const { UserPermissionNames } = require('../../consts/permissions');

export const loader = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const searchParams = new URL(request.url).searchParams;
  // Access the pointshopId parameter from the searchParams object
  const rewardId = searchParams.get('id');
  if (rewardId) {
    try {
      const reward = await prismaByCompany(companyId).reward.findUnique({
        where: {
          id: rewardId,
        },
      });

      return {
        success: true,
        reward: reward,
      };
    } catch (error) {
      return {
        success: false,
        reward: null,
        error: 'Internal Server Error',
      };
    }
  } else {
    return {
      success: false,
      reward: null,
      update: false,
    };
  }
};

export const action = async ({ request }) => {
  // console.log('request hit here ----')
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  const searchParams = new URL(request.url).searchParams;
  // Access the pointshopId parameter from the searchParams object
  const rewardId = searchParams.get('id');

  switch (request.method) {
    case 'POST': {
      try {
        const key = `${companyId}/rewards/`;
        const uploadHandler = composeUploadHandlers(
          (file, options) => {
            if (file?.name === 'image_url' && file?.filename) {
              return s3UploadPublicHandler(file, { key: key });
            }
          }, // Pass key to s3UploadPublicHandler
          createMemoryUploadHandler()
        );

        const formData = await parseMultipartFormData(request, uploadHandler);

        // get the reward data
        const rewardData = await prismaByCompany(companyId).reward.findUnique({
          where: {
            id: rewardId,
          },
        });

        formData.forEach((value, key) => {
          // console.log(`Field ------: ${key}, Value: ${value}`)

          if (key === 'image_url') {
            if (typeof value === 'string') {
              // console.log('hit here image_url', value)
              formData.set('image_url', value);
            } else {
              formData.set('image_url', rewardData.imageUrl);
            }
          }
          // this is to handle info object
        });

        const resData = await prismaByCompany(companyId).reward.update({
          where: { id: rewardId },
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
            companyId: companyId,
          },
        });

        // console.log('formData1', formData1)

        return json({ success: true, data: resData });
        // Rest of your code...
      } catch (error) {
        console.error('Error handling file upload:', error);
        return json({ success: false, data: null, error: 'Update failed' });
      }
    }
  }
};

const EditReward = () => {
  const { permissions } = useOutletContext();
  const navigate = useNavigate();
  const actionData = useActionData();
  const loaderData = useLoaderData();
  const formRef = useRef();
  const [imageUrl, setImageUrl] = useState(null);

  useEffect(() => {
    if (!actionData) return;
    if (actionData.success) {
      message.success('Reward Updated Successfully');
      if (formRef.current) {
        formRef.current.reset();
      }
      const activityMessage = `Reward Updated Successfully at Rewards Page.`;
      const metaData = {
        sourceId: actionData.data.id,
        sourceName: actionData.data.name,
        sourceType: 'Updated Reward',
      };
      logActivity(activityMessage, metaData);
    } else if (!actionData.success) {
      message.error('Something went wrong');
    }
  }, [actionData]);

  useEffect(() => {
    if (!loaderData) return;
    if (loaderData.reward) {
      const { reward } = loaderData;
      // console.log('formRef.current', formRef.current.elements)
      const formInput = formRef.current.elements;

      setImageUrl(reward.imageUrl);
      formInput['id'].defaultValue = reward.id;
      formInput['name'].defaultValue = reward.name || '';
      formInput['shortCode'].defaultValue = reward.shortCode || '';
      formInput['description'].defaultValue = reward.description || '';
      formInput['rewardValue'].defaultValue = reward.rewardValue || '';
      formInput['qtyMax'].defaultValue = reward.qtyMax || '';
      formInput['isActive'].defaultValue = reward.isActive ? 'Active' : 'Inactive';
    }
  }, [loaderData]);

  usePermissionRedirect(permissions, UserPermissionNames.CAN_EDIT_REWARD);

  return (
    <div className="my-5">
      <div className="mx-5 my-3">
        <h3>Edit Reward</h3>

        <Form
          ref={formRef}
          method="POST"
          encType="multipart/form-data"
          className="card p-5"
        >
          <input type="text" name="id" className="custom-input d-none" />

          <label htmlFor="category">Select Category</label>
          <input
            type="text"
            className="custom-input"
            defaultValue={loaderData?.reward?.category}
            readOnly
          />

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
          <select
            required
            name="type"
            className="custom-input"
            defaultValue={loaderData?.reward?.type}
            readOnly
          >
            {Object.keys(RewardType).map((curr, idx) => (
              <option key={idx} value={curr}>
                {curr}
              </option>
            ))}
          </select>

          <label htmlFor="voucherType">Voucher Type</label>
          <select
            required
            name="voucherType"
            className="custom-input"
            defaultValue={loaderData?.reward?.voucherType}
            readOnly
          >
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
          <select
            required
            name="isActive"
            className="custom-input"
            defaultValue={loaderData?.reward?.isActive ? 'Active' : 'Inactive'}
          >
            {['Active', 'Inactive'].map((curr, idx) => (
              <option key={idx} value={curr}>
                {curr}
              </option>
            ))}
          </select>

          <label htmlFor="image_url">Reward Image</label>
          <input
            id="point-shop-item-input"
            type="file"
            accept="image/png, image/jpeg, image/jpg"
            name="image_url"
            className="custom-input"
          />

          {imageUrl ? (
            <div>
              <img className="image-5rem-contain" src={imageUrl} alt="" />
            </div>
          ) : null}

          <div className="mt-5 d-flex justify-content-between flex-wrap">
            <button className="custom-md-button" type="submit">
              Submit
            </button>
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

export default EditReward;
