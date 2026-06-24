import { useEffect, useRef, useState } from 'react';

import { json } from '@remix-run/node';
import { Form, useActionData, useLoaderData, useNavigate } from '@remix-run/react';
import { Button, Select, message } from 'antd';

import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import { logActivity } from '../../utils/userActivity';
import { regionList, storeTypeList } from './retailerHelper';

export const loader = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const searchParams = new URL(request.url).searchParams;
  const retailerId = searchParams.get('id');

  try {
    const retailer = await prismaByCompany(companyId).retailer.findMany({
      where: {
        id: retailerId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const retailerData = retailer.length === 1 ? retailer[0] : retailer;

    const channel = await prismaByCompany(companyId).retailer.findMany({
      where: {
        companyId,
      },
      select: {
        channel: true,
      },
    });

    // Extracting unique channels using Set
    const uniqueChannels = [
      ...new Set(channel.map(item => item.channel).filter(channel => channel !== null)),
    ];

    return {
      success: true,
      listChannels: uniqueChannels,
      retailers: retailerData,
      companyId: companyId,
    };
  } catch (error) {
    console.log('error', error);
    return {
      success: false,
      listChannels: null,
      retailers: null,
      error: 'Internal Server Error',
    };
  }
};

export const action = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const searchParams = new URL(request.url).searchParams;
  const retailerId = searchParams.get('id');

  if (!companyId) throw new Response('Invalid Company ID', { status: 401 });
  switch (request.method) {
    case 'POST': {
      const formData = await request.formData();

      const storeCode = [formData.get('storeCode')];
      const phone = [formData.get('phoneNumber')];

      const validStoreCode = storeCode.filter(p => p !== '');
      const validPhone = phone.filter(e => e !== '');

      let duplicateCodes = [];

      if (validStoreCode.length > 0) {
        const storeCodeDuplicates = await prismaByCompany(companyId).retailer.findMany({
          where: {
            AND: [
              {
                id: {
                  not: retailerId, // Exclude the specific ID
                },
              },
              {
                storeCode: {
                  in: validStoreCode,
                  mode: 'insensitive', // Case-insensitive search
                },
              },
            ],
          },
        });

        if (storeCodeDuplicates.length > 0) {
          duplicateCodes = [
            ...duplicateCodes, // Spread previous duplicates
            ...storeCodeDuplicates.map(dup => ({
              ...dup,
              duplicatedField: dup.storeCode,
              source: 'Store Code',
            })),
          ];
        }
      }

      if (validPhone.length > 0) {
        const phoneDuplicates = await prismaByCompany(companyId).retailer.findMany({
          where: {
            AND: [
              {
                id: {
                  not: retailerId, // Exclude the specific ID
                },
              },
              {
                phone: {
                  in: validPhone,
                },
              },
            ],
          },
        });

        if (phoneDuplicates.length > 0) {
          duplicateCodes = [
            ...duplicateCodes, // Spread previous duplicates
            ...phoneDuplicates.map(dup => ({
              ...dup,
              duplicatedField: dup.phone,
              source: 'Phone Number',
            })),
          ];
        }
      }

      if (!duplicateCodes.length) {
        await prismaByCompany(companyId).retailer.updateMany({
          where: {
            id: retailerId,
          },
          data: {
            name: formData.get('name'),
            phone: formData.get('phoneNumber'),
            storeCode: formData.get('storeCode'),
            storeType: formData.get('storeType'),
            region: formData.get('region'),
            address: formData.get('address'),
            city: formData.get('city'),
            state: formData.get('state'),
            postcode: formData.get('postcode'),
            status: formData.get('isActive'),
            channel: formData.get('channel'),
          },
        });
        const retailer = {
          id: retailerId,
          name: formData.get('name'),
        };
        return json({ success: true, retailer: retailer });
      } else {
        return json({
          success: false,
          data: 0,
          error: `already exist! Duplicate: ${duplicateCodes
            .map(each => each.duplicatedField)
            .join(', ')}`,
        });
      }
    }
  }
};

const EditRetailer = () => {
  const loaderData = useLoaderData();
  const navigate = useNavigate();
  const formRef = useRef();
  const actionData = useActionData();
  const [selectedStoreType, setSelectedStoreType] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [loading, setLoading] = useState(false);
  const { Option } = Select;

  const handleClick = () => {
    setLoading(true);
    if (actionData) {
      setLoading(false);
    }

    setTimeout(() => {
      setLoading(false);
    }, 3000);
  };

  useEffect(() => {
    if (!actionData) return;
    if (actionData.success) {
      message.success(` Successfully Updated!`);
      const activityMessage = `Retailer Updated Successfully at Retailer Management Page.`;
      const metaData = {
        sourceId: actionData.retailer.id,
        sourceName: actionData.retailer.name,
        sourceType: 'Retailer Management',
      };
      logActivity(activityMessage, metaData);
    } else if (!actionData.success) {
      message.error(actionData.error);
    }
    setLoading(false);
  }, [actionData]);

  const status = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'DEACTIVATED'];

  const handleChangeStoreType = label => {
    setSelectedStoreType(label);
  };

  const handleChangeRegion = label => {
    setSelectedRegion(label);
  };

  return (
    <div className="my-5">
      <div className="mx-5 my-3">
        <h3>Update retailer</h3>

        <Form
          ref={formRef}
          method="POST"
          encType="multipart/form-data"
          className="card p-5"
        >
          <input
            style={{ display: 'none' }}
            type="text"
            name="id"
            className="custom-input"
          />

          <label htmlFor="name">
            Retailer Name <span style={{ color: 'red' }}>*</span>
          </label>
          <input
            required
            placeholder="Name"
            type="text"
            name="name"
            defaultValue={loaderData?.retailers.name}
            className="custom-input"
            onInvalid={e => {
              e.preventDefault(); // Prevent form submission
              const errorMessage = e.target.nextElementSibling;
              if (errorMessage) errorMessage.style.display = 'block';
            }}
            onInput={e => {
              e.target.setCustomValidity(''); // Reset error when user types
              e.target.value = e.target.value.replace(/[^A-Za-z\s]/g, ''); //alphabet only
              const errorMessage = e.target.nextElementSibling;
              if (errorMessage) errorMessage.style.display = 'none';
            }}
          />
          <span
            className="error-message"
            style={{ display: 'none', color: 'red', marginBottom: '0.5rem' }}
          >
            Retailer Name is required
          </span>

          <label htmlFor="storeCode">
            Store Code <span style={{ color: 'red' }}>*</span>
          </label>
          <input
            required
            type="text"
            placeholder="Store Code"
            name="storeCode"
            defaultValue={loaderData?.retailers.storeCode}
            className="custom-input"
            onInvalid={e => {
              console.log('---invalid', e);
              e.preventDefault(); // Prevent form submission
              const errorMessage = e.target.nextElementSibling;
              if (errorMessage) errorMessage.style.display = 'block';
            }}
            onInput={e => {
              e.target.setCustomValidity(''); // Reset error when user types
              const errorMessage = e.target.nextElementSibling;
              if (errorMessage) errorMessage.style.display = 'none';
            }}
          />
          <span
            className="error-message"
            style={{ display: 'none', color: 'red', marginBottom: '0.5rem' }}
          >
            Store Code is required
          </span>

          <label htmlFor="phoneNumber">
            Phone Number <span style={{ color: 'red' }}>*</span>
          </label>
          <input
            required
            placeholder="Phone Number"
            type="number"
            name="phoneNumber"
            defaultValue={loaderData?.retailers.phone}
            className="custom-input"
            min={0}
            onInvalid={e => {
              e.preventDefault(); // Prevent form submission
              const errorMessage = e.target.nextElementSibling;
              if (errorMessage) errorMessage.style.display = 'block';
            }}
            onInput={e => {
              e.target.setCustomValidity(''); // Reset error when user types
              const errorMessage = e.target.nextElementSibling;
              if (errorMessage) errorMessage.style.display = 'none';
            }}
          />
          <span
            className="error-message"
            style={{ display: 'none', color: 'red', marginBottom: '0.5rem' }}
          >
            Phone Number is required
          </span>

          <label htmlFor="storeType">Store Type</label>
          <Select
            placeholder="Select a store type"
            name="storeType"
            value={
              selectedStoreType ? selectedStoreType : loaderData?.retailers.storeType
            }
            onChange={handleChangeStoreType}
            showSearch
            filterOption={(input, option) =>
              option?.children.toLowerCase().includes(input.toLowerCase())
            }
          >
            {storeTypeList.map(code => (
              <Option key={code.value} value={code.label} className="custom-input">
                {code.label}
              </Option>
            ))}
          </Select>
          <input
            type="hidden"
            name="storeType"
            value={selectedStoreType || ''}
            className="custom-input"
          />

          <label className="mt-3" htmlFor="region">
            Region
          </label>
          <Select
            placeholder="Select a region"
            name="region"
            value={selectedRegion ? selectedRegion : loaderData?.retailers.region}
            onChange={handleChangeRegion}
          >
            {regionList.map(code => (
              <Option key={code.value} value={code.label} className="custom-input">
                {code.label}
              </Option>
            ))}
          </Select>
          <input type="hidden" name="region" value={selectedRegion || ''} />

          <label className="mt-3" htmlFor="address">
            Address
          </label>
          <input
            type="text"
            placeholder="Address"
            name="address"
            defaultValue={loaderData?.retailers.address}
            className="custom-input"
          />

          <label htmlFor="city">City</label>
          <input
            type="text"
            placeholder="City"
            name="city"
            defaultValue={loaderData?.retailers.city}
            className="custom-input"
            onInput={e => (e.target.value = e.target.value.replace(/[^A-Za-z\s]/g, ''))} // alphabet only
          />

          <label htmlFor="state">State</label>
          <input
            type="text"
            placeholder="State"
            name="state"
            defaultValue={loaderData?.retailers.state}
            className="custom-input"
            onInput={e => (e.target.value = e.target.value.replace(/[^A-Za-z\s]/g, ''))} // alphabet only
          />

          <label htmlFor="postcode">Postcode</label>
          <input
            type="number"
            placeholder="Postcode"
            name="postcode"
            defaultValue={loaderData?.retailers.postcode}
            className="custom-input"
            min={0}
          />

          <label htmlFor="isActive">Active</label>
          <select
            required
            name="isActive"
            className="custom-input"
            defaultValue={loaderData?.retailer?.isActive}
          >
            {status.map((curr, idx) => (
              <option key={idx} value={curr}>
                {curr}
              </option>
            ))}
          </select>

          <label htmlFor="channel">Channel</label>
          <select
            required
            name="channel"
            className="custom-input"
            defaultValue={loaderData?.retailer?.channel}
          >
            {loaderData?.listChannels.map((curr, idx) => (
              <option key={idx} value={curr}>
                {curr}
              </option>
            ))}
          </select>

          <div className="mt-5 d-flex justify-content-between flex-wrap">
            <Button
              loading={loading}
              className="custom-md-button"
              htmlType="submit"
              onClick={handleClick}
            >
              Submit
            </Button>
            <Button
              className="custom-md-button"
              type="button"
              onClick={() => navigate('/retailer')}
            >
              Cancel
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
};

export default EditRetailer;
