import { useEffect, useRef, useState } from 'react';

import { QuestionCircleOutlined } from '@ant-design/icons';
import {
  unstable_composeUploadHandlers as composeUploadHandlers,
  unstable_createMemoryUploadHandler as createMemoryUploadHandler,
  json,
  unstable_parseMultipartFormData as parseMultipartFormData,
} from '@remix-run/node';
import { Form, useActionData, useLoaderData, useNavigate } from '@remix-run/react';
import { Alert, Button, List, Modal, Table, Tooltip, message } from 'antd';

import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import { logActivity } from '../../utils/userActivity';
import vouchers from '../../utils/vouchers.csv';

export const loader = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const searchParams = new URL(request.url).searchParams;
  const rewardId = searchParams.get('id');

  try {
    const reward = await prismaByCompany(companyId).reward.findUnique({
      where: {
        id: rewardId,
      },
    });

    const company = await prismaByCompany(companyId).company.findUnique({
      where: {
        id: companyId,
      },
    });

    const actualRewardInstance = await prismaByCompany(companyId).rewardInstance.count({
      where: {
        rewardId: rewardId,
        value: {
          not: 'PLACEHOLDER',
        },
      },
    });

    const usedInstances = await prismaByCompany(companyId).rewardInstance.count({
      where: {
        rewardId: rewardId,
        status: 'REWARDED',
      },
    });

    const retrievedInstances = await prismaByCompany(companyId).rewardInstance.count({
      where: {
        rewardId: rewardId,
        status: 'RETRIEVED',
      },
    });

    const totalPlaceholderInstance = await prismaByCompany(
      companyId
    ).rewardInstance.count({
      where: {
        rewardId: rewardId,
        value: 'PLACEHOLDER',
        isActive: true,
        deletedAt: null,
      },
    });

    const usedPlaceholderInstance = await prismaByCompany(companyId).rewardInstance.count(
      {
        where: {
          rewardId: rewardId,
          value: 'PLACEHOLDER',
          status: 'REWARDED',
        },
      }
    );

    return {
      success: true,
      reward: reward,
      company: company,
      totalPlaceholderInstance: totalPlaceholderInstance,
      actualRewardInstance: actualRewardInstance,
      usedInstances: usedInstances,
      retrievedInstances: retrievedInstances,
      usedPlaceholderInstance: usedPlaceholderInstance,
    };
  } catch (error) {
    return {
      success: false,
      reward: null,
      error: 'Internal Server Error',
    };
  }
};

