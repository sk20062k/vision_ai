/** Every backend call the app makes, in one place. Paths and shapes follow the API contract. */
import type {
  Accident,
  AccidentReport,
  Chat,
  ChatReply,
  ChatSummary,
  Knowledge,
  ReviewStatus,
  SearchResult,
  Segments,
  StageName,
  Summary,
  Track,
  Video,
  VideoEvent,
} from "@/types/api";
import { request, type Query } from "./client";

const id = encodeURIComponent;

export const knowledge = {
  list: (query?: Query) => request<{ total: number; knowledge: Knowledge[] }>("/knowledge", { query }),
  get: (knowledgeId: string) => request<Knowledge>(`/knowledge/${id(knowledgeId)}`),
  create: (body: { name: string; description?: string | null }) =>
    request<Knowledge>("/knowledge", { method: "POST", body }),
  update: (knowledgeId: string, body: { name?: string; description?: string | null }) =>
    request<Knowledge>(`/knowledge/${id(knowledgeId)}`, { method: "PATCH", body }),
  remove: (knowledgeId: string) =>
    request<{ deleted: boolean; videos_deleted: number; videos_kept: number }>(`/knowledge/${id(knowledgeId)}`, {
      method: "DELETE",
    }),
  videos: (knowledgeId: string, query?: Query) =>
    request<{ total: number; videos: Video[] }>(`/knowledge/${id(knowledgeId)}/videos`, { query }),
  removeVideo: (knowledgeId: string, videoId: string) =>
    request<{ removed: boolean; video_deleted: boolean }>(`/knowledge/${id(knowledgeId)}/videos/${id(videoId)}`, {
      method: "DELETE",
    }),
};

export const videos = {
  list: (query?: Query) => request<Video[]>("/videos", { query }),
  /** There is no total: page until a page comes back short. */
  all: async () => {
    const found: Video[] = [];
    for (let skip = 0; skip < 5000; skip += 100) {
      const page = await request<Video[]>("/videos", { query: { limit: 100, skip } });
      found.push(...page);
      if (page.length < 100) break;
    }
    return found;
  },
  get: (videoId: string) => request<Video>(`/videos/${id(videoId)}`),
  summary: (videoId: string) => request<Summary>(`/videos/${id(videoId)}/summary`),
  segments: (videoId: string) => request<Segments>(`/videos/${id(videoId)}/segments`),
  tracks: (videoId: string) => request<Track[]>(`/videos/${id(videoId)}/tracks`),
  retry: (videoId: string) => request<{ requeued: number }>(`/videos/${id(videoId)}/retry`, { method: "POST" }),
  rerun: (videoId: string, stage: StageName) =>
    request<{ requeued: StageName[] }>(`/videos/${id(videoId)}/rerun`, { method: "POST", query: { stage } }),
};

export const chats = {
  list: () => request<{ total: number; chats: ChatSummary[] }>("/chats", { query: { limit: 100 } }),
  get: (chatId: string) => request<Chat>(`/chats/${id(chatId)}`),
  create: (body: { knowledge_ids: string[]; title?: string }) =>
    request<ChatSummary>("/chats", { method: "POST", body }),
  update: (chatId: string, body: { knowledge_ids?: string[]; title?: string }) =>
    request<ChatSummary>(`/chats/${id(chatId)}`, { method: "PATCH", body }),
  remove: (chatId: string) => request<{ deleted: boolean }>(`/chats/${id(chatId)}`, { method: "DELETE" }),
  send: (chatId: string, message: string) =>
    request<ChatReply>(`/chats/${id(chatId)}/messages`, { method: "POST", body: { message } }),
};

export type SearchInput = {
  query: string;
  level: "clip" | "video";
  limit?: number;
  video_id?: string;
  camera_id?: string;
  after?: string;
  before?: string;
};
export const search = (body: SearchInput) =>
  request<{ results: SearchResult[] }>("/search", { method: "POST", body });

export const events = {
  list: (query?: Query) =>
    request<{ total: number; offset: number; events: VideoEvent[]; videos_not_fully_reviewed: number }>("/events", {
      query,
    }),
  review: (eventId: string, body: { status: ReviewStatus; note?: string }) =>
    request<VideoEvent>(`/events/${id(eventId)}/review`, { method: "POST", body }),
};

export type AccidentPage = {
  total: number;
  offset: number;
  accidents: Accident[];
  videos_not_fully_checked: number;
  understood_as?: Record<string, unknown>;
  warning?: string | null;
};

export type AccidentCorrection = Partial<{
  status: ReviewStatus;
  note: string;
  impact_time: number;
  collision_type: string;
  participants: { type: string; colour: string; action: string }[];
  person_on_ground: string;
  vehicle_overturned: string;
  smoke_or_fire: string;
  weather: string;
  light: string;
  road: string;
}>;

export const accidents = {
  list: (query?: Query) => request<AccidentPage>("/accidents", { query }),
  ask: (question: string, limit: number, offset: number) =>
    request<AccidentPage>("/accidents/ask", { method: "POST", body: { question, limit, offset } }),
  get: (accidentId: string) => request<Accident>(`/accidents/${id(accidentId)}`),
  update: (accidentId: string, body: AccidentCorrection) =>
    request<Accident>(`/accidents/${id(accidentId)}`, { method: "PATCH", body }),
  report: (accidentId: string) => request<AccidentReport>(`/accidents/${id(accidentId)}/report`),
};

export type AgentReply = {
  chat_id: string;
  model: string;
  answer: string;
  looked_up: boolean;
  citations: { video_id: string; start: number; end: number }[];
  unverified_citations: { video_id: string; start: number; end: number }[];
};
export const agent = {
  ask: (message: string, chatId?: string) =>
    request<AgentReply>("/chat", { method: "POST", body: { message, chat_id: chatId } }),
};
