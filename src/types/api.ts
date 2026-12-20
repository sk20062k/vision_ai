// Generated from video-intelligence-platform/docs/FRONTEND_PROMPT.md, section 8 (and Health, section 6).

export type Health = {
  status: "ok" | "degraded";
  mongo: "ok" | "unreachable";
  qdrant: "ok" | "unreachable";
  embedder: "ok" | "unreachable";
  auth: "open" | "api key";            // this app needs "open"
  text_embeddings: "set" | "not set";  // "set" means configured, NOT that it answers
  rerank: "set" | "not set";
  answer_model: "set" | "not set";
};

export type StageName = "scenes" | "describe" | "text_clips" | "index" | "summarise" | "text_summary"
               | "perceive" | "accidents" | "events";
export type Stage = { status: "queued" | "running" | "done" | "failed"; attempts: number;
               error: string | null; seconds: number | null };

export type Video = {
  video_id: string; filename: string; created_at: string; size_bytes: number; sha256: string;
  camera_id: string | null; recorded_at: string | null;
  media: { container: string; video_codec: string; width: number; height: number; rotation: number;
           r_frame_rate: number | null; avg_frame_rate: number | null; duration: number;
           has_audio: boolean; audio_codec: string | null };
  knowledge_ids?: string[];          // absent if it was never in a Knowledge
  knowledge_only?: boolean;          // true: removing it from its last Knowledge DELETES it
  stages: Partial<Record<StageName, Stage>>;   // a missing stage is not queued yet
  progress: string;                  // "6/9"
  ready_for_chat: boolean;
  failed_stages: StageName[];
  stream_url: string;                // the whole video, seekable
  thumbnail_url: string;
  accident_review?: { windows: number; candidates: number; failed: number; camera_moves: boolean; complete: boolean };
  review_coverage?: { clips: number; reviewed: number; failed: number; skipped_static: number };
};

export type Knowledge = {
  knowledge_id: string; name: string; description: string | null;
  created_at: string; updated_at: string;
  videos: number; videos_ready_for_chat: number;
  warning?: string;                  // show it when present
};

export type Part = { start: number; end: number; clip_url: string; thumbnail_url: string };
export type Summary = {
  video_id: string; filename: string; duration: number; overview: string;
  timeline: (Part & { text: string })[];
  clips: (Part & { description: string })[];
  model: string; prompt_version: string; created_at: string;
  clips_total: number; clips_covered: number; partial: boolean;  // partial: say the summary is incomplete
};

export type Segments = {
  scenes: { start: number; end: number }[] | null;
  segments: { index: number; start: number; end: number; motion: number; description: string | null }[];
};
export type Track = { track_id: number; class_name: string; first_time: number; last_time: number; num_frames: number };

export type Source = {
  n: number; kind: "clip" | "section" | "overview";
  video_id: string; filename: string; camera_id: string | null; recorded_at: string | null;
  start: number; end: number; text: string | null; score: number;
  available: boolean;                // false: the video was deleted; then there are no links and text is null
  clip_url?: string; thumbnail_url?: string;
};
export type ChatSummary = { chat_id: string; title: string | null; knowledge_ids: string[];
                     created_at: string; updated_at: string };
export type ChatMessage =
  | { role: "user"; content: string; at: string }
  | { role: "assistant"; content: string; at: string; sources: Source[]; cited: number[] };
export type Chat = ChatSummary & { messages: ChatMessage[] };
export type ChatReply = {
  answer: string; sources: Source[]; cited: number[]; invalid_citations: number[];
  query_used: string; reranked: boolean; warnings: string[];
};

export type SearchResult = {
  video_id: string; filename: string; camera_id: string | null;
  start: number; end: number; score: number; matched: ("vector" | "text")[];
  similarity?: number;
  description?: string | null;       // level "clip"
  summary?: string | null;           // level "video"
  clip_url: string; thumbnail_url: string;
};

export type Category = "abuse" | "arrest" | "arson" | "assault" | "burglary" | "explosion" | "fighting"
              | "road_accident" | "robbery" | "shooting" | "shoplifting" | "stealing" | "vandalism";
export type ReviewStatus = "unreviewed" | "confirmed" | "rejected";
export type VideoEvent = {
  event_id: string; video_id: string; camera_id: string | null;
  category: Category; start: number; end: number; at: string | null;
  status: ReviewStatus; note: string | null; reviewed_at?: string;
  evidence: { start: number; end: number; description: string }[];
  clip_url: string; thumbnail_url: string;
  model: string; prompt_version: string; created_at: string;
};

export type CollisionType = "vehicle_vehicle" | "vehicle_two_wheeler" | "vehicle_person" | "single_vehicle"
                   | "other" | "unknown";
export type RoadUser = "car" | "truck" | "bus" | "motorcycle" | "bicycle" | "person" | "auto_rickshaw" | "other" | "unknown";
export type YesNo = "yes" | "no" | "unknown";
export type Weather = "clear" | "rain" | "fog" | "snow" | "unknown";
export type Light = "day" | "night" | "dusk_or_dawn" | "unknown";
export type Road = "junction" | "highway" | "city_street" | "parking" | "other" | "unknown";
export type Participant = { type: RoadUser; colour: string; action: string };
export type Fact<T> = { value: T; source: "model" | "tracker" | "person";
                 evidence: { start: number; end: number } | null };  // null when a person entered it
export type AccidentFields = {
  collision_type: Fact<CollisionType>; participants: Fact<Participant[]>;
  person_on_ground: Fact<YesNo>; vehicle_overturned: Fact<YesNo>; smoke_or_fire: Fact<YesNo>;
  weather: Fact<Weather>; light: Fact<Light>; road: Fact<Road>;
  tracked_road_users: Fact<{ track_id: number; type: string }[]>;
};
export type Accident = {
  accident_id: string; video_id: string; filename: string; camera_id: string | null; at: string | null;
  start: number; end: number; impact_time: number;
  title: string; description: string;
  timeline: { before: string; impact: string; after: string } | null;
  fields: AccidentFields;
  found_by: string[]; status: ReviewStatus; edited: boolean; note: string | null; reviewed_at?: string;
  model: string; created_at: string;
  clip_url: string; thumbnail_url: string; report_url: string;   // report_url opens the printable HTML report
};
export type AccidentReport = {
  accident_id: string; title: string; status: ReviewStatus; note: string | null;
  video_id: string; filename: string; camera_id: string | null; recorded_at: string | null;
  impact_time: number; what_the_model_saw: string; fields: AccidentFields;
  timeline: { phase: "before" | "impact" | "after"; text: string | null; clip_url: string }[];
  keyframes: { label: "before" | "impact" | "after"; time: number; url: string }[];
  clip_url: string; annotated_url: string;
  uncertain: string[]; not_claimed: string; found_by: string[]; model: string;
};
