import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as requestsApi from "../../api/requestsApi.ts";
import { queryKeys } from "../../lib/queryClient.ts";

export function useBuyerRequestsQuery(
  params: requestsApi.BuyerRequestQueryParams = {},
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: queryKeys.requests.list(params),
    queryFn: ({ signal }) => requestsApi.getBuyerRequests(params, { signal }),
    enabled: options.enabled ?? true,
  });
}

export function useBuyerRequestQuery(requestId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.requests.detail(requestId || ""),
    queryFn: ({ signal }) =>
      requestsApi.getBuyerRequestById(requestId as string, { signal }),
    enabled: Boolean(requestId),
  });
}

export function useRequestMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.requests.all });
  };

  const createRequestMutation = useMutation({
    mutationFn: (payload: requestsApi.CreateBuyerRequestPayload) =>
      requestsApi.createBuyerRequest(payload),
    onSuccess: invalidate,
  });

  const closeRequestMutation = useMutation({
    mutationFn: (requestId: string) => requestsApi.closeBuyerRequest(requestId),
    onSuccess: invalidate,
  });

  const submitQuoteMutation = useMutation({
    mutationFn: (payload: requestsApi.SubmitQuotePayload) =>
      requestsApi.submitSellerQuote(payload),
    onSuccess: invalidate,
  });

  const acceptQuoteMutation = useMutation({
    mutationFn: (quoteId: string) => requestsApi.acceptSellerQuote(quoteId),
    onSuccess: invalidate,
  });

  const markQuotePaidMutation = useMutation({
    mutationFn: ({ quoteId, orderId }: { quoteId: string; orderId?: string }) =>
      requestsApi.markQuotePaid(quoteId, orderId),
    onSuccess: () => {
      invalidate();
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
    },
  });

  return {
    createRequestMutation,
    closeRequestMutation,
    submitQuoteMutation,
    acceptQuoteMutation,
    markQuotePaidMutation,
  };
}
