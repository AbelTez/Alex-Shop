import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as interactionsApi from "../../api/interactionsApi.ts";
import type { CurrencyCode } from "../../types/listing.ts";

export function useListingOffersQuery(listingId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["offers", listingId || ""] as const,
    queryFn: ({ signal }) =>
      interactionsApi.getOffersForListing(listingId || "", { signal }),
    enabled: Boolean(listingId) && enabled,
  });
}

export function useListingBookingsQuery(listingId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["bookings", listingId || ""] as const,
    queryFn: ({ signal }) =>
      interactionsApi.getBookingsForListing(listingId || "", { signal }),
    enabled: Boolean(listingId) && enabled,
  });
}

export function useInteractionMutations(listingId: string) {
  const queryClient = useQueryClient();

  const submitOfferMutation = useMutation({
    mutationFn: (payload: {
      buyerName?: string;
      buyerEmail?: string;
      amount?: number | null;
      currency?: CurrencyCode;
      message?: string;
      type?: "offer" | "inquiry";
    }) => interactionsApi.submitListingOffer(listingId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["offers", listingId] });
    },
  });

  const revealPhoneMutation = useMutation({
    mutationFn: () => interactionsApi.revealListingPhone(listingId),
  });

  const createBookingMutation = useMutation({
    mutationFn: (payload: {
      slot: string;
      serviceArea: string;
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      notes?: string;
    }) => interactionsApi.createServiceBooking(listingId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["bookings", listingId] });
    },
  });

  return {
    submitOfferMutation,
    revealPhoneMutation,
    createBookingMutation,
  };
}
