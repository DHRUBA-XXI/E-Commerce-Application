import "server-only";
import type { NextResponse } from "next/server";
import { isCookieSecure, SESSION_COOKIE_NAME } from "@/lib/env";

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
};

export function setSessionCookie(
  response: NextResponse,
  token: string,
  expiresInMs: number
): void {
  const maxAge = Math.max(1, Math.floor(expiresInMs / 1000));
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    ...BASE_COOKIE_OPTIONS,
    secure: isCookieSecure(),
    maxAge,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    ...BASE_COOKIE_OPTIONS,
    secure: isCookieSecure(),
    maxAge: 0,
  });
}

/**
 * Non-authoritative O(1) UX hint for proxy.ts.
 * Never used for signature verification or role authorization — Spring Boot
 * remains the sole authority for JWT validity and user roles.
 */
export function isJwtExpiredHint(token: string, skewSeconds = 10): boolean {
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((part) => part.length === 0)) {
    return true;
  }

  try {
    const json = Buffer.from(parts[1], "base64url").toString("utf8");
    const payload = JSON.parse(json) as { exp?: unknown };
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
      return true;
    }
    const nowSeconds = Math.floor(Date.now() / 1000);
    return nowSeconds >= payload.exp - skewSeconds;
  } catch {
    return true;
  }
}
