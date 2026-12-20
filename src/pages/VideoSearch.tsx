import { useMutation } from "@tanstack/react-query";
import { Search as SearchIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { search, type SearchInput } from "@/api/endpoints";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, Loading, PageHeader, Select } from "@/components/ui";
import { ClipDialog, PlayButton, Thumb, type Clip } from "@/components/video/media";
import { useAllVideos } from "@/hooks/queries";
import { range, withZone } from "@/utils/format";

export function VideoSearch() {
  const videos = useAllVideos();
  const [form, setForm] = useState({ query: "", level: "clip" as "clip" | "video", video_id: "", camera_id: "", after: "", before: "", limit: 10 });
  const [clip, setClip] = useState<Clip | null>(null);
  const run = useMutation({ mutationFn: (input: SearchInput) => search(input) });
  const set = (values: Partial<typeof form>) => setForm((f) => ({ ...f, ...values }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.query.trim()) return;
    run.mutate({
      query: form.query, level: form.level, limit: form.limit, video_id: form.video_id || undefined,
      camera_id: form.camera_id || undefined, after: withZone(form.after) || undefined, before: withZone(form.before) || undefined,
    });
  };
  const cameras = [...new Set((videos.data ?? []).map((v) => v.camera_id).filter(Boolean))] as string[];

  return (
    <>
      <PageHeader title="Video Search" description="Lists the moments that look most like your words. It writes no answer — for that use Knowledge Chat." />
      <Card className="mb-3 p-3">
        <form onSubmit={submit} className="space-y-3">
          <div className="flex gap-2">
            <Input aria-label="Search query" value={form.query} maxLength={500} placeholder="A red truck at the junction" onChange={(e) => set({ query: e.target.value })} />
            <Button type="submit" variant="primary" busy={run.isPending} disabled={!form.query.trim()}><SearchIcon className="size-3.5" aria-hidden />Search</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <Field label="Level">{(id) => <Select id={id} value={form.level} onChange={(e) => set({ level: e.target.value as "clip" | "video" })}><option value="clip">Clips</option><option value="video">Whole videos</option></Select>}</Field>
            <Field label="Video">{(id) => <Select id={id} value={form.video_id} onChange={(e) => set({ video_id: e.target.value })}><option value="">Any</option>{videos.data?.map((v) => <option key={v.video_id} value={v.video_id}>{v.filename}</option>)}</Select>}</Field>
            <Field label="Camera ID">{(id) => <><Input id={id} list="cameras" value={form.camera_id} onChange={(e) => set({ camera_id: e.target.value })} /><datalist id="cameras">{cameras.map((c) => <option key={c} value={c} />)}</datalist></>}</Field>
            <Field label="Recorded after">{(id) => <Input id={id} type="datetime-local" value={form.after} onChange={(e) => set({ after: e.target.value })} />}</Field>
            <Field label="Recorded before">{(id) => <Input id={id} type="datetime-local" value={form.before} onChange={(e) => set({ before: e.target.value })} />}</Field>
            <Field label="Results">{(id) => <Select id={id} value={form.limit} onChange={(e) => set({ limit: Number(e.target.value) })}>{[5, 10, 20, 50].map((n) => <option key={n}>{n}</option>)}</Select>}</Field>
          </div>
        </form>
      </Card>

      {run.isPending ? <Loading /> : run.isError ? <ErrorState error={run.error} />
        : !run.data ? <Empty title="Search your footage">Describe what you are looking for.</Empty>
        : !run.data.results.length ? <Empty title="No results">Nothing has been indexed that matches these filters.</Empty>
        : <>
            <p className="mb-2 text-warning">Nearest matches — they may not show what you asked. Check the clip.</p>
            <ul className="space-y-2">
              {run.data.results.map((r, i) => (
                <li key={i}><Card className="flex gap-3 p-2">
                  <Thumb path={r.thumbnail_url} className="h-20 w-36" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{r.filename} <span className="font-normal text-muted">· {range(r.start, r.end)}{r.camera_id ? ` · ${r.camera_id}` : ""}</span></p>
                    <p className="line-clamp-2 text-muted">{r.description ?? r.summary ?? "No description yet"}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {r.matched.map((m) => <Badge key={m}>Matched by {m === "vector" ? "meaning" : "words"}</Badge>)}
                      <PlayButton onClick={() => setClip({ path: r.clip_url, title: `${r.filename} · ${range(r.start, r.end)}`, videoId: r.video_id, start: r.start })} />
                      <Link className="text-xs text-primary hover:underline" to={`/videos/${r.video_id}?t=${r.start}`}>Open in explorer</Link>
                    </div>
                  </div>
                </Card></li>))}
            </ul>
          </>}
      <ClipDialog clip={clip} onClose={() => setClip(null)} />
    </>
  );
}
