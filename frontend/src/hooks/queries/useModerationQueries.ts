import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as moderationApi from "../../api/moderationApi.ts";
import { queryKeys } from "../../lib/queryClient.ts";

export function useModerationQueueQuery() {
  return useQuery({
    queryKey: queryKeys.moderation.queue,
    queryFn: ({ signal }) => moderationApi.getModerationQueue({ signal }),
  });
}

export function useModerationMutations() {
  const queryClient = useQueryClient();

  const bulkModerateMutation = useMutation({
    mutationFn: (
      payload: Parameters<typeof moderationApi.bulkModerateListings>[0],
    ) => moderationApi.bulkModerateListings(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.moderation.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.listings.all });
      void queryClient.invalidateQueries({ queryKey: ["sellers"] });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.monetization.all,
      });
    },
  });

  const reportListingMutation = useMutation({
    mutationFn: (
      payload: Parameters<typeof moderationApi.reportListing>[0],
    ) => moderationApi.reportListing(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.moderation.all });
    },
  });

  const resolveReportMutation = useMutation({
    mutationFn: ({
      reportId,
      ...rest
    }: {
      reportId: string;
    } & Parameters<typeof moderationApi.resolveListingReport>[1]) =>
      moderationApi.resolveListingReport(reportId, rest),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.moderation.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.listings.all });
    },
  });

  return { bulkModerateMutation, reportListingMutation, resolveReportMutation };
}
