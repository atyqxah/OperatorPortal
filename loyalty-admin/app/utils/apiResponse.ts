import { json } from '@remix-run/node';

interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

export function successResponse<T>(data: T, message: string) {
  return json<SuccessResponse<T>>(
    {
      success: true,
      data,
      message,
    },
    200
  );
}
