import { ApiError, parseApiError } from "@/lib/api/error";
import { buildLoginUrl, isProtectedPathname } from "@/lib/auth/redirect";

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

export interface RequestOptions {
  query?: QueryParams;
  signal?: AbortSignal;
  /** Opt out of the global 401 redirect/cache-clear handler when probing auth state */
  skipUnauthorizedHandler?: boolean;
}

type UnauthorizedHandler = (context: {
  error: ApiError;
  isProtectedRoute: boolean;
  loginUrl: string;
}) => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let handlingUnauthorized = false;

export function registerUnauthorizedHandler(
  handler: UnauthorizedHandler | null
): void {
  unauthorizedHandler = handler;
}

function buildProxyUrl(path: string, query?: QueryParams): string {
  const normalizedPath = path.replace(/^\/+/, "");
  const base = `/api/proxy/${normalizedPath}`;

  if (!query) return base;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    params.set(key, String(value));
  }

  const queryString = params.toString();
  return queryString ? `${base}?${queryString}` : base;
}

function notifyUnauthorized(error: ApiError): void {
  if (typeof window === "undefined" || handlingUnauthorized) {
    return;
  }

  const pathname = window.location.pathname;
  const currentUrl = `${pathname}${window.location.search}`;
  const protectedRoute = isProtectedPathname(pathname);
  const loginUrl = buildLoginUrl(currentUrl, "expired");

  handlingUnauthorized = true;
  try {
    if (unauthorizedHandler) {
      unauthorizedHandler({
        error,
        isProtectedRoute: protectedRoute,
        loginUrl,
      });
    } else if (protectedRoute) {
      window.location.assign(loginUrl);
    }
  } finally {
    // Release lock on next macrotask so bursts of parallel 401s coalesce
    setTimeout(() => {
      handlingUnauthorized = false;
    }, 500);
  }
}

async function request<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  options?: RequestOptions
): Promise<T> {
  const url = buildProxyUrl(path, options?.query);
  const headers = new Headers({ Accept: "application/json" });

  const init: RequestInit = {
    method,
    headers,
    credentials: "same-origin",
    cache: "no-store",
    signal: options?.signal,
  };

  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
    init.body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiError({
      status: 0,
      error: "Network Error",
      message: "Unable to connect to the server. Please check your connection.",
    });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (!response.ok) {
    const apiError = await parseApiError(response);
    if (apiError.isUnauthorized && !options?.skipUnauthorizedHandler) {
      notifyUnauthorized(apiError);
    }
    throw apiError;
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as T;
  }

  return undefined as T;
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>("GET", path, undefined, options),

  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("POST", path, body, options),

  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PUT", path, body, options),

  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PATCH", path, body, options),

  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>("DELETE", path, undefined, options),
};
