import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type { PublicUser, UserAddress } from "../mocks/handlers/authHandlers.ts";

export type { PublicUser, UserAddress };

export function login(
  credentials: { email: string; password: string },
  options: ApiRequestOptions = {},
): Promise<PublicUser> {
  return apiFetch<PublicUser>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
    ...options,
  });
}

export function register(
  payload: { name: string; email: string; password: string },
  options: ApiRequestOptions = {},
): Promise<PublicUser> {
  return apiFetch<PublicUser>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}

export function logout(
  options: ApiRequestOptions = {},
): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>("/api/auth/logout", {
    method: "POST",
    delayMs: 50,
    ...options,
  });
}

export function getCurrentUser(
  options: ApiRequestOptions = {},
): Promise<PublicUser | null> {
  return apiFetch<PublicUser | null>("/api/auth/me", {
    delayMs: 50,
    ...options,
  });
}

export function requestPasswordReset(
  email: string,
  options: ApiRequestOptions = {},
): Promise<{ ok: boolean; message: string }> {
  return apiFetch<{ ok: boolean; message: string }>(
    "/api/auth/forgot-password",
    {
      method: "POST",
      body: JSON.stringify({ email }),
      ...options,
    },
  );
}

export function updateProfile(
  userId: string,
  updates: { name?: string; email?: string },
  options: ApiRequestOptions = {},
): Promise<PublicUser> {
  return apiFetch<PublicUser>(`/api/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
    ...options,
  });
}

export function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  options: ApiRequestOptions = {},
): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(
    `/api/users/${encodeURIComponent(userId)}/change-password`,
    {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
      ...options,
    },
  );
}

export function saveAddress(
  userId: string,
  addressPayload: Partial<UserAddress>,
  options: ApiRequestOptions = {},
): Promise<PublicUser> {
  return apiFetch<PublicUser>(
    `/api/users/${encodeURIComponent(userId)}/addresses`,
    {
      method: "POST",
      body: JSON.stringify(addressPayload),
      ...options,
    },
  );
}

export function deleteAddress(
  userId: string,
  addressId: string,
  options: ApiRequestOptions = {},
): Promise<PublicUser> {
  return apiFetch<PublicUser>(
    `/api/users/${encodeURIComponent(userId)}/addresses/${encodeURIComponent(addressId)}`,
    {
      method: "DELETE",
      ...options,
    },
  );
}

export function getUsers(
  options: ApiRequestOptions = {},
): Promise<PublicUser[]> {
  return apiFetch<PublicUser[]>("/api/users", options);
}

export function updateUserRole(
  userId: string,
  role: "customer" | "admin",
  options: ApiRequestOptions = {},
): Promise<PublicUser> {
  return apiFetch<PublicUser>(
    `/api/users/${encodeURIComponent(userId)}/role`,
    {
      method: "PATCH",
      body: JSON.stringify({ role }),
      ...options,
    },
  );
}

export function deleteUser(
  userId: string,
  options: ApiRequestOptions = {},
): Promise<{ deletedId: string }> {
  return apiFetch<{ deletedId: string }>(
    `/api/users/${encodeURIComponent(userId)}`,
    {
      method: "DELETE",
      ...options,
    },
  );
}

export function adminCreateUser(
  payload: { name: string; email: string; password: string; role?: string },
  options: ApiRequestOptions = {},
): Promise<PublicUser> {
  return apiFetch<PublicUser>("/api/users", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}
