import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as authApi from "../api/authApi";
import { API_STORAGE_KEYS, STORAGE_SYNC_EVENT } from "../api/mockClient";
import { AuthContext } from "./authContext";

/**
 * Provides authentication session state and profile/address actions backed by authApi.
 * Note: client-side `user.role === "admin"` is a UI convenience only until real backend
 * token/RBAC verification is connected.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const isMountedRef = useRef(true);

  const syncSession = useCallback((options = {}) => {
    return authApi
      .getCurrentUser(options)
      .then((sessionUser) => {
        if (!isMountedRef.current) return;
        setUser(sessionUser);
        setIsAuthLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError" || !isMountedRef.current) return;
        setUser(null);
        setIsAuthLoading(false);
      });
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const controller = new AbortController();

    void syncSession({ delayMs: 50, signal: controller.signal });

    const handleStorage = (event) => {
      if (event.key === API_STORAGE_KEYS.AUTH_SESSION) {
        void syncSession({ delayMs: 0 });
      }
    };

    const handleInTabSync = (event) => {
      if (event.detail?.key === API_STORAGE_KEYS.AUTH_SESSION) {
        void syncSession({ delayMs: 0 });
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(STORAGE_SYNC_EVENT, handleInTabSync);

    return () => {
      isMountedRef.current = false;
      controller.abort();
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(STORAGE_SYNC_EVENT, handleInTabSync);
    };
  }, [syncSession]);

  const login = useCallback(async (credentials) => {
    const signedInUser = await authApi.login(credentials);
    if (isMountedRef.current) {
      setUser(signedInUser);
    }
    return signedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    const newUser = await authApi.register(payload);
    if (isMountedRef.current) {
      setUser(newUser);
    }
    return newUser;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    if (isMountedRef.current) {
      setUser(null);
    }
  }, []);

  const userId = user?._id;

  const updateProfile = useCallback(
    async (updates) => {
      if (!userId) throw new Error("Not authenticated");
      const updated = await authApi.updateProfile(userId, updates);
      if (isMountedRef.current) {
        setUser(updated);
      }
      return updated;
    },
    [userId],
  );

  const changePassword = useCallback(
    async (currentPassword, newPassword) => {
      if (!userId) throw new Error("Not authenticated");
      return authApi.changePassword(userId, currentPassword, newPassword);
    },
    [userId],
  );

  const saveAddress = useCallback(
    async (addressPayload) => {
      if (!userId) throw new Error("Not authenticated");
      const updated = await authApi.saveAddress(userId, addressPayload);
      if (isMountedRef.current) {
        setUser(updated);
      }
      return updated;
    },
    [userId],
  );

  const deleteAddress = useCallback(
    async (addressId) => {
      if (!userId) throw new Error("Not authenticated");
      const updated = await authApi.deleteAddress(userId, addressId);
      if (isMountedRef.current) {
        setUser(updated);
      }
      return updated;
    },
    [userId],
  );

  const setDefaultAddress = useCallback(
    async (addressId) => {
      if (!user?._id) throw new Error("Not authenticated");
      const target = (user.addresses || []).find(
        (addr) => addr._id === addressId,
      );
      if (!target) return user;
      const updated = await authApi.saveAddress(user._id, {
        ...target,
        isDefault: true,
      });
      if (isMountedRef.current) {
        setUser(updated);
      }
      return updated;
    },
    [user],
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === "admin",
      isAuthLoading,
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
      isAuthLoading,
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
