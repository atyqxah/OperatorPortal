import { useEffect, useRef } from 'react';

import type { RewardType, VoucherType } from '@prisma/client';
import type { ActionFunction } from '@remix-run/node';
import { json, unstable_parseMultipartFormData } from '@remix-run/node';
import { Form, useActionData, useNavigate } from '@remix-run/react';

import { getSession } from '../../../session';
import { prismaByCompany } from '../../../utils/db.server';
import { uploadHandler } from '../../../utils/functions';

// Define types for our action data response
interface ActionData {
  success: boolean;
  data: any | null;
  error?: string;
}

// Define types for the reward data
interface RewardData {
  name: string;
  shortCode: string;
  description: string;
  type: string;
  voucherType: string;
  rewardValue: string;
  qtyMax: number;
  isActive: boolean;
  imageUrl: string;
  category: string[];
  companyId: string;
}

export const action: ActionFunction = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId') as string;

  switch (request.method) {
    case 'POST': {
      try {
        const key = `${companyId}/rewards/`;
        const formData = await unstable_parseMultipartFormData(request, uploadHandler);

        const resData = await prismaByCompany(companyId).reward.create({
          data: {
            name: formData.get('name') as string,
            shortCode: formData.get('shortCode') as string,
            description: formData.get('description') as string,
            type: formData.get('type') as RewardType,
            voucherType: formData.get('voucherType') as VoucherType,
            rewardValue: formData.get('rewardValue') as string,
            qtyMax: Number(formData.get('qtyMax')),
            isActive: formData.get('isActive') === 'Active',
            imageUrl: formData.get('image_url') as string,
            category: { set: [formData.get('category') as string] },
            companyId: companyId,
          },
        });

        return json<ActionData>({ success: true, data: resData });
      } catch (error) {
        console.error('Error handling file upload:', error);
        return json<ActionData>({
          success: false,
          data: null,
          error: 'Upload failed',
        });
      }
    }
    default:
      return json<ActionData>({
        success: false,
        data: null,
        error: 'Method not allowed',
      });
  }
};

const AddCodeGenerator = () => {
  const navigate = useNavigate();
  const data = useActionData<ActionData>();
  const formRef = useRef<HTMLFormElement>(null);

  // useEffect(() => {
  //   if (!data) return
  //   if (data.success) {
  //     message.success('Reward Added Successfully')
  //     if (formRef.current) {
  //       formRef.current.reset()
  //     }
  //   } else if (!data.success) {
  //     message.error('Something went wrong')
  //   }
  // }, [data])

  return (
    <div className="my-5">
      <div className="mx-5 my-3">
        <h3>Add New Code Generator</h3>

        <Form
          ref={formRef}
          method="POST"
          encType="multipart/form-data"
          className="card p-5"
        >
          <label htmlFor="batchLabel">Batch Label</label>
          <input
            required
            placeholder="Batch Label"
            type="text"
            name="batchLabel"
            className="custom-input"
          />

          <label htmlFor="productLabel">Product Label</label>
          <input
            required
            placeholder="Product Label (using sku_id)"
            type="text"
            name="productLabel"
            className="custom-input"
          />

          <label className="mt-3" htmlFor="genSet">
            Gen Set
          </label>
          <input
            required
            placeholder="Item ID"
            type="text"
            name="genSet"
            className="custom-input"
          />

          <label htmlFor="totalCode">Total Code</label>
          <input
            required
            placeholder="Total Code"
            type="text"
            name="totalCode"
            className="custom-input"
          />

          <label htmlFor="scannedCode">Scanned Code</label>
          <input
            required
            placeholder="Scanned Code"
            type="text"
            name="scannedCode"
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

          <div className="mt-5 d-flex justify-content-between flex-wrap">
            <button className="custom-md-button" type="submit">
              Submit
            </button>
            <button
              className="custom-md-button"
              type="button"
              onClick={() => navigate('/code/generator?tab=Gen List')}
            >
              Cancel
            </button>
          </div>
        </Form>
      </div>
    </div>
  );
};

export default AddCodeGenerator;
