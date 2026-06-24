import { json } from '@remix-run/node';
import { useLoaderData } from '@remix-run/react';
import { message } from 'antd';
import { ClientOnly } from 'remix-utils';

import TiersTable from '../components/Tiers/TiersListTable.js/TiersTable';
import { API } from '../consts/API';
// import { useState, createElement } from 'react'

import { getTiersByCompanyId } from '../controller/tier.controller';
import ApiService from '../services/ApiService';

const ROUTE_NAME = 'Tiers';
// SEO metadata
export const meta = () => {
  return [{ title: ROUTE_NAME }, { name: ROUTE_NAME, content: `${ROUTE_NAME} list` }];
};

// backend
export async function loader() {
  const companyId = process.env.COMPANY_ID;
  if (!companyId) throw new Response('Invalid Company ID', { status: 401 });

  const data = await getTiersByCompanyId(companyId);
  return json({ data, companyId });
}

// frontend
export default function TiersPage() {
  const { data: tierList, companyId } = useLoaderData();
  const [messageApi, contextHolder] = message.useMessage();

  const handleOnAdd = async _data => {
    const { name, level, multiplier, minUnits, isActive } = _data;

    const reqBody = {
      name,
      companyId,
      level,
      multiplier,
      minUnits,
      isActive,
    };

    try {
      const res = await ApiService.post(API.tiers.create, reqBody);
      messageApi.success(res.message);

      return res.data;
    } catch (err) {
      messageApi.error(String(err));
    }
  };

  const handleOnUpdate = async _data => {
    const { id, name, level, multiplier, minUnits, isActive } = _data;

    const reqBody = {
      id,
      name,
      companyId,
      level,
      multiplier,
      minUnits,
      isActive,
    };

    try {
      console.log(reqBody);
      const res = await ApiService.put(API.tiers.update, reqBody);
      messageApi.success(res.message);

      return res.data;
    } catch (err) {
      messageApi.error(String(err));
    }
  };

  const handleOnDelete = async tierId => {
    try {
      const res = await ApiService.delete(API.tiers.delete, { id: tierId });
      messageApi.success(res.message);

      return res.data;
    } catch (err) {
      messageApi.error(String(err));
    }
  };

  // ClientOnly is a component that only renders on the client. (not SSR)
  return (
    <ClientOnly>
      {() => (
        <>
          {contextHolder}
          <div className="px-4">
            <h1>{ROUTE_NAME}</h1>
          </div>

          <TiersTable
            data={tierList ?? []}
            onAdd={handleOnAdd}
            onUpdate={handleOnUpdate}
            onDelete={handleOnDelete}
          />
        </>
      )}
    </ClientOnly>
  );
}
