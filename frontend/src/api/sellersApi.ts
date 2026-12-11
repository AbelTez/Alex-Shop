import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type {
  PublicStorefrontData,
  SellerAccountType,
  SellerDashboardSnapshot,
  SellerPayoutMethod,
  SellerProfile,
  SellerVerificationStatus,
} from "../types/seller.ts";

export function getSellers(
  status?: SellerVerificationStatus,
  options: ApiRequestOptions = {},
): Promise<SellerProfile[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiFetch<SellerProfile[]>(`/api/sellers${qs}`, options);
}

export function getSellerByUserId(
  userId: string,
  options: ApiRequestOptions = {},
): Promise<SellerProfile | null> {
  return apiFetch<SellerProfile | null>(
    `/api/sellers/by-user/${encodeURIComponent(userId)}`,
    options,
  );
}

export function getPublicStorefront(
  slug: string,
  options: ApiRequestOptions = {},
): Promise<PublicStorefrontData> {
  return apiFetch<PublicStorefrontData>(
    `/api/sellers/${encodeURIComponent(slug)}`,
    options,
  );
}

export function getSellerDashboard(
  idOrSlug: string,
  options: ApiRequestOptions = {},
): Promise<SellerDashboardSnapshot> {
  return apiFetch<SellerDashboardSnapshot>(
    `/api/sellers/${encodeURIComponent(idOrSlug)}/dashboard`,
    options,
  );
}

export function applyAsSeller(
  payload: {
    userId: string;
    ownerName: string;
    storeName: string;
    accountType: SellerAccountType;
    businessTin?: string;
    bio: string;
    tagline?: string;
    coverImageUrl?: string;
    city: string;
    phone: string;
    payoutMethod: SellerPayoutMethod;
    submitForReview?: boolean;
  },
  options: ApiRequestOptions = {},
): Promise<SellerProfile> {
  return apiFetch<SellerProfile>("/api/sellers/apply", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}

export function updateSellerVerification(
  sellerId: string,
  status: SellerVerificationStatus,
  reason?: string,
  options: ApiRequestOptions = {},
): Promise<SellerProfile> {
  return apiFetch<SellerProfile>(
    `/api/sellers/${encodeURIComponent(sellerId)}/verification`,
    {
      method: "PATCH",
      body: JSON.stringify({ status, reason }),
      ...options,
    },
  );
}

export function updateSubOrderStatus(
  orderId: string,
  subOrderId: string,
  status: string,
  options: ApiRequestOptions = {},
) {
  return apiFetch(
    `/api/orders/${encodeURIComponent(orderId)}/sub-orders/${encodeURIComponent(subOrderId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
      ...options,
    },
  );
}
