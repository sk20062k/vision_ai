import type { StageName, Video } from "@/types/api";

/** The order the server runs them, grouped as people would think of them. */
export const STAGE_GROUPS: { label: string; stages: StageName[] }[] = [
  { label: "Scenes and descriptions", stages: ["scenes", "describe"] },
  { label: "Search indexing", stages: ["text_clips", "index"] },
  { label: "Video summary", stages: ["summarise", "text_summary"] },
  { label: "Tracking, accidents, incidents", stages: ["perceive", "accidents", "events"] },
];
export const STAGES: StageName[] = STAGE_GROUPS.flatMap((group) => group.stages);

/** What else runs again when a stage is rerun. */
export const RERUN_ALSO: Partial<Record<StageName, StageName[]>> = {
  scenes: ["describe", "text_clips", "summarise", "text_summary", "events"],
  describe: ["text_clips", "summarise", "text_summary", "events"],
  summarise: ["text_summary"],
  index: ["accidents"],
  perceive: ["accidents"],
};

export type VideoState = "failed" | "ready" | "processing" | "queued" | "done";

type Staged = Pick<Video, "stages" | "failed_stages" | "ready_for_chat">;

export const isWorking = (video: Staged) =>
  Object.values(video.stages).some((stage) => stage.status === "queued" || stage.status === "running");

/** Ready means the server says so — never merely that the upload finished. */
export function videoState(video: Staged): VideoState {
  if (video.failed_stages.length) return "failed";
  if (video.ready_for_chat) return "ready";
  const stages = Object.values(video.stages);
  if (stages.some((stage) => stage.status === "running")) return "processing";
  if (stages.length && stages.every((stage) => stage.status === "done")) return "done";
  return "queued";
}

export function currentStage(video: Staged): StageName | null {
  return STAGES.find((name) => video.stages[name]?.status === "running") ?? null;
}
