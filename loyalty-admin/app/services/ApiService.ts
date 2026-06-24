interface ApiError {
  message?: string;
  error?: string;
  [key: string]: any;
}

class ApiService {
  private static async makeRequest<T = any>(
    _url: string,
    method: string,
    headers?: Record<string, string>,
    body?: any
  ): Promise<T> {
    const options: RequestInit = {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    };
    const response = await fetch(_url, options);
    return await this.responseHandler<T>(response);
  }

  static async get<T = any>(_url: string): Promise<T> {
    return await this.makeRequest<T>(_url, 'GET');
  }

  static async post<T = any>(_url: string, _data: any): Promise<T> {
    return await this.makeRequest<T>(_url, 'POST', { 'Content-Type': 'application/json' }, _data);
  }

  static async patch<T = any>(_url: string, _data: any): Promise<T> {
    return await this.makeRequest<T>(_url, 'PATCH', { 'Content-Type': 'application/json' }, _data);
  }

  static async put<T = any>(_url: string, _data: any): Promise<T> {
    return await this.makeRequest<T>(_url, 'PUT', { 'Content-Type': 'application/json' }, _data);
  }

  static async delete<T = any>(_url: string, _data?: any): Promise<T> {
    return await this.makeRequest<T>(_url, 'DELETE', { 'Content-Type': 'application/json' }, _data);
  }

  static async postFormData<T = any>(_url: string, _formData: FormData): Promise<T> {
    const response = await fetch(_url, {
      method: 'POST',
      body: _formData,
    });
    return await this.responseHandler<T>(response);
  }

  static async responseHandler<T = any>(response: Response): Promise<T> {
    if (!response.ok) {
      const { status, statusText } = response;
      let errorMessage = statusText;
      try {
        const errorData: ApiError = await response.json();
        errorMessage = errorData.message || errorData.error || JSON.stringify(errorData);
      } catch (e) {
        console.error("Failed to parse error response JSON:", e);
      }

      switch (status) {
        case 401:
          throw new Error(`Unauthorized: ${errorMessage}`);
        case 403:
          throw new Error(`Access denied: ${errorMessage}`);
        case 404:
          throw new Error(`Resource not found: ${errorMessage}`);
        default:
          throw new Error(`API error: ${status} - ${errorMessage}`);
      }
    }

    if (response.status !== 204) {
      try {
        return await response.json();
      } catch (e) {
        return {} as T;
      }
    }

    return {} as T;
  }
}

export default ApiService;
