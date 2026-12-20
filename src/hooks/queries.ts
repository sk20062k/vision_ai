import { useMutation, useQuery, useQueryClient, type Query } from "@tanstack/react-query";
import { fetchHealth } from "@/api/health";
import { accidents, chats, events, knowledge, videos } from "@/api/endpoints";
import type { Query as Params } from "@/api/client";
import type { Video } from "@/types/api";
import { useConnection } from "@/store/connection";
import { isWorking } from "@/utils/status";

const changes = new Map<string, { signature: string; since: number }>();

/** Poll every 5 s while something is being processed; every 30 s once nothing has changed for 2 minutes. */
function polling<T>(pick: (data: T) => Video[]) {
  return (query: Query<T, Error, T, readonly unknown[]>) => {
    const data = query.state.data;
    if (!data) return false;
    const found = pick(data);
    if (!found.some(isWorking)) return false;
    const signature = JSON.stringify(found.map((v) => [v.video_id, v.progress, v.stages]));
    const key = query.queryHash;
    const last = changes.get(key);
    if (!last || last.signature !== signature) changes.set(key, { signature, since: Date.now() });
    return Date.now() - changes.get(key)!.since > 120_000 ? 30_000 : 5_000;
  };
}

export const useHealth = () => {
  const url = useConnection((s) => s.baseUrl)!;
  return useQuery({ queryKey: ["health", url], queryFn: ({ signal }) => fetchHealth(url, signal), refetchInterval: 30_000 });
};

export const useKnowledgeList = () =>
  useQuery({ queryKey: ["knowledge"], queryFn: () => knowledge.list({ limit: 100 }) });

export const useKnowledge = (knowledgeId: string, live = false) =>
  useQuery({
    queryKey: ["knowledge", knowledgeId],
    queryFn: () => knowledge.get(knowledgeId),
    refetchInterval: live ? 5000 : false,
  });

export const useKnowledgeVideos = (knowledgeId: string, skip: number, limit: number) =>
  useQuery({
    queryKey: ["knowledge", knowledgeId, "videos", skip, limit],
    queryFn: () => knowledge.videos(knowledgeId, { skip, limit }),
    refetchInterval: polling((d: { total: number; videos: Video[] }) => d.videos),
  });

export const useAllVideos = () =>
  useQuery({ queryKey: ["videos", "all"], queryFn: videos.all, refetchInterval: polling((d: Video[]) => d) });

export const useVideo = (videoId: string | undefined) =>
  useQuery({
    queryKey: ["videos", videoId],
    queryFn: () => videos.get(videoId!),
    enabled: Boolean(videoId),
    refetchInterval: polling((d: Video) => [d]),
  });

export const useSummary = (videoId: string, enabled: boolean) =>
  useQuery({ queryKey: ["videos", videoId, "summary"], queryFn: () => videos.summary(videoId), enabled });
export const useSegments = (videoId: string) =>
  useQuery({ queryKey: ["videos", videoId, "segments"], queryFn: () => videos.segments(videoId) });
export const useTracks = (videoId: string) =>
  useQuery({ queryKey: ["videos", videoId, "tracks"], queryFn: () => videos.tracks(videoId) });

export const useEvents = (params: Params, enabled = true) =>
  useQuery({ queryKey: ["events", params], queryFn: () => events.list(params), enabled });
export const useAccidents = (params: Params, enabled = true) =>
  useQuery({ queryKey: ["accidents", "list", params], queryFn: () => accidents.list(params), enabled });
export const useChats = () => useQuery({ queryKey: ["chats"], queryFn: chats.list });
export const useChat = (chatId: string | undefined) =>
  useQuery({ queryKey: ["chats", chatId], queryFn: () => chats.get(chatId!), enabled: Boolean(chatId) });

/** A mutation that refreshes the listed data when it succeeds. */
export function useAction<Input, Output>(action: (input: Input) => Promise<Output>, invalidate: string[]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => Promise.all(invalidate.map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
}
