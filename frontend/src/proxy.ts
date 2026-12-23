import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/env";
import { clearSessionCookie, isJwtExpiredHint } from "@/lib/auth/cookies";
import { buildLoginUrl } from "@/lib/auth/redirect";

export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
  const targetPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;

  if (!token) {
    return NextResponse.redirect(
      new URL(buildLoginUrl(targetPath), request.url)
    );
  }

  if (isJwtExpiredHint(token)) {
    const redirectResponse = NextResponse.redirect(
      new URL(buildLoginUrl(targetPath, "expired"), request.url)
    );
    clearSessionCookie(redirectResponse);
    return redirectResponse;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/checkout",
    "/checkout/:path*",
    "/orders",
    "/orders/:path*",
    "/profile",
    "/profile/:path*",
    "/admin",
    "/admin/:path*",
  ],
};
