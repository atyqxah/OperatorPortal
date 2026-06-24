import React, { RefObject } from 'react';

import { Button } from 'antd';
import { FormInstance } from 'antd/lib/form';

import { UserPermissionNames } from '../../../consts/permissions';

// Define interfaces for our data types
interface Sku {
  id: string;
  name: string;
}

interface Brand {
  id: string;
  name: string;
  sku: Sku[];
}

interface GenList {
  id: string;
  name?: string;
}

interface GenListData {
  genlists: GenList[];
}

interface FormData {
  genListId?: GenListData;
  fetchData?: Brand[];
}

// Define the props interface for the component
interface SingleGenFormProps {
  data: FormData;
  Form: React.ComponentType<any>;
  loading: boolean;
  setSkuData: (skus: Sku[]) => void;
  skuData: Sku[];
  permissions: string[];
}

const SingleGenForm = React.forwardRef<HTMLFormElement, SingleGenFormProps>(
  ({ data, Form, loading, setSkuData, skuData, permissions }, ref) => {
    return (
      <div className="pb-3">
        <div className="my-4">
          <div className="mx-5 my-3">
            <h3>Generate Codes</h3>

            <Form
              ref={ref}
              method="POST"
              encType="multipart/form-data"
              className="card p-5"
            >
              <input type="hidden" name="formType" value="singleGen" />

              <label htmlFor="genId">Select Gen Set</label>
              <select required name="genId" className="custom-select-input">
                <option value="" disabled selected>
                  Select Gen ID
                </option>
                {data?.genListId?.genlists.map(list => (
                  <option key={list.id} value={list.id}>
                    {list.name || list.id}
                  </option>
                ))}
              </select>

              <label htmlFor="brandId">Brand</label>
              <select
                required
                name="brandId"
                className="custom-select-input"
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                  const brandId = e.target.value;
                  const brand = data?.fetchData?.find(brand => brand.id === brandId);
                  setSkuData(brand?.sku || []);
                }}
              >
                <option value="" disabled selected>
                  Select Brand ID
                </option>
                {data?.fetchData?.map(brand => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>

              <label htmlFor="skuId">Sku</label>
              <select required name="skuId" className="custom-select-input">
                <option value="" disabled selected>
                  Select Sku ID
                </option>
                {skuData?.map(sku => {
                  return (
                    <option key={sku.id} value={sku.id}>
                      {sku.name}
                    </option>
                  );
                })}
              </select>

              <label className="mt-3" htmlFor="label">
                Batch Name
              </label>
              <input
                required
                placeholder="Batch name"
                type="text"
                name="label"
                className="custom-input"
              />
              <label htmlFor="quantity">Quantity</label>
              <input
                required
                placeholder="Quantity"
                type="number"
                name="quantity"
                className="custom-input"
                min={1}
              />

              <label htmlFor="description">Description</label>
              <input
                placeholder="Description"
                type="text"
                name="description"
                className="custom-input"
              />

              <label htmlFor="prefix">Prefix</label>
              <input
                placeholder="Prefix to override the gen set prefix"
                type="text"
                name="prefix"
                className="custom-input"
                onInput={(e: React.FormEvent<HTMLInputElement>) =>
                  (e.currentTarget.value = e.currentTarget.value.toUpperCase())
                }
              />

              <label htmlFor="suffix">Suffix</label>
              <input
                placeholder="Suffix to override the gen set suffix"
                type="text"
                name="suffix"
                className="custom-input"
                onInput={(e: React.FormEvent<HTMLInputElement>) =>
                  (e.currentTarget.value = e.currentTarget.value.toUpperCase())
                }
              />

              <label htmlFor="url">Url Link</label>
              <input
                placeholder="Url to redirect (eg.) https://something.com?code="
                type="text"
                name="url"
                className="custom-input"
              />

              <div className="mt-5 d-flex justify-content-between flex-wrap">
                {permissions?.includes(
                  UserPermissionNames.CAN_CREATE_SINGLE_GEN_BATCH
                ) && (
                  <Button
                    loading={loading}
                    className="custom-md-button"
                    htmlType="submit"
                  >
                    Submit
                  </Button>
                )}
              </div>
            </Form>
          </div>
        </div>
      </div>
    );
  }
);

export default SingleGenForm;
