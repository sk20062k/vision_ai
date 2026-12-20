import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { agent, events as api } from "@/api/endpoints";
import { Banner, Button, Card, Empty, ErrorState, Field, Input, Loading, PageHeader, Pager, Select, Textarea } from "@/components/ui";
import { ClipDialog, Player, ReviewBadge, Thumb, type Clip } from "@/components/video/media";
import { useAction, useAllVideos, useEvents } from "@/hooks/queries";
import type { Category, ReviewStatus, VideoEvent } from "@/types/api";
import { dateTime, range, withZone, words } from "@/utils/format";

const CATEGORIES: Category[] = ["abuse", "arrest", "arson", "assault", "burglary", "explosion", "fighting", "road_accident", "robbery", "shooting", "shoplifting", "stealing", "vandalism"];
const PAGE = 25;
const WARNING = "Experimental: on test footage this missed more than half of incidents and often named the wrong category. Do not use it for alerting.";

function Detail({ eventId }: { eventId: string }) {
  const [search] = useSearchParams();
  const videoId = search.get("video") ?? undefined;
  // There is no GET /events/{id}: find it in the list.
  const list = useQuery({ queryKey: ["events", "detail", videoId], queryFn: () => api.list({ video_id: videoId, limit: 500 }) });
  const event = list.data?.events.find((e) => e.event_id === eventId);
  const [note, setNote] = useState("");
  useEffect(() => setNote(event?.note ?? ""), [event?.event_id, event?.note]);
  const review = useAction((status: ReviewStatus) => api.review(eventId, { status, note }), ["events"]);

  if (list.isLoading) return <Loading rows={4} />;
  if (list.isError) return <ErrorState error={list.error} retry={list.refetch} />;
  if (!event) return <Empty title="Event not found"><Link className="text-primary" to="/events">Back to events</Link></Empty>;
  return (
    <div className="grid items-start gap-3 xl:grid-cols-[1fr_24rem]">
      <div className="space-y-2">
        <Player path={event.clip_url} poster={event.thumbnail_url} onExpired={() => void list.refetch()} />
        <Link className="text-xs text-primary hover:underline" to={`/videos/${event.video_id}?t=${event.start}`}>Open the whole video at this moment</Link>
      </div>
      <Card className="space-y-3 p-3">
        <div className="flex items-center justify-between"><h2>{words(event.category)}</h2><ReviewBadge status={event.status} /></div>
        <p className="text-muted">{range(event.start, event.end)}{event.at ? ` · ${dateTime(event.at)}` : ""}{event.camera_id ? ` · ${event.camera_id}` : ""}</p>
        <div>
          <p className="mb-1 text-xs font-medium text-muted">What the AI model described</p>
          <ul className="space-y-1">{event.evidence.map((e) => <li key={e.start} className="text-xs"><span className="text-primary">{range(e.start, e.end)}</span> {e.description}</li>)}</ul>
        </div>
        <Field label="Review note">{(id) => <Textarea id={id} rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        {review.isError && <ErrorState error={review.error} />}
        <div className="flex flex-wrap gap-2">
          <Button variant="success" busy={review.isPending} onClick={() => review.mutate("confirmed")}>Confirm</Button>
          <Button variant="danger" busy={review.isPending} onClick={() => review.mutate("rejected")}>Reject</Button>
          {event.status !== "unreviewed" && <Button busy={review.isPending} onClick={() => review.mutate("unreviewed")}>Back to unreviewed</Button>}
        </div>
      </Card>
    </div>
  );
}

function Investigator() {
  const videos = useAllVideos();
  const [question, setQuestion] = useState("");
  const [chatId, setChatId] = useState<string>();
  const [clip, setClip] = useState<Clip | null>(null);
  const ask = useMutation({ mutationFn: (message: string) => agent.ask(message, chatId), onSuccess: (r) => setChatId(r.chat_id) });
  const play = async (videoId: string, start: number) => {
    const video = videos.data?.find((v) => v.video_id === videoId);
    if (video) setClip({ path: video.stream_url, title: video.filename, videoId, start });
  };
  const submit = (e: FormEvent) => { e.preventDefault(); if (question.trim()) ask.mutate(question); };
  return (
    <Card className="p-3">
      <h2>Investigator</h2>
      <p className="mb-2 text-xs text-muted">An AI assistant that looks things up across all your videos.</p>
      <form onSubmit={submit} className="space-y-2">
        <Textarea aria-label="Ask the investigator" rows={3} maxLength={4000} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Was anyone near the gate at night?" />
        <Button type="submit" variant="primary" busy={ask.isPending} disabled={!question.trim()}>Ask</Button>
      </form>
      {ask.isError && <div className="mt-2"><ErrorState error={ask.error} /></div>}
      {ask.data && (
        <div className="mt-3 space-y-2">
          <p className="whitespace-pre-wrap">{ask.data.answer}</p>
          {!ask.data.looked_up && <p className="text-xs text-warning">Nothing was looked up for this reply.</p>}
          <ul className="space-y-1">
            {ask.data.citations.map((c, i) => <li key={i}><Button size="sm" onClick={() => void play(c.video_id, c.start)}>{videos.data?.find((v) => v.video_id === c.video_id)?.filename ?? "Video"} · {range(c.start, c.end)}</Button></li>)}
          </ul>
          {ask.data.unverified_citations.length > 0 && <p className="text-xs text-warning">{ask.data.unverified_citations.length} citation(s) could not be verified.</p>}
        </div>
      )}
      <ClipDialog clip={clip} onClose={() => setClip(null)} />
    </Card>
  );
}

function List() {
  const navigate = useNavigate();
  const videos = useAllVideos();
  const [filters, setFilters] = useState({ video_id: "", category: "", status: "", camera_id: "", after: "", before: "" });
  const [offset, setOffset] = useState(0);
  const set = (values: Partial<typeof filters>) => { setFilters((f) => ({ ...f, ...values })); setOffset(0); };
  const list = useEvents({ ...filters, after: withZone(filters.after), before: withZone(filters.before), limit: PAGE, offset });
  const names = new Map(videos.data?.map((v) => [v.video_id, v.filename]));
  return (
    <div className="grid items-start gap-3 2xl:grid-cols-[1fr_22rem]">
      <div className="min-w-0 space-y-3">
        <Card className="grid gap-3 p-3 sm:grid-cols-3 xl:grid-cols-6">
          <Field label="Video">{(id) => <Select id={id} value={filters.video_id} onChange={(e) => set({ video_id: e.target.value })}><option value="">Any</option>{videos.data?.map((v) => <option key={v.video_id} value={v.video_id}>{v.filename}</option>)}</Select>}</Field>
          <Field label="Category">{(id) => <Select id={id} value={filters.category} onChange={(e) => set({ category: e.target.value })}><option value="">Any</option>{CATEGORIES.map((c) => <option key={c} value={c}>{words(c)}</option>)}</Select>}</Field>
          <Field label="Status">{(id) => <Select id={id} value={filters.status} onChange={(e) => set({ status: e.target.value })}><option value="">Any</option><option value="unreviewed">Unreviewed</option><option value="confirmed">Confirmed</option><option value="rejected">Rejected</option></Select>}</Field>
          <Field label="Camera ID">{(id) => <Input id={id} value={filters.camera_id} onChange={(e) => set({ camera_id: e.target.value })} />}</Field>
          <Field label="Recorded after">{(id) => <Input id={id} type="datetime-local" value={filters.after} onChange={(e) => set({ after: e.target.value })} />}</Field>
          <Field label="Recorded before">{(id) => <Input id={id} type="datetime-local" value={filters.before} onChange={(e) => set({ before: e.target.value })} />}</Field>
        </Card>
        {list.isLoading ? <Loading /> : list.isError ? <ErrorState error={list.error} retry={list.refetch} /> : (
          <>
            {list.data!.videos_not_fully_reviewed > 0 && <Banner>{list.data!.videos_not_fully_reviewed} video(s) are not fully reviewed, so an empty list does not mean nothing happened.</Banner>}
            {!list.data!.events.length ? <Empty title="No events match" /> : (
              <Card className="overflow-x-auto">
                <table>
                  <thead><tr><th></th><th>Category</th><th>Video</th><th>Time</th><th>Description</th><th>Status</th></tr></thead>
                  <tbody>{list.data!.events.map((e: VideoEvent) => (
                    <tr key={e.event_id} className="cursor-pointer hover:bg-raised" onClick={() => navigate(`/events/${e.event_id}?video=${e.video_id}`)}>
                      <td><Thumb path={e.thumbnail_url} className="h-10 w-16" /></td>
                      <td><Link className="font-medium hover:underline" to={`/events/${e.event_id}?video=${e.video_id}`}>{words(e.category)}</Link></td>
                      <td className="max-w-40 truncate">{names.get(e.video_id) ?? "…"}</td>
                      <td className="whitespace-nowrap text-xs">{e.at ? dateTime(e.at) : range(e.start, e.end)}</td>
                      <td className="text-xs text-muted"><span className="line-clamp-2">{e.evidence[0]?.description}</span></td>
                      <td><ReviewBadge status={e.status} /></td>
                    </tr>))}</tbody>
                </table>
              </Card>)}
            <Pager offset={offset} limit={PAGE} total={list.data!.total} onChange={setOffset} />
          </>)}
      </div>
      <Investigator />
    </div>
  );
}

export function Investigations() {
  const { eventId } = useParams();
  return (
    <>
      <PageHeader title="Investigations" description="Possible crimes and incidents, for a person to judge."
        actions={eventId ? <Link className="text-primary hover:underline" to="/events">Back to all events</Link> : undefined} />
      <div className="mb-3"><Banner>{WARNING}</Banner></div>
      {eventId ? <Detail key={eventId} eventId={eventId} /> : <List />}
    </>
  );
}
