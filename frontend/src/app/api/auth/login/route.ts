import { NextResponse, type NextRequest } from "next/server";
import { getBackendApiUrl } from "@/lib/env";
import { setSessionCookie } from "@/lib/auth/cookies";
import { createBffErrorResponse, verifySameOrigin } from "@/lib/auth/csrf";
import type {
  AuthSessionResponse,
  BackendAuthResponseDTO,
  LoginRequestDTO,
} from "@/types/auth";

export async function POST(request: NextRequest) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  let body: Partial<LoginRequestDTO>;
  try {
    body = (await request.json()) as Partial<LoginRequestDTO>;
  } catch {
    return createBffErrorResponse(
      400,
      "Malformed JSON Request",
      "Request body must be valid JSON."
    );
  }

  // Trim email before Bean Validation runs on Spring Boot; never trim password
  const payload = {
    email: typeof body.email === "string" ? body.email.trim() : body.email,
    password: body.password,
  };

  let upstream: Response;
  try {
    upstream = await fetch(`${getBackendApiUrl()}/users/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return createBffErrorResponse(
      503,
      "Service Unavailable",
      "Unable to reach the authentication service. Please try again shortly."
    );
  }

  const rawText = await upstream.text();

  if (!upstream.ok) {
    // Pass through exact upstream status (400 validation / 401 bad credentials)
    // without touching cookies or triggering redirect loops.
    return new NextResponse(rawText, {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("content-type") ?? "application/json",
      },
    });
  }

  let data: BackendAuthResponseDTO;
  try {
    data = JSON.parse(rawText) as BackendAuthResponseDTO;
  } catch {
    return createBffErrorResponse(
      502,
      "Bad Gateway",
      "Received an unexpected response from the authentication service."
    );
  }

  if (!data.token || !data.user || typeof data.expiresInMs !== "number") {
    return createBffErrorResponse(
      502,
      "Bad Gateway",
      "Authentication response was incomplete."
    );
  }

  const clientPayload: AuthSessionResponse = {
    user: data.user,
    expiresInMs: data.expiresInMs,
  };

  const response = NextResponse.json(clientPayload, { status: 200 });
  setSessionCookie(response, data.token, data.expiresInMs);
  return response;
}
