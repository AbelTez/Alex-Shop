import { createContext, useContext } from "react";
import type { PublicUser, UserAddress } from "../api/authApi.ts";
import type { ApiRequestOptions } from "../api/client.ts";

export interface AuthContextValue {
  user: PublicUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isAuthLoading: boolean;
  login: (credentials: { email: string; password: string }) => Promise<PublicUser>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<PublicUser>;
  logout: () => Promise<{ ok: boolean }>;
  updateProfile: (updates: {
    name?: string;
    email?: string;
  }) => Promise<PublicUser>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<{ ok: boolean }>;
  saveAddress: (addressPayload: Partial<UserAddress>) => Promise<PublicUser>;
  deleteAddress: (addressId: string) => Promise<PublicUser>;
  setDefaultAddress: (addressId: string) => Promise<PublicUser>;
  requestPasswordReset: (
    email: string,
    options?: ApiRequestOptions,
  ) => Promise<{ ok: boolean; message: string }>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
