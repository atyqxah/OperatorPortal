import moment from 'moment';

export const voucherRewardHeaders = [
  {
    width: 100,
    title: 'Voucher Type',
    key: 'voucherType',
    dataIndex: 'voucherType',
  },
  {
    width: 100,
    title: 'Description',
    key: 'description',
    dataIndex: 'description',
  },
  {
    width: 100,
    title: 'Reserved',
    key: 'reservedVoucher',
    dataIndex: 'reservedVoucher',
  },
  {
    width: 100,
    title: 'Used',
    key: 'usedVoucher',
    dataIndex: 'usedVoucher',
  },
  {
    width: 100,
    title: 'Retrieved',
    key: 'countRetrievedLength',
    dataIndex: 'countRetrievedLength',
  },
  {
    width: 100,
    title: 'Remaining',
    key: 'remainedVoucher',
    dataIndex: 'remainedVoucher',
  },
];

export const groupVouchersByExpiration = vouchers => {
  const formatDate = dateString => {
    if (!dateString) return 'No Expiration';
    const date = new Date(dateString);
    return moment(new Date(date)).format('MM/DD/YYYY');
  };

  const groupedVouchers = vouchers.reduce((acc, voucher) => {
    const expiryDate = formatDate(voucher.expiredAt);
    if (!acc[expiryDate]) {
      acc[expiryDate] = {
        count: 0,
      };
    }
    acc[expiryDate].count++;

    return acc;
  }, {});

  return groupedVouchers;
};
