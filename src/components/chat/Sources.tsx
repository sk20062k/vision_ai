import { Link } from "react-router";
import { Badge } from "@/components/ui";
import { PlayButton, Thumb, type Clip } from "@/components/video/media";
import type { Source } from "@/types/api";
import { cn } from "@/utils/cn";
import { splitCitations } from "@/utils/citations";
import { range, words } from "@/utils/format";

export const clipOf = (source: Source): Clip | null =>
  source.available && source.clip_url
    ? { path: source.clip_url, title: `[${source.n}] ${source.filename} · ${range(source.start, source.end)}`, videoId: source.video_id, start: source.start }
    : null;

export function Answer({ text, sources, invalid, onCite }: {
  text: string; sources: Source[]; invalid?: number[]; onCite: (source: Source) => void;
}) {
  const known = new Map(sources.map((s) => [s.n, s]));
  return (
    <p className="whitespace-pre-wrap leading-6">
      {splitCitations(text).map((part, i) => {
        if ("text" in part) return <span key={i}>{part.text}</span>;
        const source = known.get(part.cite);
        if (!source || invalid?.includes(part.cite)) {
          return <span key={i} title="No such source" className="mx-0.5 text-xs text-danger line-through">[{part.cite}]</span>;
        }
        return (
          <button key={i} type="button" onClick={() => onCite(source)} aria-label={`Source ${part.cite}: ${source.filename}`}
            className="mx-0.5 cursor-pointer rounded border border-primary/50 px-1 text-[11px] font-semibold text-primary hover:bg-primary/15">
            {part.cite}
          </button>
        );
      })}
    </p>
  );
}

export function SourceCard({ source, active, onPlay }: { source: Source; active: boolean; onPlay: () => void }) {
  return (
    <article id={`source-${source.n}`} className={cn("rounded-md border p-2", active ? "border-primary bg-primary/5" : "border-line")}>
      <div className="flex gap-2">
        <Thumb path={source.thumbnail_url} className="h-12 w-20" />
        <div className="min-w-0">
          <p className="truncate text-xs font-medium">[{source.n}] {source.filename}</p>
          <p className="text-[11px] text-muted">{range(source.start, source.end)}{source.camera_id ? ` · ${source.camera_id}` : ""}</p>
          <Badge>{source.kind === "clip" ? "Clip" : source.kind === "overview" ? "Video summary" : words(source.kind)}</Badge>
        </div>
      </div>
      {source.available ? (
        <>
          <p className="mt-1 line-clamp-4 text-xs text-muted">{source.text}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <PlayButton onClick={onPlay} />
            <Link className="text-xs text-primary hover:underline" to={`/videos/${source.video_id}?t=${source.start}`}>Open in explorer</Link>
          </div>
        </>
      ) : <p className="mt-1 text-xs text-warning">This video was deleted.</p>}
    </article>
  );
}