export const action = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const searchParams = new URL(request.url).searchParams;
  const rewardId = searchParams.get('id');
  const loaderData = await loader({ request });
  const rewardValue = loaderData?.reward?.rewardValue;
  const maxQty = loaderData?.reward?.qtyMax;

  if (!rewardId) {
    return json({
      success: false,
      data: null,
      error: 'Reward not found',
    });
  }
  switch (request.method) {
    case 'POST': {
      try {
        const contentType = request.headers.get('Content-Type') || '';
        const clonedRequest = request.clone();

        if (contentType.includes('multipart/form-data')) {
          const uploadHandler = composeUploadHandlers(async (file, options) => {
            if (file?.name === 'csv_file') {
              try {
                const chunks = [];
                for await (const chunk of file.data) {
                  chunks.push(chunk);
                }
                const resData = await new Blob(chunks, {
                  type: file.contentType,
                }).text();

                return resData;
              } catch (error) {
                console.error('Error handling CSV file:', error);
                return null;
              }
            }
            return undefined;
          }, createMemoryUploadHandler());

          const formData = await parseMultipartFormData(clonedRequest, uploadHandler);
          const actionType = formData.get('actionType');

          if (actionType === 'placeholderInstance') {
            const instances = formData.get('addRewardInstance');
            if (!instances) {
              return json({
                success: false,
                data: null,
                error: 'Missing number of instances',
                type: 'ADD_REWARD_INSTANCES_PLACEHOLDER',
              });
            }

            try {
              await prismaByCompany(companyId).rewardInstance.createMany({
                data: Array.from({ length: Number(instances) }, () => ({
                  value: 'PLACEHOLDER',
                  rewardId: rewardId,
                  isActive: true,
                  companyId: companyId,
                })),
              });
              return json({
                success: true,
                data: `Successfully added ${instances} Reward Instance (Value: PLACEHOLDER)`,
                type: 'ADD_REWARD_INSTANCES_PLACEHOLDER',
              });
            } catch (error) {
              console.error('Error handling create instances:', error);
              return json({
                success: false,
                data: null,
                error: `Error: ${error}`,
                type: 'ADD_REWARD_INSTANCES_PLACEHOLDER',
              });
            }
          } else if (actionType === 'uploadCsv') {
            const fileList = formData.get('csv_file');
            if (!fileList) {
              return json({
                success: false,
                data: null,
                error: 'No CSV file provided',
                type: 'ADD_REWARD_INSTANCES',
              });
            }

            const eachList = fileList
              .split('\n')
              .map(line => line.replace(/['"']/g, '').replace(/\s/g, ''))
              .filter(x => x && !/^,+$/.test(x));

            const hasEmptyColumn = list => {};

            if (hasEmptyColumn(eachList)) {
              return json({
                success: false,
                data: null,
                error: 'CSV contains empty columns!',
                type: 'ADD_REWARD_INSTANCES',
              });
            }

            const isValid = eachList.every(item => {
              const columns = item.split(',');
              return columns[1] === rewardValue;
            });

            if (!isValid) {
              return json({
                success: false,
                data: null,
                error:
                  'codes values inside CSV file is not the same with the reward value!',
                type: 'ADD_REWARD_INSTANCES',
              });
            }

            const values = eachList.map(eachCode => eachCode.split(',')[0]);
            const expiredAt = eachList.map(eachCode => eachCode.split(',')[2]);

            const newExpiredAt = expiredAt.map(each => {
              if (each === '' || each === null || each === undefined) {
                return null;
              }
              const newDate = new Date(each);
              return newDate;
            });

            const hasInvalidDate = newExpiredAt.some(
              date => date !== null && isNaN(date.getTime())
            );

            if (hasInvalidDate) {
              return json({
                success: false,
                data: 0,
                error: 'CSV contains invalid date!',
                type: 'ADD_REWARD_INSTANCES',
              });
            }

            const now = new Date();
            // 45 days * 24 hours/day * 60 minutes/hour * 60 seconds/minute * 1000 ms/second
            const minValidTime = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000);

            const isAlreadyExpired = newExpiredAt.some(date => {
              return date !== null && date.getTime() < now.getTime(); // Date is before current time
            });

            const isExpiringSoon = newExpiredAt.some(date => {
              return date !== null && date.getTime() < minValidTime.getTime(); // Date is within 45 days from now
            });

            if (isAlreadyExpired) {
              return json({
                success: false,
                data: 0,
                error: 'Vouchers are already expired!',
              });
            }

            if (isExpiringSoon) {
              return json({
                success: false,
                data: 0,
                error: 'Vouchers are expiring soon!',
              });
            }

            const duplicateCodes = await prismaByCompany(
              companyId
            ).rewardInstance.findMany({
              where: {
                value: {
                  in: values,
                  mode: 'insensitive',
                },
                companyId: companyId,
                isActive: true,
                deletedAt: null,
                status: {
                  not: 'RETRIEVED',
                },
              },
            });

            const currentQty = await prismaByCompany(companyId).rewardInstance.count({
              where: {
                companyId: companyId,
                rewardId: rewardId,
                isActive: true,
              },
            });

            let newMaxQty = 0;

            if (values.length + currentQty > maxQty) {
              newMaxQty = values.length + currentQty;
            } else {
              newMaxQty = maxQty;
            }

            if (!duplicateCodes.length) {
              const isPlaceholder = await prismaByCompany(
                companyId
              ).rewardInstance.findMany({
                where: {
                  rewardId: rewardId,
                  value: 'PLACEHOLDER',
                  isActive: true,
                  deletedAt: null,
                  status: { in: ['AVAILABLE', 'RESERVED'] },
                },
                orderBy: {
                  status: 'desc',
                },
              });

              let placeholderCount = 0;
              if (isPlaceholder.length > 0) {
                placeholderCount = await prismaByCompany(companyId).rewardInstance.count({
                  where: {
                    rewardId: rewardId,
                    value: 'PLACEHOLDER',
                    isActive: true,
                    deletedAt: null,
                    status: { in: ['AVAILABLE', 'RESERVED'] },
                  },
                  orderBy: {
                    status: 'desc',
                  },
                });
              }

              if (placeholderCount > 0) {
                const voucherReplaceCount = Math.min(placeholderCount, values.length);
                const replaceVoucherCode = values.slice(0, voucherReplaceCount);

                // Update placeholder instances with actual values
                for (let i = 0; i < voucherReplaceCount; i++) {
                  await prismaByCompany(companyId).rewardInstance.update({
                    where: {
                      id: isPlaceholder[i].id,
                    },
                    data: {
                      value: replaceVoucherCode[i],
                      createdAt: new Date(),
                      expiredAt: newExpiredAt[i],
                    },
                  });
                }

                if (values.length > placeholderCount) {
                  const remainingValues = values.slice(placeholderCount);
                  const remainingExpDate = newExpiredAt.slice(placeholderCount);

                  await prismaByCompany(companyId).rewardInstance.createMany({
                    data: remainingValues.map((each, index) => {
                      return {
                        value: each,
                        companyId: companyId,
                        rewardId: rewardId,
                        expiredAt: remainingExpDate[index],
                      };
                    }),
                  });
                }
              } else {
                await prismaByCompany(companyId).rewardInstance.createMany({
                  data: values.map((each, index) => {
                    return {
                      value: each,
                      companyId: companyId,
                      rewardId: rewardId,
                      expiredAt: newExpiredAt[index],
                    };
                  }),
                });
              }

              await prismaByCompany(companyId).reward.update({
                where: { id: rewardId },
                data: {
                  qtyMax: newMaxQty,
                },
              });

              const rewards = {
                rewardId: rewardId,
                rewardName: loaderData?.reward?.name,
              };
              return json({
                success: true,
                data: `Successfully added ${values.length} Reward Instance`,
                rewards: rewards,
                type: 'ADD_REWARD_INSTANCES',
              });
            } else {
              return json({
                success: false,
                data: 0,
                duplicateCodes: duplicateCodes.map(each => each.value),
                error: 'Duplicate codes found!',
                type: 'ADD_REWARD_INSTANCES',
              });
            }
          }
        } else {
          return json({
            success: false,
            data: null,
            error: 'Invalid request format or action type',
            type: 'UPLOAD_CSV',
          });
        }
      } catch (error) {
        console.error('Error handling request:', error);
        return json({
          success: false,
          data: null,
          error: `Request failed: ${error.message}`,
          type: 'UPLOAD_CSV',
        });
      }
    }
  }
};

