import { useState } from 'react';

import { MailOutlined } from '@ant-design/icons';
import { json } from '@remix-run/node';
import { useLoaderData, useNavigate, useSearchParams } from '@remix-run/react';
import { Button, Form, Input, Modal, message } from 'antd';
import type { FormInstance } from 'antd';
import qrcode from 'qrcode';
import speakeasy from 'speakeasy';

import ApiService from '../services/ApiService';
import { prismaByCompany } from '../utils/db.server';
import { logActivity } from '../utils/userActivity';

// Define types for our data structures
interface Auth2FaConfig {
  authentication2Fa: string;
  [key: string]: any;
}

interface CompanyData {
  configNoti: Auth2FaConfig;
}

interface LoaderData {
  success: boolean;
  data?: {
    url: string;
    secret_key: string;
    auth2FaStatus: boolean;
  };
  error?: string;
}

interface UserFormValues {
  email: string;
  password: string;
  companyId?: string;
  auth2faData?: any;
}

interface Auth2FaFormValues {
  auth2fa: string;
}

export const meta = () => {
  return [
    { title: 'D-rive Admin Dashboard' },
    { name: 'description', content: 'Welcome to D-rive Admin Dashboard!' },
  ];
};

export const loader = async ({ request }: { request: Request }) => {
  try {
    const urlObject = new URL(request.url);
    const companyId = urlObject.searchParams.get('companyId');

    if (!companyId) {
      // Return a structured payload so the component can render a friendly message
      return json(
        { success: false, error: 'companyId is required', data: null },
        { status: 400 }
      );
    }

    const auth2FaStatus = (await prismaByCompany(companyId).company.findMany({
      where: { id: companyId },
      select: {
        configNoti: true,
      },
    })) as { configNoti: { authentication2Fa: string } }[];

    let secret = null;
    let url = null;
    let secret_key = null;
    let data: { url?: string; secret_key?: string; auth2FaStatus?: boolean } = {};

    secret = speakeasy.generateSecret({
      name: 'Operator Portal 2FA Authentication',
    });

    url = await new Promise<string>((resolve, reject) => {
      qrcode.toDataURL(secret.otpauth_url, (err: Error | null, dataUrl: string) => {
        if (err) {
          return reject(err);
        }
        resolve(dataUrl);
      });
    });

    secret_key = secret.base32;

    data.url = url;
    data.secret_key = secret_key;
    data.auth2FaStatus =
      auth2FaStatus[0].configNoti.authentication2Fa === 'true' ? true : false;

    return json({ success: true, data: data });
  } catch (error) {
    console.error(error);
    return json({ success: false, error: 'Internal Server Error' });
  }
};

export default function LandingPage() {
  const { data, success, error } = useLoaderData() || {};
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [searchParams] = useSearchParams();
  const companyId = searchParams.get('companyId');
  const navigate = useNavigate();

  // State to track if user is logged in
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [modal2faAuth, setModal2faAuth] = useState<boolean>(false);
  const [userData, setUserData] = useState<UserFormValues>({} as UserFormValues);
  const [isExistSecretKey, setIsExistSecretKey] = useState<boolean>(false);

  const onFinish = async (values: UserFormValues) => {
    if (!companyId) {
      message.error('Invalid Company ID');
      return;
    }
    try {
      setLoading(true);
      values.companyId = companyId;
      values.auth2faData = data;
      setUserData(values);

      if (!data?.auth2FaStatus) {
        const response = await ApiService.post(`/api/operator/auth`, {
          ...values,
          companyId,
        });

        if (response.message) {
          return message.error(response.message);
        }

        if (response?.data) {
          setIsLoggedIn(true);
          const activityMessage = `${response?.data} at Login Page`;
          logActivity(activityMessage);
          return navigate(`/?companyId=${companyId}&login=true`);
        }
      } else {
        const resUser = await ApiService.post(`/api/user/details`, {
          ...values,
          companyId,
        });

        const profileInfo = resUser?.data?.profileInfo;
        if (profileInfo?.secret_key && profileInfo?.image_url) {
          setIsExistSecretKey(true);
        } else {
          setIsExistSecretKey(false);
        }

        if (resUser?.success) {
          setModal2faAuth(true);
        } else {
          console.error(resUser.message);
          return message.error(resUser.message);
        }
      }
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setModal2faAuth(false);
  };

  const onSubmitAuth2fa = async (values: Auth2FaFormValues) => {
    const combinedData = { ...values, userData };
    const res = await ApiService.post(`/api/verify/2fa/auth`, combinedData);

    if (res.success) {
      const response = await ApiService.post(`/api/operator/auth`, userData);

      if (response.message) {
        setModal2faAuth(false);
        return message.error(response.message);
      }

      if (response?.data) {
        setIsLoggedIn(true); // Set login state
        const activityMessage = `${response?.data} at Login Page`;
        logActivity(activityMessage);
        return navigate(`/?companyId=${companyId}&login=true`);
      }
    } else {
      message.error(res.message);
    }
  };

  const onFinishFailed = (errorInfo: any) => {
    message.error(errorInfo);
  };

  if (success === false) {
    return (
      <div style={{ maxWidth: 560, margin: '4rem auto' }}>
        <h2 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>400 Bad Request</h2>
      </div>
    );
  }

  return (
    <div>
      <div className="pt-3 pb-4">
        <h2 className="text-center">TDG CRM Operation Portal</h2>
      </div>

      <div className="d-flex justify-content-center">
        <div className="card col-md-5 col-sm-10 p-5 mx-3">
          <div className="form-header mb-3">
            <h2 className="text-center">Operator Login</h2>
            <p className="mt-3">Please enter your user name and password to login</p>
          </div>
          <Form
            name="normal_login"
            className="login-form"
            layout="vertical"
            onFinish={onFinish}
            form={form}
          >
            <Form.Item
              name="email"
              label="Email"
              rules={[
                {
                  required: true,
                  message: 'Please input your Email!',
                },
              ]}
            >
              <Input
                name="email"
                prefix={<MailOutlined className="site-form-item-icon" />}
                placeholder="Email"
              />
            </Form.Item>
            <Form.Item
              name="password"
              label="Password"
              rules={[
                {
                  required: true,
                  message: 'Please input your Password!',
                },
              ]}
            >
              <Input.Password name="password" />
            </Form.Item>

            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                className="login-form-button"
                block
                loading={loading}
              >
                Login
              </Button>
            </Form.Item>
          </Form>
        </div>
      </div>
      <Modal
        title="Two Factor Authentication"
        open={modal2faAuth}
        footer={null}
        onCancel={handleCancel}
      >
        {!isExistSecretKey && data?.url && (
          <div style={{ marginTop: '3rem', marginBottom: '3rem' }}>
            <img
              style={{
                height: 'auto',
                width: '100%',
              }}
              src={data.url}
              alt="QR Code"
            />
          </div>
        )}

        <Form
          name="basic"
          onFinish={onSubmitAuth2fa}
          onFinishFailed={onFinishFailed}
          autoComplete="off"
        >
          <label>2Fa Authentication Code: </label>
          <Form.Item
            name="auth2fa"
            rules={[
              {
                required: true,
                message: 'Please input authentication code!',
              },
            ]}
          >
            <Input />
          </Form.Item>
          <Form.Item label={null}>
            <Button type="primary" htmlType="submit" style={{ width: '100%' }}>
              Submit
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
