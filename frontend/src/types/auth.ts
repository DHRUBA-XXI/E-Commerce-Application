export type UserRole = "CUSTOMER" | "ADMINISTRATOR";

export interface UserResponseDTO {
  id: number;
  email: string;
  phoneNumber: string;
  role: UserRole;
}

export interface CurrentUserResponseDTO {
  id: number;
  email: string;
  phoneNumber: string;
  role: UserRole;
  firstName: string | null;
  lastName: string | null;
  shippingAddress: string | null;
  profileComplete: boolean;
}

/** Raw Spring Boot response — used strictly server-side inside /api/auth/login */
export interface BackendAuthResponseDTO {
  token: string;
  tokenType: string;
  expiresInMs: number;
  user: CurrentUserResponseDTO;
}

/** Browser-facing response from /api/auth/login (raw JWT intentionally omitted) */
export interface AuthSessionResponse {
  user: CurrentUserResponseDTO;
  expiresInMs: number;
}

export interface LoginRequestDTO {
  email: string;
  password: string;
}

export interface RegisterRequestDTO {
  email: string;
  phoneNumber: string;
  password: string;
}

export interface ProfileUpdateRequestDTO {
  firstName?: string;
  lastName?: string;
  shippingAddress?: string;
}
