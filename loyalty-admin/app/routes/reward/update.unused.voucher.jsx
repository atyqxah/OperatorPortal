import { useEffect, useRef, useState } from 'react';

import { StatusReward, VoucherType } from '@prisma/client';
import { json } from '@remix-run/node';
import { Form, useActionData, useLoaderData } from '@remix-run/react';
import { Button, DatePicker, Modal, Popconfirm, Table, message } from 'antd';
import moment from 'moment';
import Papa from 'papaparse';

import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import { logActivity } from '../../utils/userActivity';
import { groupVouchersByExpiration, voucherRewardHeaders } from './retrievedHelper';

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
      select: {
        id: true,
        name: true,
        shortCode: true,
        description: true,
        imageUrl: true,
        type: true,
        voucherType: true,
        rewardValue: true,
        category: true,
        isActive: true,
        companyId: true,
        qtyMax: true,
        createdAt: true,
        updatedAt: true,
        rewardInstances: {
          where: { isActive: true },
          select: { status: true, value: true },
        },
      },
    });

    const rewardInstance = await prismaByCompany(companyId).rewardInstance.findMany({
      where: {
        rewardId: rewardId,
        value: {
          not: 'PLACEHOLDER',
        },
      },
    });

    const availableVoucher = await prismaByCompany(companyId).rewardInstance.findMany({
      where: {
        rewardId: rewardId,
        status: StatusReward.AVAILABLE,
        value: {
          not: 'PLACEHOLDER',
        },
      },
    });

    const voucherGroupByExpirationDate = groupVouchersByExpiration(availableVoucher);

    const countRetrieved = await prismaByCompany(companyId).rewardInstance.count({
      where: {
        rewardId: rewardId,
        status: 'RETRIEVED',
        value: {
          not: 'PLACEHOLDER',
        },
      },
    });

    let rewardRetrieved = [];

    if (countRetrieved > 0) {
      const retrievedData = await prismaByCompany(companyId).rewardInstance.findMany({
        where: {
          rewardId: rewardId,
          status: 'RETRIEVED',
          value: {
            not: 'PLACEHOLDER',
          },
        },
      });

      // Grouping by deletedAt time
      const groupedByDeletedAt = retrievedData.reduce((acc, instance) => {
        const deletedAtKey = instance.deletedAt?.toISOString(); // Use ISO string to ensure consistency
        if (!acc[deletedAtKey]) {
          acc[deletedAtKey] = [];
        }
        acc[deletedAtKey].push(instance);
        return acc;
      }, {});

      // Convert groupedByDeletedAt object into array format for sorting
      const groupedArray = Object.keys(groupedByDeletedAt).map(key => ({
        deletedAt: new Date(key),
        instances: groupedByDeletedAt[key],
      }));

      // Sorting the groupedArray by deletedAt in ascending order
      groupedArray.sort((a, b) => a.deletedAt - b.deletedAt);

      // Convert sorted array back to object format if needed
      rewardRetrieved = groupedArray.reduce((acc, group, index) => {
        acc[index + 1] = group.instances; // Index + 1 to match your expected structure
        return acc;
      }, {});
    }

    if (countRetrieved !== 0) {
      const retrievedData = await prismaByCompany(companyId).rewardInstance.findMany({
        where: {
          rewardId: rewardId,
          status: 'RETRIEVED',
          value: {
            not: 'PLACEHOLDER',
          },
        },
      });

      // Grouping by deletedAt time
      const groupedByDeletedAt = retrievedData.reduce((acc, instance) => {
        const deletedAtKey = instance.deletedAt?.toISOString(); // Use ISO string to ensure consistency
        if (!acc[deletedAtKey]) {
          acc[deletedAtKey] = [];
        }
        acc[deletedAtKey].push(instance);
        return acc;
      }, {});

      // Convert groupedByDeletedAt object into array format for sorting
      const groupedArray = Object.keys(groupedByDeletedAt).map(key => ({
        deletedAt: new Date(key),
        instances: groupedByDeletedAt[key],
      }));

      // Sorting the groupedArray by deletedAt in ascending order
      groupedArray.sort((a, b) => a.deletedAt - b.deletedAt);

      // Convert sorted array back to object format if needed
      rewardRetrieved = groupedArray.reduce((acc, group, index) => {
        acc[index + 1] = group.instances; // Index + 1 to match your expected structure
        return acc;
      }, {});
    } else {
      rewardRetrieved = [];
    }

    if (countRetrieved !== 0) {
      const retrievedData = await prismaByCompany(companyId).rewardInstance.findMany({
        where: {
          rewardId: rewardId,
          status: 'RETRIEVED',
          value: {
            not: 'PLACEHOLDER',
          },
        },
      });

      const groupedByDeletedAt = retrievedData.reduce((acc, instance) => {
        const deletedAtKey = instance.deletedAt?.toISOString();
        if (!acc[deletedAtKey]) {
          acc[deletedAtKey] = [];
        }
        acc[deletedAtKey].push(instance);
        return acc;
      }, {});

      const groupedArray = Object.keys(groupedByDeletedAt).map(key => ({
        deletedAt: new Date(key),
        instances: groupedByDeletedAt[key],
      }));

      groupedArray.sort((a, b) => a.deletedAt - b.deletedAt);

      rewardRetrieved = groupedArray.reduce((acc, group, index) => {
        acc[index + 1] = group.instances;
        return acc;
      }, {});
    } else {
      rewardRetrieved = [];
    }

    const countAllStatus = (instances, status) =>
      instances.filter(each => each.status === status).length;

    const rewardsArray = Array.isArray(reward) ? reward : [reward];
    const TotalVouchers = await Promise.all(
      rewardsArray
        .filter(({ voucherType }) => voucherType !== VoucherType.STATIC)
        .map(async ({ rewardInstances }) => ({
          reservedVoucher: countAllStatus(rewardInstances, StatusReward.RESERVED),
          usedVoucher: countAllStatus(rewardInstances, StatusReward.REWARDED),
          remainedVoucher: countAllStatus(rewardInstances, StatusReward.AVAILABLE),
        }))
    );

    const rewardVoucher = rewardsArray
      .filter(({ voucherType }) => voucherType !== VoucherType.STATIC)
      .map((reward, index) => ({
        ...reward,
        ...TotalVouchers[index],
        countRetrievedLength: countRetrieved,
      }));

    return {
      success: true,
      rewardRetrieved: rewardRetrieved,
      rewardInstance: rewardInstance,
      rewardVoucher: rewardVoucher,
      rewardName: reward.name,
      rewardValue: reward.rewardValue,
      groupedVouchers: voucherGroupByExpirationDate,
    };
  } catch (error) {
    console.log('error -----', error);
    return {
      success: false,
      rewardInstance: null,
      rewardVoucher: null,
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

  switch (request.method) {
    case 'POST': {
      try {
        const formData = await request.formData();

        const currentTime = new Date().toISOString();

        const quantity = Number(formData.get('retrieveVoucher'));
        const expiredAtInput = formData.get('endDate');

        // Set the start of the day (00:00:00)
        const startOfDay = new Date(expiredAtInput);
        startOfDay.setHours(0, 0, 0, 0);

        // Set the end of the day (23:59:59)
        const endOfDay = new Date(expiredAtInput);
        endOfDay.setHours(23, 59, 59, 999);

        const baseQuery = {
          where: {
            rewardId: rewardId,
            value: {
              not: 'PLACEHOLDER',
            },
            status: 'AVAILABLE',
          },
          orderBy: { expiredAt: 'desc' },
          take: quantity,
        };

        if (expiredAtInput) {
          baseQuery.where.expiredAt = {
            gte: startOfDay,
            lte: endOfDay,
          };
        }

        const rewardInstance =
          await prismaByCompany(companyId).rewardInstance.findMany(baseQuery);

        if (rewardInstance.length === 0) {
          return json({ success: false, data: null, error: 'No Vouchers Found!.' });
        }

        const instanceIds = rewardInstance.map(instance => instance.id);

        const retrieved = await prismaByCompany(companyId).rewardInstance.updateMany({
          where: { id: { in: instanceIds } },
          data: { deletedAt: currentTime, isActive: false, status: 'RETRIEVED' },
        });

        const rewards = {
          rewardId: rewardId,
          rewardName: loaderData?.rewardName,
        };

        return json({
          success: true,
          data: rewardInstance,
          rewards: rewards,
          retrieveQuantity: retrieved.count,
        });
      } catch (error) {
        console.error('Error handling file upload:', error);
        return json({ success: false, data: null, error: 'Upload failed' });
      }
    }
  }
};

const UpdateUnusedVoucher = () => {
  const loaderData = useLoaderData();
  const buttonSubmitRef = useRef();
  const actionData = useActionData();
  const [openModalPreview, setOpenModalPreview] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [retrieveArray, setRetrieveArray] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [expiredDateAndCounts, setExpiredDateAndCounts] = useState([]);
  const [selectedVoucher, setSelectedVoucher] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const dateFormat = 'MM/DD/YYYY';

  useEffect(() => {
    const retrievedData = loaderData.rewardRetrieved;
    if (retrievedData) {
      const arrays = Object.values(retrievedData);
      setRetrieveArray(arrays);
    }
  }, [loaderData]);

  useEffect(() => {
    if (!loaderData.rewardRetrieved) return;

    const retrievedData = loaderData.rewardRetrieved;
    if (retrievedData) {
      const arrays = Object.values(retrievedData);
      setRetrieveArray(arrays);
    }

    if (loaderData?.groupedVouchers) {
      const datesAndCounts = Object.entries(loaderData.groupedVouchers).map(
        ([date, group]) => ({ date, count: group.count })
      );
      setExpiredDateAndCounts(datesAndCounts);
    }
  }, [loaderData]);

  useEffect(() => {
    if (!loaderData.rewardRetrieved) return;

    const retrievedData = loaderData.rewardRetrieved;
    if (retrievedData) {
      const arrays = Object.values(retrievedData);
      setRetrieveArray(arrays);
    }
  }, [loaderData]);

  useEffect(() => {
    if (!actionData) return;
    if (actionData?.success) {
      message.success(`${actionData.retrieveQuantity} Retrieved Voucher Successfully`);
      setInputValue('');
      const activityMessage = `${actionData.retrieveQuantity} Retrieved Voucher Successfully at Rewards Page.`;
      const metaData = {
        sourceId: actionData.rewards.rewardId,
        sourceName: actionData.rewards.rewardName,
        sourceType: 'Retrieved Voucher',
      };
      logActivity(activityMessage, metaData);
      setSelectedDate('');
      setTimeout(() => {
        window.location.reload();
      }, 3000);
    } else if (!actionData?.success) {
      message.error(`Error : ${actionData?.error}`);
      setSelectedDate('');
    }
  }, [actionData]);

  const handleInputChange = event => {
    setInputValue(event.target.value);
  };

  const handleConfirmSubmit = () => {
    buttonSubmitRef.current?.click();
  };

  const handleDownload = index => {
    const dataToDownload = retrieveArray[index];
    const fileName = getFormattedBatchName(dataToDownload, index, loaderData?.rewardName);
    const formattedData = dataToDownload.map(item => ({
      Voucher: item.value,
      Value: loaderData?.rewardValue,
      Expiry: item.expiredAt
        ? moment(new Date(item.expiredAt)).format('MM/DD/YYYY')
        : item.expiredAt,
    }));

    const csv = Papa.unparse(formattedData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `${fileName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const onChange = (date, dateString) => {
    setSelectedDate(dateString);
    const matchedDate = expiredDateAndCounts.find(item => item.date === dateString);

    if (matchedDate) {
      setErrorMessage('');
      setSelectedVoucher(`Number of Vouchers Remaining: ${matchedDate.count}`);
    } else {
      setErrorMessage(`Error : No match found for date: ${dateString}`);
      setSelectedVoucher('');
    }
  };

  const getFormattedBatchName = (vouchers, index, rewardName) => {
    const expiryDates = vouchers.map(v => v.expiredAt);
    const allSameDate = expiryDates.every(date => date === expiryDates[0]);

    if (allSameDate && expiryDates[0]) {
      const date = new Date(expiryDates[0]);
      const formattedDate = moment(new Date(date)).format('MM/DD/YYYY');
      return `${rewardName}-retrieved-${index + 1} (Expiry Date: ${formattedDate})`;
    }

    return `${rewardName}-retrieved-${index + 1}`;
  };

  return (
    <div className="pt-3 pb-4 mx-5">
      <h3 className="mb-3">Voucher - {loaderData?.rewardName}</h3>
      <Modal
        title={'Rewards Instances Preview'}
        open={openModalPreview}
        closable={true}
        footer={null}
        onCancel={() => setOpenModalPreview(false)}
      >
        <div style={{ width: '100%', marginTop: '2rem' }}>
          <span>are you sure you want to retrieve {inputValue} reward instances?</span>
        </div>
      </Modal>
      <Table
        columns={voucherRewardHeaders}
        dataSource={
          loaderData && loaderData.rewardVoucher
            ? loaderData.rewardVoucher.map((i, idx) => {
                return {
                  key: idx,
                  id: i.id,
                  ...i,
                };
              })
            : []
        }
        scroll={{ x: 500 }}
        bordered
        pagination={false}
      />

      <div style={{ marginTop: '2rem' }}>
        <div>
          {Object.entries(loaderData?.groupedVouchers || {}).map(([date, group]) => (
            <div key={date} style={{ marginBottom: '16px' }}>
              <strong>{date}</strong>: Total Vouchers Left: {group.count}
            </div>
          ))}
        </div>
      </div>
      <div style={{ marginTop: '2rem' }}>
        <label style={{ marginRight: '1rem', fontWeight: 'bold' }}>
          Expired Date (MM/DD/YYYY):
        </label>
        <DatePicker onChange={onChange} format={dateFormat} />
        <span style={{ marginLeft: '1rem', color: 'red' }}>{selectedVoucher}</span>
      </div>
      <Form method="POST" encType="multipart/form-data">
        <input type="hidden" name="endDate" value={selectedDate} />
        <div style={{ marginTop: '1rem', fontWeight: 'bold' }}>
          <label htmlFor="retrieveVoucher">Retrieve Vouchers:</label>
          <input
            required
            type="number"
            name="retrieveVoucher"
            value={inputValue}
            onChange={handleInputChange}
            style={{ margin: '0 2rem' }}
            className="normal-input"
            min={1}
          />
          <Popconfirm
            placement="topLeft"
            title="Are you sure to submit?"
            onConfirm={handleConfirmSubmit}
            okText="Yes"
            cancelText="No"
          >
            <Button
              className="custom-md-button"
              htmlType="button"
              disabled={inputValue < 1 ? true : false || !!errorMessage}
            >
              Submit
            </Button>
          </Popconfirm>
          <Button
            ref={buttonSubmitRef}
            className="custom-md-button"
            htmlType="submit"
            style={{ display: 'none' }}
          ></Button>
        </div>
      </Form>
      <span style={{ color: 'red', marginTop: '0.5rem' }}>{errorMessage}</span>

      <div className="mt-5">
        {retrieveArray.map((vouchers, index) => (
          <div key={index} style={{ marginTop: '1rem' }}>
            <span>
              Batch-{index + 1} :
              <Button
                type="primary"
                onClick={() => handleDownload(index)}
                style={{ marginLeft: '1rem' }}
              >
                {getFormattedBatchName(vouchers, index, loaderData?.rewardName)} (Download
                CSV)
              </Button>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default UpdateUnusedVoucher;
