import "server-only";

export const SESSION_COOKIE_NAME = "maitra_session";

export function getBackendApiUrl(): string {
  const raw = process.env.BACKEND_API_URL?.trim();
  if (!raw) {
    throw new Error(
      "Missing required server environment variable: BACKEND_API_URL"
    );
  }
  return raw.replace(/\/+$/, "");
}

export function isCookieSecure(): boolean {
  const override = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (override === "true") return true;
  if (override === "false") return false;
  return process.env.NODE_ENV === "production";
}

export function getConfiguredAppOrigin(): string | null {
  const raw = process.env.APP_ORIGIN?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    throw new Error("Invalid APP_ORIGIN environment variable.");
  }
}
