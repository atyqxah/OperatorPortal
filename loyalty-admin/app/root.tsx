import type React from 'react';
import { useEffect, useState } from 'react';

import { ArrowLeftOutlined } from '@ant-design/icons';
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLoaderData,
  useLocation,
  useNavigate,
} from '@remix-run/react';
import { Button, ConfigProvider, Layout, Menu, message } from 'antd';
import en_US from 'antd/locale/en_US';
import { ClientOnly } from 'remix-utils/client-only';

import packageJson from '../package.json';
import logo from './images/TDG LOG NEW.png';
import ApiService from './services/ApiService';
import authenticator from './services/authenticator';
import { getSession } from './session';
import general from './styles/general.css';
import styles from './styles/index.css';
import lightbox from './styles/lightbox.css';

const { Header, Content, Sider } = Layout;

export function links() {
  return [
    { rel: 'stylesheet', href: styles },
    {
      rel: 'stylesheet',
      href: 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css',
    },
    {
      rel: 'stylesheet',
      href: lightbox,
    },
    { rel: 'stylesheet', href: general },
  ];
}

interface MenuItem {
  label: string;
  key: string;
  icon?: React.ReactNode;
  children?: MenuItem[];
}

function getItem(
  label: string,
  key: string,
  icon?: React.ReactNode,
  children?: MenuItem[]
): MenuItem {
  return {
    label,
    key,
    icon,
    children,
  };
}

interface Cookies {
  [key: string]: string;
}

function parseCookies(cookieHeader: string | null): Cookies {
  return cookieHeader
    ? Object.fromEntries(
        cookieHeader.split('; ').map(c => {
          const [key, ...v] = c.split('=');
          return [key, v.join('=')];
        })
      )
    : {};
}

interface Permission {
  [key: string]: boolean;
}

interface SidebarLink {
  path: string;
  [key: string]: string; // For can_view_* properties
}

interface LoaderData {
  permissions: Permission;
  userSideBarLinks: SidebarLink[];
  companyId: string;
  status?: number;
  success?: boolean;
}

export const loader = async ({ params, request }: { params: any; request: Request }) => {
  const cookieHeader = request.headers.get('Cookie');
  const url = new URL(request.url);
  const pathname = url.pathname;

  if (url.searchParams.get('logout')) {
    return {
      status: 200,
      success: true,
    };
  }

  if (!cookieHeader && pathname !== '/') {
    return {
      status: 401,
      success: false,
    };
  }

  const cookies = parseCookies(cookieHeader);
  const sessionDrive = cookies?.__session_drive;

  if (!sessionDrive && pathname !== '/') {
    return {
      status: 401,
      success: false,
    };
  }

  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const userPermission = await authenticator.getUserPermissions(session);

  return {
    permissions: userPermission.permissions,
    userSideBarLinks: userPermission.userSideBarLinks,
    companyId,
  };
};

