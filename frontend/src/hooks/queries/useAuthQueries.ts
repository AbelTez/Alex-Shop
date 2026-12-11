import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as authApi from "../../api/authApi.ts";
import type { PublicUser, UserAddress } from "../../api/authApi.ts";
import { queryKeys } from "../../lib/queryClient.ts";

export function useCurrentUserQuery() {
  return useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: ({ signal }) => authApi.getCurrentUser({ signal }),
  });
}

export function useUsersQuery() {
  return useQuery({
    queryKey: queryKeys.auth.users,
    queryFn: ({ signal }) => authApi.getUsers({ signal }),
  });
}

export function useAuthMutations() {
  const queryClient = useQueryClient();

  const updateMeCache = (nextUser: PublicUser | null) => {
    queryClient.setQueryData(queryKeys.auth.me, nextUser);
    void queryClient.invalidateQueries({ queryKey: queryKeys.auth.users });
  };

  const loginMutation = useMutation({
    mutationFn: (credentials: { email: string; password: string }) =>
      authApi.login(credentials),
    onSuccess: updateMeCache,
  });

  const registerMutation = useMutation({
    mutationFn: (payload: { name: string; email: string; password: string }) =>
      authApi.register(payload),
    onSuccess: updateMeCache,
  });

  const logoutMutation = useMutation({
    mutationFn: () => authApi.logout(),
    onSuccess: () => updateMeCache(null),
  });

  const updateProfileMutation = useMutation({
    mutationFn: ({
      userId,
      updates,
    }: {
      userId: string;
      updates: { name?: string; email?: string };
    }) => authApi.updateProfile(userId, updates),
    onSuccess: updateMeCache,
  });

  const changePasswordMutation = useMutation({
    mutationFn: ({
      userId,
      currentPassword,
      newPassword,
    }: {
      userId: string;
      currentPassword: string;
      newPassword: string;
    }) => authApi.changePassword(userId, currentPassword, newPassword),
  });

  const saveAddressMutation = useMutation({
    mutationFn: ({
      userId,
      addressPayload,
    }: {
      userId: string;
      addressPayload: Partial<UserAddress>;
    }) => authApi.saveAddress(userId, addressPayload),
    onSuccess: updateMeCache,
  });

  const deleteAddressMutation = useMutation({
    mutationFn: ({
      userId,
      addressId,
    }: {
      userId: string;
      addressId: string;
    }) => authApi.deleteAddress(userId, addressId),
    onSuccess: updateMeCache,
  });

  return {
    loginMutation,
    registerMutation,
    logoutMutation,
    updateProfileMutation,
    changePasswordMutation,
    saveAddressMutation,
    deleteAddressMutation,
  };
}
