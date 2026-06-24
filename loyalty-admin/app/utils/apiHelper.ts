// Any helper for APIs
import axios, { AxiosResponse } from 'axios';

interface FormData {
  [key: string]: any;
}

export function filterFormData(_formData: FormData): FormData {
  return Object.fromEntries(
    Object.entries(_formData).filter(([_, value]) => value !== undefined)
  );
}

// utils/auth.js

interface User {
  // Add specific user properties based on your API response
  [key: string]: any;
}

interface LoaderFunctionArgs {
  request: Request;
}

interface LoaderResult {
  user: User | null;
  [key: string]: any;
}

type LoaderFunction = (args: LoaderFunctionArgs) => Promise<Record<string, any>>;

export const requireAuth = async (loaderFunction: LoaderFunction): Promise<(args: LoaderFunctionArgs) => Promise<LoaderResult>> => {
  return async ({ request }: LoaderFunctionArgs): Promise<LoaderResult> => {
    const token: string | null = localStorage.getItem('d-rive-op-token');

    if (token) {
      try {
        const response: Response = await fetch('/api/operator/auth', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const user: User = await response.json();
          return { user, ...(await loaderFunction({ request })) };
        } else {
          console.error('Failed to fetch user information:', response.statusText);
          return { user: null, ...(await loaderFunction({ request })) };
        }
      } catch (error) {
        console.error('Error fetching user information:', error);
        return { user: null, ...(await loaderFunction({ request })) };
      }
    }

    return { user: null, ...(await loaderFunction({ request })) };
  };
};

interface DriveAuthConfig {
  method: string;
  maxBodyLength: number;
  url: string;
  headers: {
    'Content-Type': string;
    'x-company-id': string;
    'x-secret': string;
  };
  data: string;
}

interface DriveAuthResponse {
  token?: string;
  [key: string]: any;
}

export const getTokenFromDrive = async (phone: string, companyId: string): Promise<string | Error> => {
  let data: string = JSON.stringify({ phone });

  let config: DriveAuthConfig = {
    method: 'post',
    maxBodyLength: Infinity,
    url: `${process.env.DRIVE_API_URL_PRODUCTION}/sleekflow/auth/login`,
    headers: {
      'Content-Type': 'application/json',
      'x-company-id': companyId,
      'x-secret': 'bD6scemb1YmxHpkbCsVNHlxGcXCemu92',
    },
    data: data,
  };

  try {
    const response = await axios.request<DriveAuthResponse>(config);
    if (!response.data.token) {
      throw new Error('Token not found in response');
    }
    return response.data.token;
  } catch (error) {
    return error as Error;
  }
};
