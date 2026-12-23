import { NextResponse, type NextRequest } from "next/server";
import { getBackendApiUrl, SESSION_COOKIE_NAME } from "@/lib/env";
import { clearSessionCookie } from "@/lib/auth/cookies";
import { createBffErrorResponse, verifySameOrigin } from "@/lib/auth/csrf";

const ALLOWED_TOP_LEVEL_PREFIXES = new Set([
  "users",
  "inventory",
  "cart",
  "orders",
]);

const METHODS_WITH_OPTIONAL_BODY = new Set(["POST", "PUT", "PATCH", "DELETE"]);

interface RouteContext {
  params: Promise<{ path: string[] }>;
}

function hasPathTraversalAttempt(rawPathname: string, segments: string[]): boolean {
  const lowerRaw = rawPathname.toLowerCase();
  if (
    lowerRaw.includes("%2e") ||
    lowerRaw.includes("%2f") ||
    lowerRaw.includes("%5c") ||
    lowerRaw.includes("\\") ||
    lowerRaw.includes("//")
  ) {
    return true;
  }

  return segments.some(
    (segment) =>
      segment.length === 0 ||
      segment === "." ||
      segment === ".." ||
      segment.includes("/") ||
      segment.includes("\\")
  );
}

/**
 * Public endpoints that should never receive a stale Bearer token
 * (note: /inventory/admin/** has segments[1] === "admin" so it ALWAYS receives auth).
 */
function shouldSkipAuthHeader(method: string, segments: string[]): boolean {
  const [root, sub] = segments.map((s) => s.toLowerCase());

  if (method === "POST" && root === "users" && sub === "register") {
    return true;
  }

  if (
    method === "GET" &&
    root === "inventory" &&
    (sub === "products" || sub === "categories")
  ) {
    return true;
  }

  return false;
}

async function handleProxy(request: NextRequest, context: RouteContext) {
  const method = request.method.toUpperCase();

  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { path: segments } = await context.params;
  if (!Array.isArray(segments) || segments.length === 0) {
    return createBffErrorResponse(400, "Bad Request", "Target API path is required.");
  }

  if (hasPathTraversalAttempt(request.nextUrl.pathname, segments)) {
    return createBffErrorResponse(400, "Bad Request", "Invalid API path.");
  }

  const rootPrefix = segments[0].toLowerCase();
  if (!ALLOWED_TOP_LEVEL_PREFIXES.has(rootPrefix)) {
    return createBffErrorResponse(
      403,
      "Forbidden",
      "This backend route is not accessible through the storefront proxy."
    );
  }

  // Force login through /api/auth/login so raw JWTs never leak to the browser
  if (rootPrefix === "users" && segments[1]?.toLowerCase() === "login") {
    return createBffErrorResponse(
      403,
      "Forbidden",
      "Use /api/auth/login to authenticate."
    );
  }

  const encodedPath = segments.map((seg) => encodeURIComponent(seg)).join("/");
  const targetUrl = `${getBackendApiUrl()}/${encodedPath}${request.nextUrl.search}`;

  const upstreamHeaders = new Headers();
  const acceptHeader = request.headers.get("accept");
  upstreamHeaders.set("Accept", acceptHeader || "application/json");

  if (!shouldSkipAuthHeader(method, segments)) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
    if (token) {
      upstreamHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  let body: ArrayBuffer | undefined;
  if (METHODS_WITH_OPTIONAL_BODY.has(method)) {
    const buffer = await request.arrayBuffer();
    if (buffer.byteLength > 0) {
      body = buffer;
      const contentType = request.headers.get("content-type");
      if (contentType) {
        upstreamHeaders.set("Content-Type", contentType);
      }
    }
  }

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method,
      headers: upstreamHeaders,
      body,
      cache: "no-store",
      // 30s timeout accommodates external Razorpay order creation during checkout
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return createBffErrorResponse(
      503,
      "Service Unavailable",
      "Unable to reach the store backend. Please try again shortly."
    );
  }

  // Handle 204 No Content cleanly (e.g. DELETE /inventory/categories/{id})
  if (upstream.status === 204) {
    return new NextResponse(null, { status: 204 });
  }

  const responseBuffer = await upstream.arrayBuffer();
  const responseHeaders = new Headers();
  const upstreamContentType = upstream.headers.get("content-type");
  if (upstreamContentType) {
    responseHeaders.set("Content-Type", upstreamContentType);
  }

  const response = new NextResponse(responseBuffer, {
    status: upstream.status,
    headers: responseHeaders,
  });

  // Automatically purge stale/expired session cookie on any 401 from Spring Boot
  if (upstream.status === 401) {
    clearSessionCookie(response);
  }

  return response;
}

export async function GET(request: NextRequest, context: RouteContext) {
  return handleProxy(request, context);
}

export async function POST(request: NextRequest, context: RouteContext) {
  return handleProxy(request, context);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return handleProxy(request, context);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return handleProxy(request, context);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleProxy(request, context);
}
