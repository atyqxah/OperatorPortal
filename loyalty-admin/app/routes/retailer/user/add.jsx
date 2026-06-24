import { useEffect, useRef, useState } from 'react';

import {
  unstable_composeUploadHandlers as composeUploadHandlers,
  unstable_createMemoryUploadHandler as createMemoryUploadHandler,
  json,
  unstable_parseMultipartFormData as parseMultipartFormData,
} from '@remix-run/node';
import { Form, Link, useActionData, useLoaderData, useNavigate } from '@remix-run/react';
import { Alert, Button, Modal, Table, message } from 'antd';
import bcrypt from 'bcryptjs';
import Papa from 'papaparse';

import BulkRetailerUpload from '../../../components/retailer/BulkRetailerUpload';
import SingleRetailerUser from '../../../components/retailer/SingleRetailerUser';
import { getSession } from '../../../session';
import { prismaByCompany } from '../../../utils/db.server';
import retailerUser from '../../../utils/retailerUser.csv';
import { logActivity } from '../../../utils/userActivity';
import {
  columnPreviewAddUser,
  jsonFormatExample,
  jsonPlaceholder,
} from '../retailerHelper';

export const loader = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const searchParams = new URL(request.url).searchParams;
  const retailerIdWithQuery = searchParams.get('id');
  const retailerId = retailerIdWithQuery.split('?')[0];

  if (!companyId) throw new Response('Invalid Company ID', { status: 401 });

  try {
    // Fetch rewards data from the database using Prisma
    const retailer = await prismaByCompany(companyId).retailer.findMany({
      where: {
        companyId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const url = new URL(request.url);
    // set to default page
    const tab = url.searchParams.get('tab') || 'single';

    return {
      success: true,
      retailer: retailer,
      tab,
      retailerId: retailerId,
      companyId: companyId,
    };
  } catch (error) {
    return {
      success: false,
      rewards: [],
      companyId: companyId,
      retailerId: retailerId,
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
      const formType = searchParams.get('tab');

      if (formType === 'single') {
        try {
          const formData = await request.formData();

          const password = formData.get('password');
          let passwordHash;

          if (password) {
            passwordHash = await bcrypt.hash(password, 10);
          }

          const name = formData.get('name');
          const phone = [formData.get('phoneNumber')];
          const email = [formData.get('email')];
          const profileInfo = formData.get('profileInfo');
          let jsonProfileInfo;

          if (profileInfo) {
            jsonProfileInfo = JSON.parse(profileInfo);
          }

          const validPhones = phone.filter(p => p !== '');
          const validEmails = email.filter(e => e !== '');

          let duplicateCodes = [];
          if (validPhones.length > 0) {
            const phoneDuplicates = await prismaByCompany(companyId).companyUser.findMany(
              {
                where: {
                  phone: {
                    in: validPhones,
                  },
                  companyId: companyId,
                },
              }
            );

            if (phoneDuplicates.length > 0) {
              duplicateCodes = [
                ...phoneDuplicates.map(dup => ({
                  ...dup,
                  duplicatedField: dup.phone,
                  source: 'companyUser',
                })),
              ];
            }
          }

          if (validEmails.length > 0) {
            const emailDuplicates = await prismaByCompany(companyId).companyUser.findMany(
              {
                where: {
                  email: {
                    in: validEmails,
                    mode: 'insensitive',
                  },
                  companyId: companyId,
                },
              }
            );

            if (emailDuplicates.length > 0) {
              duplicateCodes = [
                ...emailDuplicates.map(dup => ({
                  ...dup,
                  duplicatedField: dup.email,
                  source: 'companyUser',
                })),
              ];
            }
          }

          if (!duplicateCodes.length) {
            let existingUser;
            // Check if the appUser exists
            const contactInfo = phone[0] || email[0];
            if (contactInfo) {
              const identifier = phone[0] ? { phone: phone[0] } : { email: email[0] };
              existingUser = await prismaByCompany(companyId).appUser.findUnique({
                where: identifier,
              });
            }

            let appUser;
            if (existingUser === null || existingUser === undefined) {
              appUser = await prismaByCompany(companyId).appUser.create({
                data: {
                  name: name,
                  phone: phone[0] || null,
                },
              });
            } else {
              appUser = existingUser;
            }

            await prismaByCompany(companyId).companyUser.create({
              data: {
                userId: appUser.id,
                name: formData.get('name'),
                phone: formData.get('phoneNumber') || null,
                password: passwordHash,
                email: formData.get('email') || null,
                registeredByRetailerId: retailerId,
                profileInfo: jsonProfileInfo,
              },
            });

            return json({ success: true, data: 1 });
          } else {
            return json({
              success: false,
              data: 0,
              error: `already exist! Duplicate: ${duplicateCodes
                .map(each => each.duplicatedField)
                .join(', ')}`,
            });
          }
        } catch (error) {
          console.error('Error handling file upload:', error);
          return json({
            success: false,
            data: 0,
            error: `Error : ${error.message}`,
          });
        }
      } else if (formType === 'multiple') {
        try {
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

                const parsedData = Papa.parse(resData, {
                  header: true,
                  skipEmptyLines: true,
                });

                const formattedData = parsedData.data.map(row => {
                  const { name, phone, email, password, profileInfo } = row; // ✅ Destructure properly

                  let formattedProfileInfo = profileInfo;
                  if (profileInfo) {
                    try {
                      const jsonObj = JSON.parse(profileInfo);
                      formattedProfileInfo = JSON.stringify(jsonObj).replace(/\s+/g, '');
                    } catch (e) {
                      console.error('Error parsing profileInfo:', e);
                    }
                  }

                  return `${name},${phone},${email},${password},${formattedProfileInfo}`;
                });

                return formattedData.join('\n');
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

          const fileList = await csvData.get('csv_file');
          if (!fileList) throw new Error('CSV file is empty or invalid');

          const eachList = fileList
            .split('\n')
            .map(line => line.replace(/['"']/g, '').replace(/\s/g, ''))
            .filter(x => x.length);

          const phone = eachList.map(eachCode => {
            const parts = eachCode.split(',');
            return parts[1] || '';
          });

          const email = eachList.map(eachCode => {
            const parts = eachCode.split(',');
            return parts[2] || '';
          });

          let duplicateCodes = [];
          const validPhones = phone.filter(p => p !== '');
          const validEmails = email.filter(e => e !== '');

          if (validPhones.length > 0) {
            const phoneDuplicates = await prismaByCompany(companyId).companyUser.findMany(
              {
                where: {
                  phone: {
                    in: validPhones,
                  },
                  companyId: companyId,
                },
              }
            );

            if (phoneDuplicates.length > 0) {
              duplicateCodes = [
                ...phoneDuplicates.map(dup => ({
                  ...dup,
                  duplicatedField: dup.phone,
                  source: 'companyUser',
                })),
              ];
            }
          }

          if (validEmails.length > 0) {
            const emailDuplicates = await prismaByCompany(companyId).companyUser.findMany(
              {
                where: {
                  email: {
                    in: validEmails,
                    mode: 'insensitive',
                  },
                  companyId: companyId,
                },
              }
            );

            if (emailDuplicates.length > 0) {
              duplicateCodes = [
                ...emailDuplicates.map(dup => ({
                  ...dup,
                  duplicatedField: dup.email,
                  source: 'companyUser',
                })),
              ];
            }
          }

          if (!duplicateCodes.length) {
            for (const item of eachList) {
              // const parts = item.match(/(?:{[^}]*}|[^,]+)/g) || []
              const parts = item.split(/,(?![^{}]*})/) || [];
              const [name, phone, email, password, profileInfo] = parts;

              // Hash the password using bcrypt
              let passwordHash;

              if (password) {
                passwordHash = await bcrypt.hash(password, 10);
              }

              let existingUser;
              // Check if the appUser exists
              const contactInfo = phone || email;
              if (contactInfo) {
                const identifier = phone ? { phone: phone } : { email: email };
                existingUser = await prismaByCompany(companyId).appUser.findUnique({
                  where: identifier,
                });
              }

              let appUser;

              if (!existingUser) {
                appUser = await prismaByCompany(companyId).appUser.create({
                  data: {
                    name: name,
                    phone: phone || null,
                  },
                });
              } else {
                appUser = existingUser;
              }

              let jsonProfileInfo;
              if (profileInfo !== '' || profileInfo !== undefined) {
                try {
                  const fixedProfile = profileInfo
                    .replace(/{/g, '{"')
                    .replace(/:/g, '":"')
                    .replace(/,/g, '","')
                    .replace(/}/g, '"}');
                  jsonProfileInfo = JSON.parse(fixedProfile);
                } catch (error) {
                  console.error(`Invalid JSON for ${name}:`, profileInfo);
                }
              }

              await prismaByCompany(companyId).companyUser.create({
                data: {
                  userId: appUser.id,
                  name: name,
                  phone: phone ? phone : null,
                  password: passwordHash,
                  email: email ? email : null,
                  registeredByRetailerId: retailerId,
                  profileInfo: jsonProfileInfo,
                },
              });
            }
            return json({ success: true, data: eachList.length });
          } else {
            return json({
              success: false,
              data: 0,
              error: `already exist! Duplicate: ${duplicateCodes
                .map(each => each.duplicatedField)
                .join(', ')}`,
            });
          }
        } catch (error) {
          console.error('Error handling file upload:', error);
          return json({ success: false, data: 0, error: 'Upload failed' });
        }
      }
    }
  }
};

const EditRetailer = () => {
  const loaderData = useLoaderData();
  const { tab: tabSelection } = useLoaderData() || {};
  const [openModalPreview, setOpenModalPreview] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [openModal, setOpenModal] = useState(false);
  const [errorList, setErrorList] = useState([]);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const navigate = useNavigate();
  const formRef = useRef();
  const actionData = useActionData();
  const [csvData, setCsvData] = useState([]);
  const [emptyRow, setEmptyRow] = useState('');
  const [loading, setLoading] = useState(false);
  const [fileSelected, setFileSelected] = useState(false);
  const [isModalFormatOpen, setModalFormatOpen] = useState(false);

  const handleClick = () => {
    setLoading(true);
    if (actionData) {
      setLoading(false);
    }

    setTimeout(() => {
      setLoading(false);
    }, 5000);
  };

  useEffect(() => {
    if (!actionData) return;
    if (actionData.success) {
      if (formRef.current) {
        formRef.current.reset();
        setPhoneNumber('');
        setEmail('');
        message.success(` ${actionData.data} Retailer User Added Successfully!`);
      }
      const activityMessage = `${actionData.data} Retailer User Added Successfully at Retailer Management Page.`;
      logActivity(activityMessage);
    } else if (!actionData.success && actionData.duplicateCodes) {
      setErrorList(actionData.duplicateCodes);
      message.error(actionData.error);
      setOpenModal(true);
    } else if (!actionData.success) {
      message.error(actionData.error);
    }
    setLoading(false);
  }, [actionData]);

  const handleFileUpload = async event => {
    setEmptyRow('');
    const file = event.target.files[0];

    if (file) {
      Papa.parse(file, {
        complete: result => {
          const rows = result.data;

          if (!rows || rows.length === 0) {
            console.error('CSV content is empty or could not be parsed.');
            return;
          }

          const emailSet = new Set();
          const phoneSet = new Set();
          const duplicates = {
            emails: [],
            phones: [],
          };

          const values = rows
            .map(row => {
              const name = row.name?.trim() || '';
              const phone = row.phone?.trim() || '';
              const email = row.email?.trim() || '';
              const password = row.password?.trim() || '';
              const profileInfo = row.profileInfo?.trim() || '';

              if (!name) {
                setEmptyRow('Error: Name must be provided');
              }

              if (email) {
                if (emailSet.has(email)) {
                  duplicates.emails.push(email);
                } else {
                  emailSet.add(email);
                }
              }

              if (phone) {
                if (phoneSet.has(phone)) {
                  duplicates.phones.push(phone);
                } else {
                  phoneSet.add(phone);
                }
              }

              // Check if phone contains only numbers
              if (phone && !/^\d+$/.test(phone)) {
                setEmptyRow(
                  `Invalid phone number (must be numbers only without special characters)`
                );
              }

              if (!phone && !email) {
                setEmptyRow('Error: Either phone or email must be provided');
              }

              if (email && !password) {
                setEmptyRow('Error: Password must be provided if email is presented');
              }

              if (profileInfo && profileInfo.startsWith('{')) {
                try {
                  JSON.parse(profileInfo);
                } catch (error) {
                  console.error('Error parsing profileInfo JSON:', error);
                }
              } else if (profileInfo) {
                setEmptyRow('Error: Wrong Json Format for Profile Info');
              }

              return {
                name,
                phone,
                email,
                password,
                profileInfo,
              };
            })
            .filter(entry => entry.name || entry.phone || entry.email);

          if (duplicates.emails.length > 0 && duplicates.phones.length > 0) {
            setEmptyRow('Error: Email and Phone Duplication not allowed!');
          } else if (duplicates.emails.length > 0) {
            setEmptyRow('Error: Email Duplication not allowed!');
          } else if (duplicates.phones.length > 0) {
            setEmptyRow('Error: Phone Duplication not allowed!');
          }

          if (!emptyRow) {
            setFileSelected(true);
          }

          if (values.length > 0) {
            setCsvData(values);
            setOpenModalPreview(true);
          } else {
            console.warn('No valid data found in the CSV file.');
          }
        },
        skipEmptyLines: true,
        header: true,
      });
    } else {
      console.warn('No file selected');
    }
  };

  const handleSubmit = event => {
    if (!phoneNumber && !email) {
      setErrorMessage('Please provide either a phone number or an email.');
      event.preventDefault();
      return;
    }
  };

  const showModalFormat = () => {
    setModalFormatOpen(true);
  };
  const handleOk = () => {
    setModalFormatOpen(false);
  };
  const handleCopy = () => {
    navigator.clipboard
      .writeText(JSON.stringify(jsonFormatExample, null, 2))
      .then(() => {
        message.success('JSON copied to clipboard!');
        setModalFormatOpen(false);
      })
      .catch(() => message.error('Failed to copy JSON'));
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
                  to={`?id=${loaderData.retailerId}&tab=${key}`}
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
                <SingleRetailerUser
                  formRef={formRef}
                  phoneNumber={phoneNumber}
                  setPhoneNumber={setPhoneNumber}
                  email={email}
                  setEmail={setEmail}
                  isModalFormatOpen={isModalFormatOpen}
                  showModalFormat={showModalFormat}
                  handleOk={handleOk}
                  handleCopy={handleCopy}
                  jsonFormatExample={jsonFormatExample}
                  jsonPlaceholder={jsonPlaceholder}
                  errorMessage={errorMessage}
                  loading={loading}
                  handleSubmit={handleSubmit}
                  navigate={navigate}
                />
              </div>
            )}
            {tabSelection === 'multiple' && (
              <div style={{ paddingBottom: '1rem' }}>
                <BulkRetailerUpload
                  openModalPreview={openModalPreview}
                  setOpenModalPreview={setOpenModalPreview}
                  emptyRow={emptyRow}
                  columnPreviewAddUser={columnPreviewAddUser}
                  csvData={csvData}
                  openModal={openModal}
                  setOpenModal={setOpenModal}
                  errorList={errorList}
                  formRef={formRef}
                  retailerUser={retailerUser}
                  handleFileUpload={handleFileUpload}
                  loading={loading}
                  handleClick={handleClick}
                  fileSelected={fileSelected}
                  isModalFormatOpen={isModalFormatOpen}
                  showModalFormat={showModalFormat}
                  handleOk={handleOk}
                  handleCopy={handleCopy}
                  jsonFormatExample={jsonFormatExample}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EditRetailer;
