import { createCookieSessionStorage } from '@remix-run/node';

// or cloudflare/deno

type SessionData = {
  comUserId: string;
  companyId: string;
  adminUserId: string;
  role: string;
  name: string;
  isAuthenticated: boolean;
};

type SessionFlashData = {
  error: string;
};

const { getSession, commitSession, destroySession } = createCookieSessionStorage<
  SessionData,
  SessionFlashData
>({
  // a Cookie from `createCookie` or the CookieOptions to create one
  cookie: {
    name: '__session_drive',
    httpOnly: true,
    maxAge: 259200, // 3 days
    path: '/',
    sameSite: 'lax',
    secrets: [process.env.SESSION_SECRET ?? 'this-is-session-secret123'],
    secure: process.env.ENV_TYPE === 'production' ? true : false,
  },
});

export { getSession, commitSession, destroySession };
