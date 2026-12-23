const PROTECTED_PREFIXES = ["/checkout", "/orders", "/profile", "/admin"] as const;
const AUTH_ROUTES = ["/login", "/register"] as const;

export function isProtectedPathname(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * Allows only single-leading-slash relative paths (blocks //evil.com,
 * http://, backslashes, control characters, and redirects back to /login).
 */
export function getSafeRedirectPath(
  rawNext: string | null | undefined,
  fallback = "/"
): string {
  if (!rawNext) return fallback;
  const trimmed = rawNext.trim();

  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://maitrastore.local");
    if (parsed.origin !== "http://maitrastore.local") {
      return fallback;
    }

    const isAuthRoute = AUTH_ROUTES.some(
      (route) =>
        parsed.pathname === route || parsed.pathname.startsWith(`${route}/`)
    );
    if (isAuthRoute) {
      return fallback;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function buildLoginUrl(
  nextPath?: string | null,
  reason?: "expired"
): string {
  const params = new URLSearchParams();
  const safeNext = getSafeRedirectPath(nextPath, "");
  if (safeNext && safeNext !== "/") {
    params.set("next", safeNext);
  }
  if (reason) {
    params.set("reason", reason);
  }

  const query = params.toString();
  return query ? `/login?${query}` : "/login";
}
