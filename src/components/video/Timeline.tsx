import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { clock } from "@/utils/format";

export type Marker = { start: number; end: number; label: string };
export type LaneKey = "segments" | "events" | "accidents";
export const LANE_COLORS: Record<LaneKey, string> = {
  segments: "bg-secondary/45 hover:bg-secondary",
  events: "bg-danger/70 hover:bg-danger",
  accidents: "bg-warning/80 hover:bg-warning",
};

function Lane({ label, items, duration, color, onSeek, active }: {
  label: string; items: Marker[]; duration: number; color: string;
  onSeek: (s: number) => void; active: (m: Marker) => boolean;
}) {
  const [hover, setHover] = useState<{ x: number; label: string; at: string } | null>(null);
  if (!items.length) return null;
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-xs text-muted">{label}</span>
      <div className="relative h-4 flex-1 rounded-sm bg-raised">
        {items.map((m, i) => (
          <button key={i} type="button" aria-label={`${m.label} at ${clock(m.start)}`}
            onClick={() => onSeek(m.start)}
            onMouseEnter={(e) => {
              const box = e.currentTarget.parentElement!.getBoundingClientRect();
              setHover({ x: e.currentTarget.offsetLeft + e.currentTarget.offsetWidth / 2, label: m.label, at: clock(m.start) });
              void box;
            }}
            onMouseLeave={() => setHover(null)}
            className={`absolute inset-y-0 cursor-pointer rounded-sm border-l border-bg transition-colors duration-150 ${color} ${active(m) ? "ring-2 ring-primary" : ""}`}
            style={{ left: `${(m.start / duration) * 100}%`, width: `${Math.max(0.8, ((m.end - m.start) / duration) * 100)}%` }} />
        ))}
        {hover && (
          <span aria-hidden className="pointer-events-none absolute -top-8 z-10 -translate-x-1/2 whitespace-nowrap rounded border border-line bg-raised px-1.5 py-0.5 text-xs text-text shadow-lg"
            style={{ left: `${Math.min(90, Math.max(10, (hover.x / 600) * 100))}%` }}>
            {hover.label} · {hover.at}
          </span>
        )}
      </div>
    </div>
  );
}

export function Timeline({ duration, time, onSeek, scenes, segments, events, accidents, current }: {
  duration: number; time: number; onSeek: (s: number) => void;
  scenes: number[]; segments: Marker[]; events: Marker[]; accidents: Marker[];
  current?: { segments?: Marker; events?: Marker; accidents?: Marker };
}) {
  const at = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onSeek(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * duration);
  };
  const keys = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 30 : 5;
    if (event.key === "ArrowRight") onSeek(Math.min(duration, time + step));
    else if (event.key === "ArrowLeft") onSeek(Math.max(0, time - step));
    else return;
    event.preventDefault();
  };
  const lanes = [
    { key: "segments" as const, label: "Clips", items: segments },
    { key: "events" as const, label: "Events", items: events },
    { key: "accidents" as const, label: "Accidents", items: accidents },
  ].filter((lane) => lane.items.length);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <span className="w-16 shrink-0 text-xs tabular-nums text-muted">{clock(time)}</span>
        <div role="slider" tabIndex={0} aria-label="Timeline" aria-valuemin={0} aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(time)} aria-valuetext={clock(time)} onClick={at} onKeyDown={keys}
          className="relative h-5 flex-1 cursor-pointer rounded bg-raised">
          {scenes.map((s) => <span key={s} title="Scene change" className="absolute top-0 h-full w-px bg-muted/50" style={{ left: `${(s / duration) * 100}%` }} />)}
          <span className="absolute left-0 top-0 h-full rounded-l bg-primary/25" style={{ width: `${(time / duration) * 100}%` }} />
          <span className="absolute -top-0.5 h-6 w-0.5 bg-primary" style={{ left: `${(time / duration) * 100}%` }} />
        </div>
        <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted">{clock(duration)}</span>
      </div>
      {lanes.map((lane) => (
        <Lane key={lane.key} label={lane.label} items={lane.items} duration={duration}
          color={LANE_COLORS[lane.key]} onSeek={onSeek} active={(m) => current?.[lane.key] === m} />
      ))}
      <p className="flex flex-wrap gap-3 px-[4.5rem] pt-0.5 text-xs text-muted max-lg:px-0">
        <span className="inline-flex items-center gap-1"><span aria-hidden className="size-2 rounded-sm bg-secondary/70" />Clips</span>
        <span className="inline-flex items-center gap-1"><span aria-hidden className="size-2 rounded-sm bg-danger/80" />Possible incidents</span>
        <span className="inline-flex items-center gap-1"><span aria-hidden className="size-2 rounded-sm bg-warning/90" />Possible accidents</span>
      </p>
    </div>
  );
}
