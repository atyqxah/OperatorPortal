import { useEffect } from 'react';

import {
  unstable_composeUploadHandlers as composeUploadHandlers,
  unstable_createMemoryUploadHandler as createMemoryUploadHandler,
  json,
  unstable_parseMultipartFormData as parseMultipartFormData,
} from '@remix-run/node';
import { Form, useActionData, useNavigate, useOutletContext } from '@remix-run/react';
import { message } from 'antd';

import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import ApiService from '../../services/ApiService';
import { getSession } from '../../session';
import { s3UploadPublicHandler } from '../../utils/aws.server';
import { prismaByCompany } from '../../utils/db.server';
import { logActivity } from '../../utils/userActivity';

const { UserPermissionNames } = require('../../consts/permissions');

export const action = async ({ request }) => {
  // console.log('request hit here ----')
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  try {
    const key = `${companyId}/brands/`;
    const uploadHandler = composeUploadHandlers(
      file => {
        if (file?.name === 'brandImage') {
          return s3UploadPublicHandler(file, { key: key });
        }
      }, // Pass key to s3UploadHandler
      createMemoryUploadHandler()
    );

    const formData = await parseMultipartFormData(request, uploadHandler);

    const brandImage = formData.get('brandImage');
    const name = formData.get('name');
    const description = formData.get('description');

    if (!brandImage) {
      return json({
        success: false,
        error: 'Something went wrong while uploading',
      });
    }

    const dataRes = await prismaByCompany(companyId).brand.create({
      data: {
        name: name,
        description: description,
        imageUrl: brandImage,
        companyId: companyId,
      },
    });
    return json({ success: true, data: dataRes });

    // Rest of your code...
  } catch (error) {
    console.error('Error handling file upload:', error);
    return json({ success: false, data: null, error: 'File upload failed' });
  }
};

const AddNewBrand = () => {
  const { permissions } = useOutletContext();
  const navigate = useNavigate();
  const data = useActionData();

  useEffect(() => {
    if (!data) return;
    if (data.success) {
      message.success('Brand Added Successfully');
      const activityMessage = `Brand Added Successfully at Brands Page.`;
      const metaData = {
        sourceId: data.data.id,
        sourceName: data.data.name,
        sourceType: 'Add New Brand',
      };
      logActivity(activityMessage, metaData);
    } else if (!data.success) {
      message.error('Something went wrong');
    }
  }, [data]);

  usePermissionRedirect(permissions, UserPermissionNames.CAN_ADD_NEW_BRAND);

  return (
    <div className=" my-5">
      <div className="mx-5 my-3">
        <h3>Add New Brand</h3>
        <Form className="card p-5" method="post" encType="multipart/form-data">
          <input
            required
            placeholder="Name"
            type="text"
            name="name"
            className="custom-input"
          />

          <input
            required
            type="text"
            placeholder="Description"
            name="description"
            className="custom-input"
          />

          <input
            required
            id="avatar-input"
            type="file"
            accept="image/png, image/jpeg , image/jpg"
            name="brandImage"
            className="custom-input"
          />

          <div className="mt-5 d-flex justify-content-between flex-wrap">
            <button className="custom-md-button" type="submit">
              Submit
            </button>
            <button
              className="custom-md-button"
              type="button"
              onClick={() => navigate('/settings/brands')}
            >
              Cancel
            </button>
          </div>
        </Form>
      </div>
    </div>
  );
};

export default AddNewBrand;
