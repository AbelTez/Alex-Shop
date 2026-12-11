import { useCallback, useMemo, type ReactNode } from "react";
import * as authApi from "../api/authApi.ts";
import type { PublicUser, UserAddress } from "../api/authApi.ts";
import {
  useAuthMutations,
  useCurrentUserQuery,
} from "../hooks/queries/useAuthQueries.ts";
import { AuthContext } from "./authContext.ts";

/**
 * Provides authentication session state and profile/address mutations backed by TanStack Query + MSW.
 * Note: client-side `user.role === "admin"` is a UI convenience only until real backend RBAC is connected.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const meQuery = useCurrentUserQuery();
  const {
    loginMutation,
    registerMutation,
    logoutMutation,
    updateProfileMutation,
    changePasswordMutation,
    saveAddressMutation,
    deleteAddressMutation,
  } = useAuthMutations();

  const user: PublicUser | null = meQuery.data ?? null;
  const userId = user?._id;

  const login = useCallback(
    (credentials: { email: string; password: string }) =>
      loginMutation.mutateAsync(credentials),
    [loginMutation],
  );

  const register = useCallback(
    (payload: { name: string; email: string; password: string }) =>
      registerMutation.mutateAsync(payload),
    [registerMutation],
  );

  const logout = useCallback(
    () => logoutMutation.mutateAsync(),
    [logoutMutation],
  );

  const updateProfile = useCallback(
    (updates: { name?: string; email?: string }) => {
      if (!userId) return Promise.reject(new Error("Not authenticated"));
      return updateProfileMutation.mutateAsync({ userId, updates });
    },
    [userId, updateProfileMutation],
  );

  const changePassword = useCallback(
    (currentPassword: string, newPassword: string) => {
      if (!userId) return Promise.reject(new Error("Not authenticated"));
      return changePasswordMutation.mutateAsync({
        userId,
        currentPassword,
        newPassword,
      });
    },
    [userId, changePasswordMutation],
  );

  const saveAddress = useCallback(
    (addressPayload: Partial<UserAddress>) => {
      if (!userId) return Promise.reject(new Error("Not authenticated"));
      return saveAddressMutation.mutateAsync({ userId, addressPayload });
    },
    [userId, saveAddressMutation],
  );

  const deleteAddress = useCallback(
    (addressId: string) => {
      if (!userId) return Promise.reject(new Error("Not authenticated"));
      return deleteAddressMutation.mutateAsync({ userId, addressId });
    },
    [userId, deleteAddressMutation],
  );

  const setDefaultAddress = useCallback(
    (addressId: string) => {
      if (!user?._id) return Promise.reject(new Error("Not authenticated"));
      const target = (user.addresses || []).find(
        (addr) => addr._id === addressId,
      );
      if (!target) return Promise.resolve(user);
      return saveAddressMutation.mutateAsync({
        userId: user._id,
        addressPayload: { ...target, isDefault: true },
      });
    },
    [user, saveAddressMutation],
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === "admin",
      isAuthLoading: meQuery.isPending,
      login,
      register,
      logout,
      updateProfile,
      changePassword,
      saveAddress,
      deleteAddress,
      setDefaultAddress,
      requestPasswordReset: authApi.requestPasswordReset,
    }),
    [
      user,
      meQuery.isPending,
      login,
      register,
      logout,
      updateProfile,
      changePassword,
      saveAddress,
      deleteAddress,
      setDefaultAddress,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
