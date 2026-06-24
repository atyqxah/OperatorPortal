export const selectedOption = [
  {
    label: 'Add Multiple Retailer Users',
    value: 'bulks',
  },
  {
    label: 'Add A Retailer User',
    value: 'single',
  },
  {
    label: 'Assign Retailer To Retailer User',
    value: 'assign',
  },
];

export const columnPreviewAddUser = [
  {
    title: 'Name',
    dataIndex: 'name',
    key: 'name',
  },
  {
    title: 'Phone Number',
    dataIndex: 'phone',
    key: 'phone',
  },
  {
    title: 'Email',
    dataIndex: 'email',
    key: 'email',
  },
  {
    title: 'Password',
    dataIndex: 'password',
    key: 'password',
  },
  {
    title: 'Profile Info',
    dataIndex: 'profileInfo',
    key: 'profileInfo',
  },
];

export const storeCodePreview = [
  {
    title: 'Store Code',
    dataIndex: 'storeCode',
    key: 'storeCode',
  },
];

export const regionList = [
  {
    value: '1',
    label: 'SOUTHERN',
  },
  {
    value: '2',
    label: 'NORTHERN',
  },
  {
    value: '3',
    label: 'CENTRAL',
  },
  {
    value: '4',
    label: 'SABAH',
  },
  {
    value: '5',
    label: 'SARAWAK',
  },
  {
    value: '6',
    label: 'EAST COAST',
  },
];

export const storeTypeList = [
  {
    value: '1',
    label: 'ECOMMERCE',
  },
  {
    value: '2',
    label: 'LKA',
  },
  {
    value: '3',
    label: 'CLKA',
  },
  {
    value: '4',
    label: 'CMH',
  },
  {
    value: '5',
    label: 'IP',
  },
  {
    value: '6',
    label: 'IP_ADMIN',
  },
  {
    value: '7',
    label: 'MASTER',
  },
];

export const previewAddRetailer = [
  {
    title: 'Retailer Name',
    dataIndex: 'name',
    key: 'name',
  },
  {
    title: 'Store Code',
    dataIndex: 'storeCode',
    key: 'storeCode',
  },
  {
    title: 'Phone Number',
    dataIndex: 'phone',
    key: 'phone',
  },
  {
    title: 'Store Type',
    dataIndex: 'storeType',
    key: 'storeType',
  },
  {
    title: 'Region',
    dataIndex: 'region',
    key: 'region',
  },
  {
    title: 'Address',
    dataIndex: 'address',
    key: 'address',
  },
  {
    title: 'City',
    dataIndex: 'city',
    key: 'city',
  },
  {
    title: 'State',
    dataIndex: 'state',
    key: 'state',
  },
  {
    title: 'Postcode',
    dataIndex: 'postcode',
    key: 'postcode',
  },
  {
    title: 'Channel',
    dataIndex: 'channel',
    key: 'channel',
  },
];

export function isValidPhoneNumber(phone) {
  return /^0\d{7,10}$/.test(phone);
}

export function isValidPostcode(postcode) {
  return /^\d+$/.test(postcode);
}

export const jsonFormatExample = {
  role: 'Admin',
  position: 'Data Entry',
};

export const jsonPlaceholder = `please follow JSON format, Example:
  {
    "role": "Admin",
    "position": "Data Entry"
  }`;
