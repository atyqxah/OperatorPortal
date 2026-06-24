import { useEffect, useRef } from 'react';

import { json } from '@remix-run/node';
import {
  Form,
  useActionData,
  useLoaderData,
  useNavigate,
  useOutletContext,
} from '@remix-run/react';
import { message } from 'antd';

import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import ApiService from '../../services/ApiService';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import { logActivity } from '../../utils/userActivity';

const { UserPermissionNames } = require('../../consts/permissions');

const sizes = ['NA', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

export const loader = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  try {
    const brands = await prismaByCompany(companyId).brand.findMany({
      where: {
        companyId,
      },
    });

    return { data: brands, companyId: companyId };
  } catch (error) {
    return { data: [], companyId: companyId, error: error.message };
  }
};

export const action = async ({ request }) => {
  // console.log('request hit here ----')
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');

  try {
    const formData = await request.formData();
    const brandId = formData.get('brandId');
    const name = formData.get('name');
    const sizesArr = [];

    formData.forEach((value, key) => {
      if (sizes.includes(key)) {
        sizesArr.push(key);
      }
    });
    const dataRes = await prismaByCompany(companyId).sku.create({
      data: {
        name: name,
        brandId: brandId,
        info: { sizes: sizesArr },
      },
    });
    return json({ success: true, data: dataRes });
  } catch (error) {
    console.error('Error handling file upload:', error);
    return json({ success: false, error: 'Server error' });
  }
};

const AddNewFormatAndSize = () => {
  const { permissions } = useOutletContext();
  const formRef = useRef();
  const navigate = useNavigate();
  const actionData = useActionData();
  const loaderData = useLoaderData();

  useEffect(() => {
    if (!actionData) return;
    if (actionData.error) {
      message.error(actionData.error);
    } else if (actionData.success) {
      message.success('Format and Size Added Successfully');
      if (formRef.current) {
        formRef.current.reset();
      }
      const activityMessage = `Format and Size Added Successfully at Brands Page.`;
      const metaData = {
        sourceId: actionData.data.id,
        sourceName: actionData.data.name,
        sourceType: 'Add Format and Size',
      };
      logActivity(activityMessage, metaData);
    }
  }, [actionData]);

  useEffect(() => {
    if (!loaderData) return;
    if (loaderData.error) {
      message.error(loaderData.error);
    }
  }, [loaderData]);

  usePermissionRedirect(permissions, UserPermissionNames.CAN_ADD_NEW_FORMAT);

  return (
    <div className=" my-5">
      <div className="mx-5 my-3">
        <h3>Add New Format and Size</h3>
        <Form
          ref={formRef}
          className="card p-5"
          method="post"
          encType="application/x-www-form-urlencoded"
        >
          <input
            required
            placeholder="Name"
            type="text"
            name="name"
            className="custom-input"
          />

          <div className="custom-select">
            <select name="brandId" required>
              <option value="">Select Brand</option>
              {loaderData.data.map((brand, idx) => (
                <option key={idx} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            {sizes.map((size, idx) => (
              <div key={idx}>
                <input type="checkbox" id={size} name={size} value={size} />
                <label className="mx-2" htmlFor={size}>
                  {size}
                </label>
              </div>
            ))}
          </div>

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

export default AddNewFormatAndSize;
