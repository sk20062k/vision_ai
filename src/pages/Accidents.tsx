import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { accidents as api } from "@/api/endpoints";
import { Banner, Button, Card, Empty, ErrorState, Field, Input, Loading, PageHeader, Pager, Select } from "@/components/ui";
import { ReviewBadge, Thumb } from "@/components/video/media";
import { useAllVideos } from "@/hooks/queries";
import { dateTime, range, withZone, words } from "@/utils/format";

export const COLLISIONS = ["vehicle_vehicle", "vehicle_two_wheeler", "vehicle_person", "single_vehicle", "other", "unknown"];
export const ROAD_USERS = ["car", "truck", "bus", "motorcycle", "bicycle", "person", "auto_rickshaw", "other", "unknown"];
export const ACCIDENT_WARNING = "A lead for human review, not a finding. On test footage about half of accidents were missed and most reports were false alarms.";
const PAGE = 24;
const EMPTY = { video_id: "", collision_type: "", road_user: "", camera_id: "", after: "", before: "", status: "" };

export function Accidents() {
  const videos = useAllVideos();
  const [filters, setFilters] = useState(EMPTY);
  const [draft, setDraft] = useState("");
  const [question, setQuestion] = useState("");
  const [offset, setOffset] = useState(0);
  const set = (values: Partial<typeof filters>) => { setFilters((f) => ({ ...f, ...values })); setOffset(0); };
  const result = useQuery({
    queryKey: ["accidents", "list", question, filters, offset],
    queryFn: () => question
      ? api.ask(question, PAGE, offset)
      : api.list({ ...filters, after: withZone(filters.after), before: withZone(filters.before), limit: PAGE, offset }),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); setOffset(0); setQuestion(draft.trim()); };
  const data = result.data;
  const understood = Object.entries(data?.understood_as ?? {});

  return (
    <>
      <PageHeader title="Accidents" description="Possible road accidents found in your videos." />
      <div className="mb-3"><Banner>{ACCIDENT_WARNING}</Banner></div>
      <Card className="mb-3 space-y-3 p-3">
        <form onSubmit={submit} className="flex gap-2">
          <Input aria-label="Ask about accidents" maxLength={500} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Find accidents involving a motorcycle on gate-1" />
          <Button type="submit" variant="primary" busy={result.isFetching && Boolean(question)}><Search className="size-3.5" aria-hidden />Ask</Button>
          {question && <Button onClick={() => { setQuestion(""); setDraft(""); setOffset(0); }}><X className="size-3.5" aria-hidden />Clear question</Button>}
        </form>
        {question ? (
          <p className="text-xs text-muted">Understood as: {understood.length
            ? understood.map(([k, v]) => <span key={k} className="mr-1 rounded border border-line px-1.5 text-text">{words(k)}: {String(v)}</span>)
            : "all accidents"}. Clear the question to use the filters.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-4 xl:grid-cols-7">
            <Field label="Video">{(id) => <Select id={id} value={filters.video_id} onChange={(e) => set({ video_id: e.target.value })}><option value="">Any</option>{videos.data?.map((v) => <option key={v.video_id} value={v.video_id}>{v.filename}</option>)}</Select>}</Field>
            <Field label="Collision">{(id) => <Select id={id} value={filters.collision_type} onChange={(e) => set({ collision_type: e.target.value })}><option value="">Any</option>{COLLISIONS.map((c) => <option key={c} value={c}>{words(c)}</option>)}</Select>}</Field>
            <Field label="Road user">{(id) => <Select id={id} value={filters.road_user} onChange={(e) => set({ road_user: e.target.value })}><option value="">Any</option>{ROAD_USERS.map((c) => <option key={c} value={c}>{words(c)}</option>)}</Select>}</Field>
            <Field label="Camera ID">{(id) => <Input id={id} value={filters.camera_id} onChange={(e) => set({ camera_id: e.target.value })} />}</Field>
            <Field label="Recorded after">{(id) => <Input id={id} type="datetime-local" value={filters.after} onChange={(e) => set({ after: e.target.value })} />}</Field>
            <Field label="Recorded before">{(id) => <Input id={id} type="datetime-local" value={filters.before} onChange={(e) => set({ before: e.target.value })} />}</Field>
            <Field label="Status">{(id) => <Select id={id} value={filters.status} onChange={(e) => set({ status: e.target.value })}><option value="">All but rejected</option><option value="unreviewed">Unreviewed</option><option value="confirmed">Confirmed</option><option value="rejected">Rejected</option></Select>}</Field>
          </div>
        )}
      </Card>
      {result.isLoading ? <Loading /> : result.isError ? <ErrorState error={result.error} retry={result.refetch} /> : (
        <>
          {data!.warning && <div className="mb-2"><Banner>{data!.warning}</Banner></div>}
          {data!.videos_not_fully_checked > 0 && <div className="mb-2"><Banner>{data!.videos_not_fully_checked} video(s) are not fully checked, so these results may be incomplete.</Banner></div>}
          <p className="mb-2 text-muted">{data!.total} match(es)</p>
          {!data!.accidents.length ? <Empty title="No accidents listed">This does not prove that none happened.</Empty> : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data!.accidents.map((a) => (
                <Link key={a.accident_id} to={`/accidents/${a.accident_id}`} className="rounded-lg border border-line bg-card p-2 hover:border-muted/50">
                  <Thumb path={a.thumbnail_url} className="h-40 w-full" />
                  <div className="mt-2 space-y-1">
                    <p className="font-medium">{a.title}</p>
                    <p className="text-xs text-muted">{a.at ? dateTime(a.at) : range(a.start, a.end)} · {a.filename}{a.camera_id ? ` · ${a.camera_id}` : ""}</p>
                    <p className="line-clamp-2 text-xs">{a.description}</p>
                    <ReviewBadge status={a.status} />
                  </div>
                </Link>))}
            </div>)}
          <Pager offset={offset} limit={PAGE} total={data!.total} onChange={setOffset} />
        </>)}
    </>
  );
}