const AddRewardInstance = () => {
  const navigate = useNavigate();
  const actionData = useActionData();
  const loaderData = useLoaderData();
  const formRef = useRef();
  const [openModal, setOpenModal] = useState(false);
  const [errorList, setErrorList] = useState([]);
  const [csvData, setCsvData] = useState([]); // State to store CSV data
  const [openModalPreview, setOpenModalPreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emptyRow, setEmptyRow] = useState('');
  const [totalRows, setTotalRows] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const [loadingPlaceholder, setLoadingPlaceholder] = useState(false);
  const [fileSelected, setFileSelected] = useState(false);
  const [fileName, setFileName] = useState('');

  useEffect(() => {
    if (!actionData) return;
    if (actionData?.success) {
      message.success(` ${actionData?.data}`);
      if (formRef?.current) {
        formRef?.current.reset();
        setInputValue('');
      }
      setLoading(false);
      setLoadingPlaceholder(false);
      const activityMessage = `${actionData?.data}`;
      const metaData = {
        sourceId: actionData?.rewards?.rewardId,
        sourceName: actionData?.rewards?.rewardName,
        sourceType: 'Add Reward Instances',
      };
      logActivity(activityMessage, metaData);
    } else if (!actionData.success && actionData.duplicateCodes) {
      setErrorList(actionData.duplicateCodes);
      setOpenModal(true);
      if (actionData?.type === 'ADD_REWARD_INSTANCES') {
        setLoading(false);
      } else if (actionData?.type === 'ADD_REWARD_INSTANCES_PLACEHOLDER') {
        setLoadingPlaceholder(false);
      } else {
        setLoading(false);
        setLoadingPlaceholder(false);
      }
    } else if (!actionData.success) {
      message.error(actionData.error);
      if (actionData?.type === 'ADD_REWARD_INSTANCES') {
        setLoading(false);
      } else if (actionData?.type === 'ADD_REWARD_INSTANCES_PLACEHOLDER') {
        setLoadingPlaceholder(false);
      } else {
        setLoading(false);
        setLoadingPlaceholder(false);
      }
    }
  }, [actionData]);

  const handleFileUpload = async event => {
    setEmptyRow('');
    setErrorList([]);
    const file = event.target.files[0];
    setFileName(file.name);
    if (file) {
      const reader = new FileReader();
      reader.onload = e => {
        const csvContent = e.target.result;

        const eachList = csvContent
          .split('\n')
          .map(line => line.replace(/['"]/g, '').trim()) // Remove single and double quotes and trim spaces
          .filter(line => line.split(',').some(cell => cell.trim().length)); // Filter out empty lines

        const seenVoucherCodes = new Set();
        const duplicateCodes = [];

        const values = eachList
          .map((eachCode, index) => {
            const columns = eachCode.split(',').map(x => x.trim());

            if (!columns[0]?.trim() || !columns[1]?.trim()) {
              setEmptyRow('Please check, row cannot be empty!');
            }

            const [voucherCode, voucherValue, voucherExpiryDate] = columns;

            // Check for duplicate voucher codes
            if (seenVoucherCodes.has(voucherCode)) {
              duplicateCodes.push(voucherCode);
            } else {
              seenVoucherCodes.add(voucherCode);
            }

            return {
              voucherCode,
              voucherValue: parseInt(voucherValue, 10) ? parseInt(voucherValue, 10) : '',
              voucherExpiryDate,
            };
          })
          .filter(entry => entry.voucherCode); // Filter out entries with empty voucher codes

        // Handle duplicates
        if (duplicateCodes.length > 0) {
          setErrorList(duplicateCodes); // Set the list of duplicate codes
          setOpenModal(true); // Open the modal to display duplicates
          return;
        }

        setTotalRows(values.length);

        if (!emptyRow) {
          setFileSelected(true);
        }

        if (values.length > 0) {
          setCsvData(values);
          setOpenModalPreview(true);
        }
      };
      reader.readAsText(file);
    }
  };

  const handleClick = () => {
    setLoading(true);
  };

  const handleClickPlacehoder = () => {
    setLoadingPlaceholder(true);
  };

  const columnsView = [
    {
      title: 'Voucher Code',
      dataIndex: 'voucherCode',
      key: 'voucherCode',
    },
    {
      title: 'Voucher Value',
      dataIndex: 'voucherValue',
      key: 'voucherValue',
    },
    {
      title: 'Voucher Expired Date',
      dataIndex: 'voucherExpiryDate',
      key: 'voucherExpiryDate',
    },
  ];

  const dataRewardWarning = [
    `Name:   ${loaderData?.reward?.name}`,
    `Allocation:  ${loaderData?.reward?.qtyMax}`,
    `Reward Value:   ${loaderData?.reward?.rewardValue}`,
    `Type:   ${loaderData?.reward?.voucherType}`,
    `Total Instances:   ${loaderData?.actualRewardInstance}`,
    `Used Instances: ${loaderData?.usedInstances}`,
    `Remaining Instances:   ${
      loaderData?.actualRewardInstance -
      loaderData?.usedInstances -
      loaderData?.retrievedInstances
    }`,
    `Number of Instance (PLACEHOLDER):   ${loaderData?.totalPlaceholderInstance}`,
    `No of Used (PLACEHOLDER):   ${loaderData?.usedPlaceholderInstance}`,
  ];

  const handleInputChange = event => {
    setInputValue(event.target.value);
  };

  const fileInputRef = useRef(null);
  const handleRemoveFile = () => {
    setCsvData([]);
    setEmptyRow('');
    setFileSelected(false);
    setOpenModalPreview(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="mx-5 my-3">
      <h3>Add Reward Instance - {loaderData.company?.name}</h3>

      <Modal
        title={'Rewards Instances Preview'}
        open={openModalPreview}
        closable={true}
        footer={null}
        onCancel={() => setOpenModalPreview(false)}
      >
        <div>
          <span style={{ color: 'red', marginBottom: '1rem' }}>{emptyRow}</span>
          <Table columns={columnsView} dataSource={csvData} />
        </div>
      </Modal>

      <Modal
        title={<Alert message="Please Remove Duplicate Codes" type="error" showIcon />}
        open={openModal}
        closable={true}
        footer={null}
        onCancel={() => setOpenModal(false)}
      >
        <Table
          className="management-table"
          columns={[
            {
              title: 'Duplicate Codes',
              dataIndex: 'duplicateCodes',
              key: 'duplicateCodes',
            },
          ]}
          dataSource={
            errorList.length &&
            errorList.map(each => {
              return {
                key: each,
                duplicateCodes: each,
              };
            })
          }
        />
      </Modal>

      <Alert
        message={
          <span style={{ fontSize: '24px', fontWeight: 'bold' }}>Reward Details</span>
        }
        type="warning"
        description={
          <List
            size="small"
            dataSource={dataRewardWarning}
            renderItem={item => <div>{item}</div>}
          />
        }
        showIcon
      />

      <Form
        ref={formRef}
        method="POST"
        encType="multipart/form-data"
        className="card p-5 mt-3"
      >
        <input type="hidden" name="actionType" value="uploadCsv" />
        <div>
          <a
            href={vouchers}
            download="sample.csv"
            className="ml-3"
            target="_blank"
            rel="noreferrer"
          >
            Download Sample CSV File
          </a>
        </div>
        <label className="mt-4" htmlFor="image_url">
          Reward Instance CSV File
        </label>
        <input
          required
          id="reward-instance"
          type="file"
          accept=".csv"
          name="csv_file"
          className="custom-input"
          onChange={handleFileUpload}
          ref={fileInputRef}
          style={{ display: fileSelected ? 'none' : 'block' }}
        />
        {fileSelected && (
          <div className="w-100 d-flex custom-input align-items-center">
            <button onClick={handleRemoveFile} className="delete-button">
              Remove File
            </button>
            <span>
              <strong>Selected File: </strong>
              {fileName}
            </span>
          </div>
        )}

        <div className="mt-2 d-flex justify-content-between flex-wrap">
          <Button
            loading={loading}
            className="custom-md-button"
            htmlType="submit"
            onClick={handleClick}
            disabled={errorList.length}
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

      <Form method="POST" encType="multipart/form-data" ref={formRef}>
        <input type="hidden" name="actionType" value="placeholderInstance" />
        <div style={{ marginTop: '1rem', fontWeight: 'bold' }}>
          <label htmlFor="addRewardInstance">
            Generate Reward Instance (Value: PLACEHOLDER):
            <Tooltip title="To create reward instances with PLACEHOLDER's value">
              <QuestionCircleOutlined style={{ color: '#1890ff', marginLeft: '5px' }} />
            </Tooltip>
          </label>
          <input
            required
            type="number"
            name="addRewardInstance"
            value={inputValue}
            onChange={handleInputChange}
            style={{ margin: '0 2rem' }}
            className="normal-input"
            min={1}
          />
          <Button
            loading={loadingPlaceholder}
            className="custom-md-button"
            htmlType="submit"
            onClick={handleClickPlacehoder}
            disabled={inputValue < 1}
          >
            Submit
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default AddRewardInstance;
