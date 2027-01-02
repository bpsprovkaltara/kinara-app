/**
 * API Client
 *
 * Typed fetch wrapper for API calls to /api/v1/*.
 */

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  total?: number;
  unreadCount?: number;
  /** Hanya `GET /integrations/kipapp/skp`: penulisan ke KIPAPP dibuka untuk akun ini. */
  kirimDibuka?: boolean;
  /** Hanya `GET /aktivitas?includeStatusCounts=true`. */
  statusCounts?: Record<string, number>;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
  error?: string;
  details?: unknown;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const BASE_URL = "/api/v1";

async function handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
  // 204 No Content (mis. DELETE via noContent()) — tidak ada body untuk
  // diparse. Kembalikan envelope sukses agar kompatibel dengan pemanggil
  // yang sebelumnya menerima { success: true }.
  if (response.status === 204) {
    return { success: true } as ApiResponse<T>;
  }

  // Check if the response is JSON
  const contentType = response.headers.get("content-type");
  const isJson = contentType?.includes("application/json");

  if (!isJson) {
    // Handle non-JSON responses (like HTML error pages)
    const text = await response.text();
    throw new ApiError(
      `Server returned ${response.status}: ${response.statusText}`,
      response.status,
      { responseText: text.substring(0, 200) } // Include first 200 chars for debugging
    );
  }

  const json = await response.json();

  if (!response.ok) {
    throw new ApiError(
      json.error || "An error occurred",
      response.status,
      json.details
    );
  }

  return json;
}

export async function apiGet<T>(
  endpoint: string,
  params?: Record<string, string | undefined>
): Promise<ApiResponse<T>> {
  const url = new URL(`${BASE_URL}${endpoint}`, window.location.origin);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        url.searchParams.set(key, value);
      }
    });
  }

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  return handleResponse<T>(response);
}

export async function apiPost<T>(
  endpoint: string,
  body: unknown
): Promise<ApiResponse<T>> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return handleResponse<T>(response);
}

export async function apiPatch<T>(
  endpoint: string,
  body: unknown
): Promise<ApiResponse<T>> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return handleResponse<T>(response);
}

export async function apiDelete<T>(
  endpoint: string
): Promise<ApiResponse<T>> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
  });

  return handleResponse<T>(response);
}
