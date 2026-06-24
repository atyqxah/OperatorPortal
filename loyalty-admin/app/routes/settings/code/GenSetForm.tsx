import React from 'react';

import { Link } from '@remix-run/react';
import { Button, Select, Space, Tag } from 'antd';
import { FormInstance } from 'antd/lib/form';

import { UserPermissionNames } from '../../../consts/permissions';
import { logActivity } from '../../../utils/userActivity';

interface ColumnItem {
  title: string;
  dataIndex: string;
  key: string;
  render?: (value: any, record?: any) => React.ReactNode;
}

interface BatchData {
  id: string;
  name: string;
  skuName: string;
  scannedCount: number;
  createdAt: string;
  generatedCount: number;
  genSetName: string;
  status: 'success' | 'in-progress' | 'pending' | 'failed';
  s3Keys?: string[];
}

const columnGenList: ColumnItem[] = [
  {
    title: 'Batch Name',
    dataIndex: 'name',
    key: 'name',
  },
  {
    title: 'SKU',
    dataIndex: 'skuName',
    key: 'skuName',
  },

  {
    title: 'Scan Count',
    dataIndex: 'scannedCount',
    key: 'scannedCount',
  },

  {
    title: 'Generated Date',
    dataIndex: 'createdAt',
    key: 'createdAt',
    render: (i: string) => {
      return new Date(i).toLocaleString();
    },
  },
  {
    title: 'Quantity',
    dataIndex: 'generatedCount',
    key: 'generatedCount',
  },

  {
    title: 'Gen Set',
    dataIndex: 'genSetName',
    key: 'genSetName',
  },

  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    render: (i: string) => {
      if (i === 'success') {
        return <Tag color="green">Success</Tag>;
      } else if (i === 'in-progress') {
        return <Tag color="blue">In Progress</Tag>;
      } else if (i === 'pending') {
        return <Tag color="orange">Processing</Tag>;
      } else if (i === 'failed') {
        return <Tag color="red">Fail</Tag>;
      }
    },
  },
  {
    title: 'View Details',
    dataIndex: 'id',
    key: 'id',
    render: (batchId: string) => {
      return (
        <div>
          {batchId && (
            <Link key={batchId} to={`?tab=viewInstances&batchId=${batchId}`}>
              <Tag className="cursor-pointer" color="purple">
                View Instances
              </Tag>
            </Link>
          )}
        </div>
      );
    },
  },
  {
    title: 'Download Unique Codes CSV',
    dataIndex: 's3Keys',
    key: 's3Keys',
    render: (s3Keys: string[] | undefined) => {
      const downloadUrl = s3Keys && s3Keys.length ? s3Keys[0] : null;

      const downloadBatchList = (): void => {
        console.log('downloadUrl', downloadUrl);
        const activityMessage = `Downloaded Code Batch List Manual Report.`;
        logActivity(activityMessage);
      };

      return (
        <div>
          {downloadUrl && (
            <Tag className="cursor-pointer" color="blue">
              <a
                href={downloadUrl}
                download="sample.csv"
                className="ml-3"
                target="_blank"
                rel="noreferrer"
                onClick={downloadBatchList}
              >
                Unique Code Url Download
              </a>
            </Tag>
          )}
        </div>
      );
    },
  },
];

interface GenSetFormProps {
  data?: any;
  Form: React.ComponentType<any>;
  handleArrayChange: (value: string[]) => void;
  excludeArray: string;
  loading: boolean;
  permissions?: string[];
}

const GenSetForm = React.forwardRef<HTMLFormElement, GenSetFormProps>(
  ({ data, Form, handleArrayChange, excludeArray, loading, permissions }, ref) => {
    interface OptionType {
      value: string;
      label: string;
    }

    const optionsArray: OptionType[] = [];
    for (let i = 10; i < 36; i++) {
      optionsArray.push({
        value: i.toString(36) + i,
        label: i.toString(36) + i,
      });
    }

    return (
      <div className="my-5">
        <div className="mx-5 my-3">
          <h3>Add Gen Set </h3>

          <Form
            ref={ref}
            method="POST"
            encType="multipart/form-data"
            className="card p-5"
          >
            <input type="hidden" name="formType" value="genSet" />
            <label className="mt-3" htmlFor="GenSetName">
              Gen Set Name
            </label>
            <input
              required
              placeholder=" Gen Set Name"
              type="text"
              name="name"
              className="custom-input"
            />

            <label className="mt-3" htmlFor="codeLength">
              Code Length
            </label>
            <input
              required
              placeholder="Unique Code Length e.g. 10"
              type="number"
              name="codeLength"
              className="custom-input"
              min={1}
            />

            <label className="mt-3" htmlFor="includeUpperCase">
              Include Upper Case?
            </label>
            <select name="includeUpperCase" className="custom-select-input">
              <option key="true" value="true">
                True
              </option>
              <option key="false" value="false">
                False
              </option>
            </select>

            <label className="mt-3" htmlFor="includeNumber">
              Include Number?
            </label>
            <select name="includeNumber" className="custom-select-input">
              <option key="true" value="true">
                True
              </option>
              <option key="false" value="false">
                False
              </option>
            </select>

            <label className="mt-3" htmlFor="includeSymbol">
              Include Symbol?
            </label>
            <select name="includeSymbol" className="custom-select-input">
              <option key="true" value="true">
                True
              </option>
              <option key="false" value="false">
                False
              </option>
            </select>

            <label className="mt-3" htmlFor="excludeArray">
              Exclude alphabets or characters?
            </label>
            <Space className="width-100percent" direction="vertical">
              <Select
                mode="tags"
                className="width-100percent"
                placeholder="Please select"
                tokenSeparators={[',']}
                onChange={handleArrayChange}
                options={optionsArray}
              />
            </Space>
            <input
              name="excludeArray"
              className="custom-input d-none"
              value={excludeArray}
            />

            <label className="mt-3" htmlFor="allowDuplicate">
              Allow Unique Code Duplicate?
            </label>
            <select name="allowDuplicate" className="custom-select-input">
              <option key="false" value="false">
                False
              </option>
              <option key="true" value="true">
                True
              </option>
            </select>

            <label htmlFor="prefix">Prefix</label>
            <input
              placeholder="Prefix of the code eg. ABC123456RRR (prefix = ABC)"
              type="text"
              name="prefix"
              className="custom-input"
            />

            <label htmlFor="suffix">Suffix</label>
            <input
              placeholder="Suffix of the code eg. ABC123456RRR  (suffix = RRR)"
              type="text"
              name="suffix"
              className="custom-input"
            />

            <div className="mt-5 d-flex justify-content-between flex-wrap">
              {permissions?.includes(UserPermissionNames.CAN_CREATE_GEN_SET) && (
                <Button loading={loading} className="custom-md-button" htmlType="submit">
                  Submit
                </Button>
              )}
            </div>
          </Form>
        </div>
      </div>
    );
  }
);

export { GenSetForm, columnGenList };
