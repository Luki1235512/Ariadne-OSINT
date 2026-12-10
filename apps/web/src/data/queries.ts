import { keepPreviousData, QueryClient, skipToken, useQuery } from "@tanstack/react-query";
import type { EventWindow } from "@ariadne/shared";
import { bboxParam, type Bbox } from "../map/viewport";
import { ApiError, fetchEvents, fetchObjectDetails, fetchSearch } from "./api";

export const MIN_SEARCH_LENGTH = 3;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) =>
          failureCount < 2 && !(error instanceof ApiError && error.status < 500),
      },
    },
  });
}

export function useObjectDetails(id: string | null) {
  return useQuery({
    queryKey: ["object", id],
    queryFn: id === null ? skipToken : ({ signal }) => fetchObjectDetails(id, signal),
  });
}

export function useSearch(query: string) {
  const text = query.trim();
  return useQuery({
    queryKey: ["search", text],
    queryFn:
      text.length < MIN_SEARCH_LENGTH ? skipToken : ({ signal }) => fetchSearch(text, signal),
    placeholderData: keepPreviousData,
  });
}

export function useEventsInView(bbox: Bbox | null, window: EventWindow) {
  return useQuery({
    queryKey: ["events", bbox === null ? null : bboxParam(bbox), window],
    queryFn: bbox === null ? skipToken : ({ signal }) => fetchEvents(bbox, window, signal),
    placeholderData: keepPreviousData,
  });
}
