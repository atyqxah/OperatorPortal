import { useEffect, useRef, useState } from 'react';

import { StatusActive } from '@prisma/client';
import {
  unstable_composeUploadHandlers as composeUploadHandlers,
  unstable_createMemoryUploadHandler as createMemoryUploadHandler,
  json,
  unstable_parseMultipartFormData as parseMultipartFormData,
} from '@remix-run/node';
import { Form, Link, useActionData, useLoaderData } from '@remix-run/react';
import { Alert, Button, Collapse, Modal, Select, Table, message } from 'antd';
import Papa from 'papaparse';

import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import sampleRetailer from '../../utils/retailer.csv';
import { logActivity } from '../../utils/userActivity';
import {
  isValidPhoneNumber,
  isValidPostcode,
  previewAddRetailer,
  regionList,
  storeTypeList,
} from './retailerHelper';

const { Panel } = Collapse;

export const loader = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const searchParams = new URL(request.url).searchParams;

  if (!companyId) throw new Response('Invalid Company ID', { status: 401 });

  try {
    const url = new URL(request.url);
    // set to default page
    const tab = url.searchParams.get('tab') || 'single';

    return {
      success: true,
      tab,
      companyId: companyId,
    };
  } catch (error) {
    return {
      success: false,
      companyId: companyId,
      error: 'Internal Server Error',
    };
  }
};

