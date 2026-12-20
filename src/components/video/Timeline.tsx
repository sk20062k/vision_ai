import type { KeyboardEvent, MouseEvent } from "react";
import { clock } from "@/utils/format";

export type Marker = { start: number; end: number; label: string };

function Lane({ label, items, duration, color, onSeek }: {
  label: string; items: Marker[]; duration: number; color: string; onSeek: (s: number) => void;
}) {
  if (!items.length) return null;
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-[10px] uppercase tracking-wide text-muted">{label}</span>
      <div className="relative h-2.5 flex-1 rounded-sm bg-raised">
        {items.map((m, i) => (
          <button key={i} type="button" title={`${m.label} (${clock(m.start)})`} aria-label={`${m.label} at ${clock(m.start)}`}
            onClick={() => onSeek(m.start)} className={`absolute top-0 h-full cursor-pointer rounded-sm border-l border-bg ${color}`}
            style={{ left: `${(m.start / duration) * 100}%`, width: `${Math.max(0.6, ((m.end - m.start) / duration) * 100)}%` }} />
        ))}
      </div>
    </div>
  );
}

export function Timeline({ duration, time, onSeek, scenes, segments, events, accidents }: {
  duration: number; time: number; onSeek: (s: number) => void;
  scenes: number[]; segments: Marker[]; events: Marker[]; accidents: Marker[];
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
  return (
    <div className="space-y-1">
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
      <Lane label="Clips" items={segments} duration={duration} color="bg-secondary/40 hover:bg-secondary/70" onSeek={onSeek} />
      <Lane label="Events" items={events} duration={duration} color="bg-danger/70 hover:bg-danger" onSeek={onSeek} />
      <Lane label="Accidents" items={accidents} duration={duration} color="bg-warning/70 hover:bg-warning" onSeek={onSeek} />
    </div>
  );
}