export default function App() {
  const location = useLocation();
  const { pathname, search } = location;
  const { userSideBarLinks, permissions, companyId } = useLoaderData<LoaderData>();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [selectedKeys] = useState<string>(pathname.replace(/^\//, '') + search);
  const navigate = useNavigate();
  const version = packageJson.version;

  const registerOrHomePage = pathname === '/' || pathname === '/register';

  const excludedPaths = [
    '/campaign/select',
    '/customers',
    '/settings/brands',
    '/settings/pointshop?status=all',
    '/settings/rewards?status=all',
    '/settings/code/generator',
    '/item/delivery/management',
    '/item/delivery/manual',
    '/rewards/transfer',
  ];

  const shouldHideArrow = excludedPaths.includes(location.pathname);

  useEffect(() => {
    if (userSideBarLinks) {
      if (search && search.includes('login') && !userSideBarLinks.length) {
        return message.error(
          'You do not have any permission to access this website. Please contact your administrator.'
        );
      }

      const settingLinks = userSideBarLinks.filter(e => e.path.startsWith('settings/'));
      const sidebarLinks = userSideBarLinks
        .filter(e => !e.path.startsWith('settings/'))
        .map(e => {
          const key = Object.keys(e).find(k => k.startsWith('can_view')) || '';
          return getItem(e[key], e.path, undefined, undefined);
        });

      // setting links
      const settingItems = settingLinks?.length
        ? settingLinks.map(e => {
            const key = Object.keys(e).find(k => k.startsWith('can_view')) || '';
            return getItem(e[key], e.path, undefined, undefined);
          })
        : [];

      if (Array.isArray(settingItems) && settingItems.length) {
        setItems([...sidebarLinks, getItem('Settings', 'sub1', null, settingItems)]);
      } else {
        setItems(sidebarLinks);
      }
    }
  }, [userSideBarLinks, search]);

  useEffect(() => {
    if (search && search.includes('logout')) {
      return;
    }
    // check user login success and navigate to the first accessible link
    if (items.length && registerOrHomePage) {
      if (items[0] && items[0].children) {
        return navigate(`/${items[0].children[0].key}`);
      }
      return navigate(`/${items[0].key}`);
    }
  }, [items, navigate, registerOrHomePage, search]);

  useEffect(() => {
    if (companyId) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('drive-companyId', companyId);
      }
    }
  }, [companyId]);

  const logout = async (): Promise<void> => {
    try {
      const resData = await ApiService.put(`/api/operator/auth`, {});

      const logoutUrl = `/?companyId=${resData?.companyId}&logout=true`;
      navigate(logoutUrl);
    } catch (error: any) {
      console.error('Error:', error);
      message.error(error.message);
    }
  };

  const handleBackClick = (): void => {
    navigate(-1);
  };

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        <ClientOnly>
          {() => (
            <>
              <ConfigProvider locale={en_US}>
                <Layout className="hundredVh">
                  {registerOrHomePage ? null : (
                    <Sider
                      collapsible
                      collapsed={collapsed}
                      onCollapse={(value: boolean) => setCollapsed(value)}
                    >
                      <div className="demo-logo-vertical" />
                      <Menu
                        theme="dark"
                        defaultSelectedKeys={[selectedKeys]}
                        defaultOpenKeys={[selectedKeys]}
                        mode="inline"
                        items={items.map(e => {
                          if (e.children) {
                            return {
                              ...e,
                              label: e.label,
                              children: e.children.map(i => {
                                return {
                                  ...i,
                                  label: i.label,
                                };
                              }),
                            };
                          }
                          return {
                            ...e,
                            label: e.label,
                            children: e.children
                              ? (e.children as MenuItem[]).map(i => ({
                                  ...i,
                                  label: i.label,
                                }))
                              : undefined,
                          };
                        })}
                        onClick={(item: { key: string }) => {
                          navigate(`/${item.key}`);
                        }}
                      />
                    </Sider>
                  )}

                  <Layout>
                    <Header
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0 20px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        {!shouldHideArrow && (
                          <div
                            style={{
                              width: '50px',
                              cursor: 'pointer',
                              marginRight: '20px',
                            }}
                            onClick={handleBackClick}
                          >
                            <ArrowLeftOutlined
                              style={{ fontSize: '20px', color: 'white' }}
                            />
                          </div>
                        )}
                        <div>
                          <img
                            src={logo}
                            alt="logo"
                            style={{ objectFit: 'contain', width: '7rem' }}
                          />
                        </div>
                      </div>
                      <div>
                        {pathname === '/' || pathname === '/register' ? null : (
                          <Button onClick={logout}>Logout</Button>
                        )}
                      </div>
                    </Header>

                    <Content style={{ padding: '20px', flex: 1 }}>
                      <Outlet context={{ permissions, companyId }} />
                    </Content>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '100%',
                        backgroundColor: '#f5f5f5',
                        padding: '13px 0',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <p
                          style={{
                            fontSize: '14px',
                            color: '#666',
                            margin: 0,
                          }}
                        >
                          &copy; {new Date().getFullYear()} The D Group. All rights
                          reserved.
                        </p>
                      </div>
                      <div
                        style={{
                          position: 'absolute',
                          right: '16px',
                          fontSize: '14px',
                          color: '#666',
                        }}
                      >
                        <p style={{ margin: 0 }}>Version: {version}</p>
                      </div>
                    </div>
                  </Layout>
                </Layout>
              </ConfigProvider>
            </>
          )}
        </ClientOnly>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
