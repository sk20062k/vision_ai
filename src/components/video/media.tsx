import { Film, Play } from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Link } from "react-router";
import { mediaUrl } from "@/api/client";
import { Badge, Button, Modal } from "@/components/ui";
import type { ReviewStatus, Video } from "@/types/api";
import { cn } from "@/utils/cn";
import { words } from "@/utils/format";
import { currentStage, videoState } from "@/utils/status";

export function Thumb({ path, className, alt = "" }: { path?: string; className?: string; alt?: string }) {
  const [state, setState] = useState<"loading" | "ready" | "none">("loading");
  useEffect(() => setState(path ? "loading" : "none"), [path]);
  const box = cn("shrink-0 overflow-hidden rounded bg-raised", className ?? "h-14 w-24");
  if (!path || state === "none") {
    return <div className={cn(box, "grid place-items-center")} aria-hidden title="No preview"><Film className="size-4 text-muted/70" /></div>;
  }
  return (
    <span className={cn(box, "relative block")}>
      {state === "loading" && <span aria-hidden className="absolute inset-0 animate-shimmer bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,0.06)_50%,transparent_70%)] bg-[length:200%_100%]" />}
      <img
        className={cn("size-full object-cover transition-opacity duration-200", state === "loading" ? "opacity-0" : "opacity-100")}
        src={mediaUrl(path)} alt={alt} loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setState("ready")}
        onError={() => setState("none")}
      />
    </span>
  );
}

export function VideoStatus({ video }: { video: Video }) {
  const state = videoState(video);
  const stage = currentStage(video);
  const analysing = Object.values(video.stages).some((s) => s.status === "queued" || s.status === "running");
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {state === "failed" && <Badge tone="danger">Failed: {video.failed_stages.length} stage(s)</Badge>}
      {video.ready_for_chat && <Badge tone="success">Ready for chat</Badge>}
      {state === "processing" && <Badge tone="info">Processing{stage ? `: ${words(stage)}` : ""}</Badge>}
      {state === "queued" && <Badge>Queued</Badge>}
      {state === "done" && <Badge>Processed</Badge>}
      {video.ready_for_chat && analysing && <Badge tone="info">Analysis still running</Badge>}
      <span className="text-xs tabular-nums text-muted">{video.progress} stages</span>
    </span>
  );
}

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  const tone = { unreviewed: "warning", confirmed: "success", rejected: "neutral" } as const;
  return <Badge tone={tone[status]}>{words(status)}</Badge>;
}

export type PlayerHandle = { seek: (seconds: number, play?: boolean) => void; time: () => number };

/** A video element that copes with slow first playback and links that have expired. */
export const Player = forwardRef<PlayerHandle, {
  path: string; poster?: string; onTime?: (seconds: number) => void; onExpired?: () => void; startAt?: number;
  autoPlay?: boolean; className?: string;
}>(function Player({ path, poster, onTime, onExpired, startAt, autoPlay, className }, ref) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const retried = useRef(false);
  const pending = useRef<number | undefined>(startAt);
  // A new signature is not a new video: only reload when the address itself changes.
  const identity = path.split("?")[0];
  const [source, setSource] = useState(path);
  useEffect(() => { setSource(path); setState("loading"); retried.current = false; }, [identity]); // eslint-disable-line
  useEffect(() => {
    if (state === "failed") { pending.current = video.current?.currentTime; setSource(path); setState("loading"); }
  }, [path]); // eslint-disable-line

  const seek = (seconds: number, play?: boolean) => {
    const element = video.current;
    if (!element) return;
    if (element.readyState >= 1) element.currentTime = seconds;
    else pending.current = seconds;
    if (play) void element.play().catch(() => {});
  };
  useImperativeHandle(ref, () => ({ seek, time: () => video.current?.currentTime ?? 0 }), []);
  useEffect(() => { if (startAt !== undefined) seek(startAt); }, [startAt]); // eslint-disable-line

  return (
    <div className={cn("relative overflow-hidden rounded-md bg-black", className)}>
      <video
        ref={video}
        key={identity}
        src={mediaUrl(source)}
        poster={poster ? mediaUrl(poster) : undefined}
        controls
        autoPlay={autoPlay}
        preload="metadata"
        className="mx-auto max-h-[58vh] w-full"
        onLoadedMetadata={() => {
          setState("ready");
          if (pending.current !== undefined && video.current) video.current.currentTime = pending.current;
          pending.current = undefined;
        }}
        onTimeUpdate={() => onTime?.(video.current?.currentTime ?? 0)}
        onError={() => {
          setState("failed");
          if (!retried.current) { retried.current = true; onExpired?.(); }
        }}
      />
      {state === "loading" && (
        <p className="pointer-events-none absolute inset-x-0 top-2 text-center text-xs text-muted">Preparing playback…</p>
      )}
      {state === "failed" && (
        <div className="absolute inset-0 grid place-items-center bg-black/80 p-4 text-center">
          <div className="space-y-2">
            <p>This video could not be played. The link may have expired.</p>
            {onExpired && <Button size="sm" onClick={() => { retried.current = true; onExpired(); }}>Get a new link</Button>}
          </div>
        </div>
      )}
    </div>
  );
});

export type Clip = { path: string; title: string; videoId?: string; start?: number };

export function ClipDialog({ clip, onClose }: { clip: Clip | null; onClose: () => void }) {
  return (
    <Modal open={Boolean(clip)} onClose={onClose} title={clip?.title ?? "Clip"} wide>
      {clip && (
        <div className="space-y-2">
          <Player path={clip.path} autoPlay />
          {clip.videoId && (
            <Link className="text-primary hover:underline" to={`/videos/${clip.videoId}?t=${clip.start ?? 0}`} onClick={onClose}>
              Open in Video Explorer
            </Link>
          )}
        </div>
      )}
    </Modal>
  );
}

export function PlayButton({ onClick, label = "Play clip" }: { onClick: () => void; label?: string }) {
  return <Button size="sm" onClick={onClick}><Play className="size-3" aria-hidden />{label}</Button>;
}