export const action = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const searchParams = new URL(request.url).searchParams;

  if (!companyId) throw new Response('Invalid Company ID', { status: 401 });
  switch (request.method) {
    case 'POST': {
      const formType = searchParams.get('tab');

      if (formType === 'single') {
        try {
          const formData = await request.formData();

          const storeCode = [formData.get('storeCode').toLowerCase()];
          const phone = [formData.get('phone').toLowerCase()];

          const validStoreCode = storeCode.filter(p => p !== '');
          const validPhone = phone.filter(e => e !== '');

          let duplicateCodes = [];

          if (validStoreCode.length > 0) {
            const storeCodeDuplicates = await prismaByCompany(
              companyId
            ).retailer.findMany({
              where: {
                storeCode: {
                  in: validStoreCode,
                  mode: 'insensitive', // Case-insensitive search
                },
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
                phone: {
                  in: validPhone,
                },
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
            await prismaByCompany(companyId).retailer.create({
              data: {
                name: formData.get('name'),
                storeCode: formData.get('storeCode'),
                status: StatusActive.ACTIVE,
                phone: formData.get('phone'),
                storeType: formData.get('storeType'),
                region: formData.get('region'),
                address: formData.get('address'),
                city: formData.get('city'),
                state: formData.get('state'),
                postcode: formData.get('postcode'),
                companyId: companyId,
                channel: formData.get('channel'),
              },
            });
          } else {
            return json({
              success: false,
              data: 0,
              error: `already exist! Duplicate: ${duplicateCodes
                .map(each => each.duplicatedField)
                .join(', ')}`,
            });
          }

          return json({ success: true, data: 1 });
        } catch (error) {
          console.error('Error handling file upload:', error);
          return json({ success: false, data: 0, error: 'Upload failed' });
        }
      } else if (formType === 'multiple') {
        try {
          const uploadHandler = composeUploadHandlers(async (file, options) => {
            if (file?.name === 'csv_file') {
              try {
                // Convert the stream to a string
                const chunks = [];

                // Read data using the asynchronous iterator
                for await (const chunk of file.data) {
                  chunks.push(chunk);
                }

                const resData = await new Blob(chunks, {
                  type: file.contentType,
                }).text();

                return resData;
              } catch (error) {
                console.error('Error handling CSV file:', error);
                return json({
                  success: false,
                  data: null,
                  error: 'CSV processing failed',
                });
              }
            }
          }, createMemoryUploadHandler());

          const csvData = await parseMultipartFormData(request, uploadHandler);

          const fileList = csvData.get('csv_file');

          // Parse CSV content using Papaparse
          const results = Papa.parse(fileList, {
            header: true,
            skipEmptyLines: true,
          });

          const eachList = results.data;

          // Validation function to check for empty columns
          const checkEmptyColumns = list => {
            const errors = [];

            list.forEach((line, index) => {
              Object.entries(line).forEach(([column, colIndex]) => {
                let colName = '';

                switch (colIndex) {
                  case 0:
                    colName = 'Name';
                    break;
                  case 1:
                    colName = 'Store Code';
                    break;
                  case 2:
                    colName = 'Status';
                    break;
                  case 3:
                    colName = 'Phone Number';
                    break;
                  case 4:
                    colName = 'Store Type';
                    break;
                  case 5:
                    colName = 'Country';
                    break;
                  case 6:
                    colName = 'Address';
                    break;
                  case 7:
                    colName = 'City';
                    break;
                  case 8:
                    colName = 'State';
                    break;
                  case 9:
                    colName = 'ZIP Code';
                    break;
                  case 10:
                    colName = 'Contact Person';
                    break;
                  default:
                    colName = `Column ${colIndex + 1}`;
                    break;
                }

                // Check if the column is empty except for specified columns (5 to 10) and phone number
                if (colIndex < 5 && colIndex === 3 && !column) {
                  errors.push(
                    `Empty value found in row ${index + 1}, column: ${colName}`
                  );
                }
              });
            });

            return errors;
          };

          // Check for empty columns
          const emptyColumns = checkEmptyColumns(eachList);

          if (emptyColumns.length > 0) {
            return json({
              success: false,
              data: null,
              error: emptyColumns.join('; '),
            });
          }

          const storeCode = eachList.map(eachCode => eachCode.storeCode).filter(r => r.trim() !== '');
          const storeType = eachList.map(eachCode => eachCode.storeType).filter(r => r.trim() !== '');
          const region = eachList.map(eachCode => eachCode.region).filter(r => r.trim() !== '');

          if(storeType.length > 0) {
            const isStoreTypeValid = storeType.every(st =>
              storeTypeList.find(item => item.label === st)
            );

            if (!isStoreTypeValid) {
              return json({
                success: false,
                data: 0,
                error: 'Store Type is not valid!',
              });
            }
          }

          if (region.length > 0) {
            const isRegionValid = region.every(reg =>
              regionList.find(item => item.label === reg)
            );
  
            if (!isRegionValid) {
              return json({
                success: false,
                data: 0,
                error: 'Region is not valid!',
              });
            }
          }

          let duplicateCodes = []

          if (storeCode){
            duplicateCodes = await prismaByCompany(companyId).retailer.findMany({
              where: {
                OR: [
                  {
                    storeCode: {
                      in: storeCode,
                      mode: 'insensitive',
                    },
                  }
                ],
              },
            });
          } 

          if (!duplicateCodes.length) {
            for (const item of eachList) {
              await prismaByCompany(companyId).retailer.create({
                data: {
                  name: item.retailerName,
                  storeCode: item.storeCode,
                  status: StatusActive.ACTIVE,
                  phone: item.phone,
                  storeType: item.storeType,
                  region: item.region,
                  address: item.address,
                  city: item.city,
                  state: item.state,
                  postcode: item.postcode,
                  companyId: companyId,
                  channel: item.channel,
                },
              });
            }
          } else {
            return json({
              success: false,
              data: 0,
              duplicateCodes: duplicateCodes.map(each => each.name),
              error: 'Duplicate codes found!',
            });
          }

          return json({ success: true, data: eachList.length });
        } catch (error) {
          console.error('Error handling file upload:', error);
          return json({ success: false, data: 0, error: 'Upload failed' });
        }
      }
    }
  }
};

const AddRetailer = () => {
  const { tab: tabSelection } = useLoaderData() || {};
  const [openModalPreview, setOpenModalPreview] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [errorList, setErrorList] = useState([]);
  const formRef = useRef();
  const actionData = useActionData();
  const [csvData, setCsvData] = useState([]);
  const [emptyRow, setEmptyRow] = useState('');
  const [loading, setLoading] = useState(false);
  const [fileSelected, setFileSelected] = useState(false);
  const [selectedStoreType, setSelectedStoreType] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [fileName, setFileName] = useState('');

  useEffect(() => {
    if (!actionData) return;
    if (actionData.success) {
      message.success(` ${actionData.data} Retailer Added Successfully!`);
      if (formRef.current) {
        formRef.current.reset();
        setSelectedStoreType('');
        setSelectedRegion('');
      }
      const activityMessage = `${actionData.data} Retailer Added Successfully at Retailer Management Page.`;
      logActivity(activityMessage);
    } else if (!actionData.success && actionData.duplicateCodes) {
      setErrorList(actionData.duplicateCodes);
      setOpenModal(true);
    } else if (!actionData.success) {
      message.error(actionData.error);
    }
    setLoading(false);
  }, [actionData]);

  const handleClick = () => {
    setLoading(true);
    if (actionData) {
      setLoading(false);
    }

    setTimeout(() => {
      setLoading(false);
    }, 3000);
  };

  const handleFileUpload = async event => {
    setEmptyRow('');
    const file = event.target.files[0];
    setFileName(file.name);

    if (file) {
      const reader = new FileReader();
      reader.onload = e => {
        const csvContent = e.target.result;

        if (!csvContent) {
          console.error('CSV content is empty or could not be read.');
          return;
        }

        Papa.parse(csvContent, {
          header: false,
          skipEmptyLines: true,
          complete: results => {
            const filteredData = results.data.slice(1);
            const values = filteredData.map((columns, rowIndex) => {
              columns.forEach((column, index) => {
                let colName = '';

                switch (index) {
                  case 0:
                    colName = 'Name';
                    break;
                  case 1:
                    colName = 'Store Code';
                    break;
                  case 2:
                    colName = 'Phone Number';
                    break;
                  case 3:
                    colName = 'Store Type';
                    break;
                  default:
                    colName = `column ${index}`;
                    break;
                }

                if (
                  index !== 1 &&
                  index !== 2 &&
                  index !== 3 &&
                  index !== 4 &&
                  index !== 5 &&
                  index !== 6 &&
                  index !== 7 &&
                  index !== 8 &&
                  index !== 9 &&
                  !column
                ) {
                  setEmptyRow(`Empty value found in column: ${colName}`);
                }
              });

              const [
                name,
                storeCode,
                phone,
                storeType,
                region,
                address,
                city,
                state,
                postcode,
                channel,
              ] = columns;

              if (postcode && !isValidPostcode(postcode)) {
                setEmptyRow('Invalid postcode found! (Postcode must be numeric)');
              }

              if (storeCode){
                const seenRetailerCodes = new Set();
                results.data.forEach((row, rowIndex) => {
                  const storeCode = row[1];
                  if (seenRetailerCodes.has(storeCode)) {
                    setEmptyRow(`Duplicate storeCode number found: ${storeCode}`);
                  } else {
                    seenRetailerCodes.add(storeCode);
                  }
                });
              }

              return {
                name,
                storeCode,
                phone,
                storeType,
                region,
                address,
                city,
                state,
                postcode,
                channel,
              };
            });

            if (!emptyRow) {
              setFileSelected(true);
            }

            if (values.length > 0) {
              setCsvData(values);
              setOpenModalPreview(true);
            }
          },
        });
      };
      reader.readAsText(file);
    } else {
      console.warn('No file selected');
    }
  };

  const { Option } = Select;
  const handleChangeStoreType = label => {
    setSelectedStoreType(label);
  };
  const handleChangeRegion = label => {
    setSelectedRegion(label);
  };

  const TableBody = ({ data }) => (
    <tbody
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(7, 1fr)',
      }}
    >
      {data.map((item, index) => (
        <tr
          key={index}
          style={{
            border: '1px solid #d1d5db',
            padding: '8px',
          }}
        >
          <td>{item.label}</td>
        </tr>
      ))}
    </tbody>
  );

  const itemsCollapse = [
    {
      key: '1',
      label: 'Store Type',
      children: (
        <table>
          <TableBody data={storeTypeList} />
        </table>
      ),
    },
    {
      key: '2',
      label: 'Regions',
      children: (
        <table>
          <TableBody data={regionList} />
        </table>
      ),
    },
  ];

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
    <div className="setting-container">
      <div className="setting-layout">
        <div className="setting-card-layout">
          <div style={{ display: 'flex' }}>
            {Object.entries({
              single: 'Single',
              multiple: 'Multiple',
            }).map(([key, value]) => {
              return (
                <Link
                  key={key + '1'}
                  to={`?tab=${key}`}
                  style={{
                    backgroundColor: 'transparent',
                    borderBottom: tabSelection === key ? '2px solid black' : 'none',
                    padding: '0.5rem 1rem',
                    color: tabSelection === key ? 'black' : 'gray',
                    textDecoration: 'none',
                  }}
                >
                  {value}
                </Link>
              );
            })}
          </div>

          <div>
            {tabSelection === 'single' && (
              <div style={{ paddingBottom: '1rem' }}>
                <div className="my-5">
                  <div className="mx-5 my-3">
                    <h3>Add A Retailer </h3>
                    <Form
                      ref={formRef}
                      method="POST"
                      encType="multipart/form-data"
                      className="card p-5 mt-3"
                    >
                      <input type="hidden" name="formType" value="single" />

                      <label htmlFor="name">
                        Retailer Name <span style={{ color: 'red' }}>*</span>
                      </label>
                      <input
                        required
                        placeholder="Retailer Name"
                        type="text"
                        name="name"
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
                        style={{ display: 'none', color: 'red' }}
                      >
                        Retailer Name is required
                      </span>

                      <label className="mt-3" htmlFor="storeCode">
                        Store Code <span style={{ color: 'red' }}>*</span>
                      </label>
                      <input
                        required
                        placeholder="Store Code"
                        type="text"
                        name="storeCode"
                        className="custom-input"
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
                        style={{ display: 'none', color: 'red' }}
                      >
                        Store Code is required
                      </span>

                      <label className="mt-3" htmlFor="phone">
                        Phone Number <span style={{ color: 'red' }}>*</span>
                      </label>
                      <input
                        required
                        placeholder="Phone Number"
                        type="number"
                        name="phone"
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
                        style={{ display: 'none', color: 'red' }}
                      >
                        Phone Number is required
                      </span>

                      <label className="mt-3" htmlFor="storeType">
                        Store Type
                      </label>
                      <Select
                        placeholder="Select a store type"
                        name="storeType"
                        value={selectedStoreType}
                        onChange={handleChangeStoreType}
                        showSearch
                        filterOption={(input, option) =>
                          option?.children.toLowerCase().includes(input.toLowerCase())
                        }
                      >
                        {storeTypeList.map(code => (
                          <Option
                            key={code.value}
                            value={code.label}
                            className="custom-input"
                          >
                            {code.label}
                          </Option>
                        ))}
                      </Select>
                      <input
                        type="hidden"
                        name="storeType"
                        value={selectedStoreType || ''}
                      />

                      <label className="mt-3" htmlFor="region">
                        Region
                      </label>
                      <Select
                        placeholder="Select a region"
                        name="region"
                        value={selectedRegion}
                        onChange={handleChangeRegion}
                      >
                        {regionList.map(code => (
                          <Option
                            key={code.value}
                            value={code.label}
                            className="custom-input"
                          >
                            {code.label}
                          </Option>
                        ))}
                      </Select>
                      <input type="hidden" name="region" value={selectedRegion || ''} />

                      <label className="mt-3" htmlFor="address">
                        Address
                      </label>
                      <input
                        placeholder="Address"
                        type="text"
                        name="address"
                        className="custom-input"
                      />

                      <label className="mt-3" htmlFor="city">
                        City
                      </label>
                      <input
                        placeholder="City"
                        type="text"
                        name="city"
                        className="custom-input"
                        onInput={e =>
                          (e.target.value = e.target.value.replace(/[^A-Za-z\s]/g, ''))
                        } // alphabet only
                      />

                      <label className="mt-3" htmlFor="state">
                        State
                      </label>
                      <input
                        placeholder="State"
                        type="text"
                        name="state"
                        className="custom-input"
                        onInput={e =>
                          (e.target.value = e.target.value.replace(/[^A-Za-z\s]/g, ''))
                        } // alphabet only
                      />

                      <label className="mt-3" htmlFor="postcode">
                        Postcode
                      </label>
                      <input
                        placeholder="Postcode"
                        type="number"
                        name="postcode"
                        className="custom-input"
                        min={0}
                      />

                      <label className="mt-3" htmlFor="channel">
                        Channel
                      </label>
                      <input
                        placeholder="Channel"
                        type="text"
                        name="channel"
                        className="custom-input"
                      />

                      <div className="mt-5 d-flex justify-content-between flex-wrap">
                        <Button
                          loading={loading}
                          className="custom-md-button"
                          htmlType="submit"
                          onClick={handleClick}
                        >
                          Submit
                        </Button>
                      </div>
                    </Form>
                  </div>
                </div>
              </div>
            )}
            {tabSelection === 'multiple' && (
              <div style={{ paddingBottom: '1rem' }}>
                <div style={{ paddingBottom: '1rem' }}>
                  <div className="mx-5 my-3">
                    <h3>Add Bulks Retailers</h3>
                    <span style={{ color: 'red' }}>
                      * Please use the specified <b>regions</b> and <b>store type</b> to
                      create multiple retailers
                    </span>
                    <Collapse>
                      {itemsCollapse.map(item => (
                        <Panel header={item.label} key={item.key}>
                          {item.children}
                        </Panel>
                      ))}
                    </Collapse>

                    <Alert
                      message="Restrictions and Guidelines"
                      description={
                        <>
                          <ul style={{ paddingLeft: '20px', margin: 0 }}>
                            <li>
                              <span style={{ color: 'red' }}>*</span> Name: Must contain
                              only letters and spaces.
                            </li>
                            <li>
                              <span style={{ color: 'red' }}>*</span> Store Code : Can be
                              anything (alphanumeric)
                            </li>
                            <li>Store Type & Regions: must follow the list provided</li>
                            <li>Postcode : Must be numeric only</li>
                            <li>Must provide a header for csv file</li>
                            <li>
                              Remove notes from the csv file if you are using sample csv
                              template
                            </li>
                          </ul>
                          <div style={{ marginTop: '0.5rem' }}>
                            <span style={{ color: 'red' }}>* is a required field</span>
                          </div>
                        </>
                      }
                      type="info"
                      style={{ marginTop: '1rem' }}
                      showIcon
                    />

                    <Modal
                      title={'Retailer Preview'}
                      open={openModalPreview}
                      closable={true}
                      footer={null}
                      onCancel={() => setOpenModalPreview(false)}
                      width="100%"
                    >
                      <div>
                        <span style={{ color: 'red', marginBottom: '1rem' }}>
                          {emptyRow}
                        </span>
                        <Table columns={previewAddRetailer} dataSource={csvData} />
                      </div>
                    </Modal>

                    <Modal
                      title={
                        <Alert
                          message="There are existing data for phone number or store code for this Retailer, Please Recheck and Remove The Existing Data!"
                          type="error"
                          showIcon
                        />
                      }
                      open={openModal}
                      closable={true}
                      footer={null}
                      onCancel={() => setOpenModal(false)}
                    >
                      <Table
                        className="management-table"
                        columns={[
                          {
                            title: 'Duplicate Data!',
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

                    <Form
                      ref={formRef}
                      method="POST"
                      encType="multipart/form-data"
                      className="card p-5 mt-3"
                    >
                      <input type="hidden" name="formType" value="multiple" />
                      <div>
                        <a
                          href={sampleRetailer}
                          download="sample-add-retailer.csv"
                          className="ml-3"
                          target="_blank"
                          rel="noreferrer"
                        >
                          Download Sample CSV File
                        </a>
                      </div>
                      <label className="mt-4" htmlFor="image_url">
                        Multiple Retailer CSV File
                      </label>
                        <input
                          required
                          id="retailer-instance"
                          type="file"
                          accept=".csv"
                          name="csv_file"
                          className="custom-input"
                          onChange={handleFileUpload}
                          ref={fileInputRef}
                          style={{ display: fileSelected ? 'none' : 'block' }}
                        />
                        {fileSelected && (
                          <div className='w-100 d-flex custom-input align-items-center'>
                            <button onClick={handleRemoveFile} className='delete-button'>
                              Remove File
                            </button>
                            <span><strong>Selected File: </strong>{fileName}</span>
                          </div>
                         )} 

                      <div className="mt-5 d-flex justify-content-between flex-wrap">
                        <Button
                          loading={loading}
                          className="custom-md-button"
                          htmlType="submit"
                          onClick={handleClick}
                          disabled={!fileSelected || !!emptyRow}
                        >
                          Submit
                        </Button>
                      </div>
                    </Form>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddRetailer;
