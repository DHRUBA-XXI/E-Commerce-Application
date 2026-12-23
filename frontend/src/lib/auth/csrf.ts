import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { getConfiguredAppOrigin } from "@/lib/env";
import type { ErrorResponse } from "@/types/api";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function createBffErrorResponse(
  status: number,
  error: string,
  message: string
): NextResponse<ErrorResponse> {
  return NextResponse.json(
    {
      timestamp: new Date().toISOString(),
      status,
      error,
      message,
    },
    { status }
  );
}

/**
 * Enforces same-origin on mutating BFF requests (POST, PUT, PATCH, DELETE)
 * as defense-in-depth alongside SameSite=Lax HttpOnly cookies.
 */
export function verifySameOrigin(request: NextRequest): NextResponse | null {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return null;
  }

  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return createBffErrorResponse(
      403,
      "Forbidden",
      "Cross-site mutating requests are not permitted."
    );
  }

  const allowedOrigins = new Set<string>([request.nextUrl.origin]);
  const configuredOrigin = getConfiguredAppOrigin();
  if (configuredOrigin) {
    allowedOrigins.add(configuredOrigin);
  }

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    if (!allowedOrigins.has(originHeader)) {
      return createBffErrorResponse(
        403,
        "Forbidden",
        "Request origin is not allowed."
      );
    }
    return null;
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader) {
    try {
      const refererOrigin = new URL(refererHeader).origin;
      if (allowedOrigins.has(refererOrigin)) {
        return null;
      }
    } catch {
      // Fall through to 403
    }
    return createBffErrorResponse(
      403,
      "Forbidden",
      "Request referer origin is not allowed."
    );
  }

  return createBffErrorResponse(
    403,
    "Forbidden",
    "Missing Origin header on mutating request."
  );
}
