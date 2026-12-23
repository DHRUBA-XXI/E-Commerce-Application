import type { ErrorResponse } from "@/types/api";

export class ApiError extends Error {
  public readonly status: number;
  public readonly error: string;
  public readonly fieldErrors?: Record<string, string>;
  public readonly timestamp?: string;

  constructor(params: {
    status: number;
    error: string;
    message: string;
    fieldErrors?: Record<string, string>;
    timestamp?: string;
  }) {
    super(params.message);
    this.name = "ApiError";
    this.status = params.status;
    this.error = params.error;
    this.fieldErrors = params.fieldErrors;
    this.timestamp = params.timestamp;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isValidationError(): boolean {
    return this.status === 400 && Boolean(this.fieldErrors);
  }
}

export async function parseApiError(response: Response): Promise<ApiError> {
  const fallbackMessage =
    response.status >= 500
      ? "Something went wrong on the server. Please try again."
      : `Request failed with status ${response.status}.`;

  try {
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const data = (await response.json()) as Partial<ErrorResponse>;
      return new ApiError({
        status: typeof data.status === "number" ? data.status : response.status,
        error: data.error || response.statusText || "Error",
        message: data.message || fallbackMessage,
        fieldErrors:
          data.fieldErrors && Object.keys(data.fieldErrors).length > 0
            ? data.fieldErrors
            : undefined,
        timestamp: data.timestamp,
      });
    }
  } catch {
    // Fall through to default ApiError
  }

  return new ApiError({
    status: response.status,
    error: response.statusText || "Error",
    message: fallbackMessage,
  });
}
