import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getBackendApiUrl, SESSION_COOKIE_NAME } from "@/lib/env";
import { buildLoginUrl } from "@/lib/auth/redirect";
import type { CurrentUserResponseDTO } from "@/types/auth";

export type ServerUserResult =
  | { status: "authenticated"; user: CurrentUserResponseDTO }
  | { status: "unauthenticated" }
  | { status: "expired" }
  | { status: "error"; statusCode: number };

/**
 * Authoritatively fetches the signed-in user from Spring Boot GET /users/me.
 * Safe to call from Server Components (never mutates cookies during render).
 */
export async function getCurrentUserServer(): Promise<ServerUserResult> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value?.trim();

  if (!token) {
    return { status: "unauthenticated" };
  }

  try {
    const response = await fetch(`${getBackendApiUrl()}/users/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (response.status === 401) {
      return { status: "expired" };
    }

    if (!response.ok) {
      return { status: "error", statusCode: response.status };
    }

    const user = (await response.json()) as CurrentUserResponseDTO;
    return { status: "authenticated", user };
  } catch {
    return { status: "error", statusCode: 503 };
  }
}

export async function requireCurrentUser(
  nextPath: string
): Promise<CurrentUserResponseDTO> {
  const result = await getCurrentUserServer();

  if (result.status === "unauthenticated") {
    redirect(buildLoginUrl(nextPath));
  }

  if (result.status === "expired") {
    redirect(buildLoginUrl(nextPath, "expired"));
  }

  if (result.status === "error") {
    throw new Error(
      `Unable to verify session with store backend (HTTP ${result.statusCode}).`
    );
  }

  return result.user;
}

export async function requireAdmin(
  nextPath = "/admin"
): Promise<CurrentUserResponseDTO> {
  const user = await requireCurrentUser(nextPath);

  if (user.role !== "ADMINISTRATOR") {
    redirect("/");
  }

  return user;
}
