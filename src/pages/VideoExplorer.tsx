import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { knowledge as knowledgeApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { Banner, Card, Empty, ErrorState, Input, Loading, PageHeader, Select, Tabs } from "@/components/ui";
import { Player, ReviewBadge, Thumb, VideoStatus, type PlayerHandle } from "@/components/video/media";
import { Timeline, type Marker } from "@/components/video/Timeline";
import { useAccidents, useAllVideos, useEvents, useKnowledgeList, useSegments, useSummary, useTracks, useVideo } from "@/hooks/queries";
import type { Video } from "@/types/api";
import { bytes, clock, dateTime, range, words } from "@/utils/format";
import { STAGE_GROUPS } from "@/utils/status";

function VideoList({ current }: { current?: string }) {
  const [knowledgeId, setKnowledgeId] = useState("");
  const [filter, setFilter] = useState("");
  const knowledge = useKnowledgeList();
  const all = useAllVideos();
  const inside = useQuery({
    queryKey: ["knowledge", knowledgeId, "videos", 0, 100],
    queryFn: () => knowledgeApi.videos(knowledgeId, { limit: 100 }),
    enabled: Boolean(knowledgeId),
  });
  const source = knowledgeId ? inside.data?.videos : all.data;
  const failed = knowledgeId ? inside.error : all.error;
  const shown = (source ?? []).filter((v) => `${v.filename} ${v.camera_id ?? ""}`.toLowerCase().includes(filter.toLowerCase()));
  return (
    <Card className="flex max-h-[80vh] flex-col p-2 max-lg:max-h-72">
      <div className="space-y-2 pb-2">
        <Select aria-label="Filter by Knowledge" value={knowledgeId} onChange={(e) => setKnowledgeId(e.target.value)}>
          <option value="">All videos</option>
          {knowledge.data?.knowledge.map((k) => <option key={k.knowledge_id} value={k.knowledge_id}>{k.name}</option>)}
        </Select>
        <Input aria-label="Search videos" placeholder="Search name or camera" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>
      <div className="min-h-0 overflow-auto">
        {failed ? <ErrorState error={failed} /> : !source ? <Loading />
          : !shown.length ? <p className="p-2 text-sm text-muted">No videos found.</p>
          : <ul className="space-y-0.5">{shown.map((v) => (
              <li key={v.video_id}>
                <Link to={`/videos/${v.video_id}`} aria-current={v.video_id === current}
                  className={`flex items-center gap-2 rounded-md p-1.5 transition-colors duration-150 hover:bg-raised ${v.video_id === current ? "bg-primary/15 ring-1 ring-primary/50" : ""}`}>
                  <Thumb path={v.thumbnail_url} className="aspect-video h-10 w-16" />
                  <span className="min-w-0"><span className="block truncate text-sm font-medium">{v.filename}</span>
                    <span className="block text-xs tabular-nums text-muted">{clock(v.media.duration)}{v.ready_for_chat ? " · ready" : ""}{v.failed_stages.length ? " · failed" : ""}</span></span>
                </Link>
              </li>))}</ul>}
      </div>
    </Card>
  );
}

function Overview({ video }: { video: Video }) {
  const rows: [string, string][] = [
    ["Camera", video.camera_id ?? "—"], ["Recorded", dateTime(video.recorded_at)], ["Uploaded", dateTime(video.created_at)],
    ["Length", clock(video.media.duration)], ["Picture", `${video.media.width} × ${video.media.height}, ${video.media.video_codec}`],
    ["Size", bytes(video.size_bytes)],
  ];
  return (
    <div className="space-y-3">
      <dl className="space-y-1 text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="text-right tabular-nums">{v}</dd></div>)}</dl>
      <VideoStatus video={video} />
      <ul className="space-y-1 text-sm">
        {STAGE_GROUPS.map((group) => (
          <li key={group.label} className="flex justify-between gap-2">
            <span className="text-muted">{group.label}</span>
            <span className="tabular-nums">{group.stages.every((s) => video.stages[s]?.status === "done") ? "Done"
              : group.stages.some((s) => video.stages[s]?.status === "failed") ? "Failed"
              : group.stages.some((s) => video.stages[s]?.status === "running") ? "Running" : "Waiting"}</span>
          </li>))}
      </ul>
      {video.review_coverage && <p className="text-xs text-muted">Incident review covered {video.review_coverage.reviewed} of {video.review_coverage.clips} clips.</p>}
      {video.accident_review && !video.accident_review.complete && <p className="text-xs text-warning">The accident search of this video is incomplete.</p>}
      <Link className="inline-block text-sm text-primary hover:underline" to="/processing">Manage processing</Link>
    </div>
  );
}

function Workspace({ video, startAt }: { video: Video; startAt?: number }) {
  const player = useRef<PlayerHandle>(null);
  const [time, setTime] = useState(startAt ?? 0);
  const [tab, setTab] = useState("summary");
  const [classFilter, setClassFilter] = useState("");
  const detail = useVideo(video.video_id);
  const summary = useSummary(video.video_id, true);
  const segments = useSegments(video.video_id);
  const tracks = useTracks(video.video_id);
  const events = useEvents({ video_id: video.video_id, limit: 500 });
  const crashes = useAccidents({ video_id: video.video_id, limit: 100 });
  const duration = video.media.duration;
  const seek = (seconds: number, play = false) => { player.current?.seek(seconds, play); setTime(seconds); };

  // A processing video gains data as stages finish: refetch what is shown.
  useEffect(() => { void summary.refetch(); void segments.refetch(); void tracks.refetch(); void events.refetch(); void crashes.refetch(); }, [video.progress]); // eslint-disable-line

  const classes = [...new Set((tracks.data ?? []).map((t) => t.class_name))].sort();
  const list = (tracks.data ?? []).filter((t) => !classFilter || t.class_name === classFilter);
  const summaryMissing = summary.error instanceof ApiError && summary.error.status === 404;

  const segmentMarkers: Marker[] = (segments.data?.segments ?? []).map((s) => ({ start: s.start, end: s.end, label: s.description ?? "Clip" }));
  const eventMarkers: Marker[] = (events.data?.events ?? []).filter((e) => e.status !== "rejected")
    .map((e) => ({ start: e.start, end: e.end, label: `Possible ${words(e.category).toLowerCase()}` }));
  const accidentMarkers: Marker[] = (crashes.data?.accidents ?? []).map((a) => ({ start: a.start, end: a.end, label: a.title }));
  const inLane = (markers: Marker[]) => markers.find((m) => time >= m.start && time < m.end);

  return (
    <>
      <div className="min-w-0 space-y-3 lg:sticky lg:top-6">
        <Player ref={player} path={video.stream_url} poster={video.thumbnail_url} startAt={startAt} onTime={setTime}
          onExpired={() => void detail.refetch()} />
        <Card className="p-3">
          <Timeline duration={duration} time={time} onSeek={(s) => seek(s)}
            scenes={(segments.data?.scenes ?? []).slice(1).map((s) => s.start)}
            segments={segmentMarkers} events={eventMarkers} accidents={accidentMarkers}
            current={{ segments: inLane(segmentMarkers), events: inLane(eventMarkers), accidents: inLane(accidentMarkers) }} />
        </Card>
      </div>
      <Card className="max-h-[80vh] overflow-auto p-3 max-lg:max-h-none">
        <Tabs value={tab} onChange={setTab} tabs={[
          { value: "overview", label: "Overview", content: <Overview video={video} /> },
          { value: "summary", label: "Summary", content: summary.isLoading ? <Loading />
              : summaryMissing ? <p className="text-sm text-muted">{summary.error!.message}{video.stages.summarise ? ` (summary: ${video.stages.summarise.status})` : ""}</p>
              : summary.isError ? <ErrorState error={summary.error} retry={summary.refetch} />
              : <div className="space-y-3">
                  <p className="text-xs text-muted">Written by AI from short descriptions; it can be wrong.</p>
                  {summary.data!.partial && <Banner summary={`Covers ${summary.data!.clips_covered} of ${summary.data!.clips_total} clips.`}>Covers {summary.data!.clips_covered} of {summary.data!.clips_total} clips.</Banner>}
                  <p className="whitespace-pre-wrap text-base leading-relaxed">{summary.data!.overview}</p>
                  {([["What happened", summary.data!.timeline.map((t) => ({ ...t, words: t.text }))],
                     ["Clips", summary.data!.clips.map((c) => ({ ...c, words: c.description }))]] as const)
                    // Short videos have a timeline made of the clips themselves: show them once.
                    .filter(([name]) => name !== "Clips" || summary.data!.timeline.length < summary.data!.clips.length)
                    .map(([name, parts]) => (
                    <div key={name}>
                      <h3 className="mb-1">{name}</h3>
                      <ul className="space-y-1.5">{parts.map((part) => (
                        <li key={part.start}>
                          <button type="button" onClick={() => seek(part.start, true)} className="flex w-full cursor-pointer gap-2 rounded-md p-1 text-left transition-colors duration-150 hover:bg-raised">
                            <Thumb path={part.thumbnail_url} className="aspect-video h-12 w-20" />
                            <span className="min-w-0"><span className="text-sm font-medium tabular-nums text-primary">▶ {range(part.start, part.end)}</span>
                              <span className="block text-sm">{part.words}</span></span>
                          </button>
                        </li>))}</ul>
                    </div>))}
                </div> },
          { value: "segments", label: "Segments", content: segments.isLoading ? <Loading />
              : segments.isError ? <ErrorState error={segments.error} retry={segments.refetch} />
              : !segments.data!.segments.length ? <p className="text-sm text-muted">No segments yet.</p>
              : <ul className="space-y-1">{segments.data!.segments.map((s) => (
                  <li key={s.index}><button type="button" onClick={() => seek(s.start, true)}
                      className={`w-full cursor-pointer rounded-md p-2 text-left transition-colors duration-150 hover:bg-raised ${time >= s.start && time < s.end ? "bg-primary/10 ring-1 ring-primary/40" : ""}`}>
                    <span className="text-sm font-medium tabular-nums text-primary">{range(s.start, s.end)}</span>
                    <span className="block text-sm">{s.description ?? "Not described yet"}</span></button></li>))}</ul> },
          { value: "objects", label: "Objects & Tracks", content: tracks.isLoading ? <Loading />
              : tracks.isError ? <ErrorState error={tracks.error} retry={tracks.refetch} />
              : <div className="space-y-2">
                  <p className="text-xs text-muted">Track ids are not a count of distinct objects: one object can get several.</p>
                  <Select aria-label="Object class" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                    <option value="">All classes</option>{classes.map((c) => <option key={c} value={c}>{words(c)}</option>)}
                  </Select>
                  {!list.length ? <p className="text-sm text-muted">No tracked objects.</p>
                    : <table><thead><tr><th>Track</th><th>Class</th><th>Seen</th></tr></thead><tbody>
                        {list.slice(0, 300).map((t) => (
                          <tr key={t.track_id} className="cursor-pointer hover:bg-raised" onClick={() => seek(t.first_time, true)}>
                            <td><button type="button" className="cursor-pointer text-primary">#{t.track_id}</button></td><td>{words(t.class_name)}</td><td className="text-xs tabular-nums">{range(t.first_time, t.last_time)}</td></tr>))}
                      </tbody></table>}
                  {list.length > 300 && <p className="text-xs tabular-nums text-muted">Showing the first 300 of {list.length}.</p>}
                </div> },
          { value: "events", label: "Events", content: events.isLoading ? <Loading />
              : events.isError ? <ErrorState error={events.error} retry={events.refetch} />
              : <div className="space-y-2">
                  <p className="text-xs text-muted">Possible incidents flagged by AI. Experimental.</p>
                  {events.data!.videos_not_fully_reviewed > 0 && <Banner summary="This video is not fully reviewed, so an empty list proves nothing.">This video is not fully reviewed, so an empty list proves nothing.</Banner>}
                  {!events.data!.events.length && <p className="text-sm text-muted">No events listed.</p>}
                  {events.data!.events.map((e) => (
                    <div key={e.event_id} className="rounded-md border border-line p-2">
                      <div className="flex items-center justify-between gap-2"><button type="button" className="cursor-pointer text-sm font-medium text-primary" onClick={() => seek(e.start, true)}>{words(e.category)} · <span className="tabular-nums">{range(e.start, e.end)}</span></button><ReviewBadge status={e.status} /></div>
                      <p className="mt-0.5 text-xs text-muted">{e.evidence[0]?.description}</p>
                      <Link className="mt-1 inline-block text-sm text-primary hover:underline" to={`/events/${e.event_id}?video=${e.video_id}`}>Review</Link>
                    </div>))}
                </div> },
        ]} />
      </Card>
    </>
  );
}

export function VideoExplorer() {
  const { videoId } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const all = useAllVideos();
  const video = useVideo(videoId);
  const at = Number(search.get("t"));
  useEffect(() => {
    if (!videoId && all.data?.length) navigate(`/videos/${all.data[0]!.video_id}`, { replace: true });
  }, [videoId, all.data, navigate]);

  return (
    <>
      <PageHeader title="Video Explorer" description={video.data?.filename} />
      <div className="grid items-start gap-4 lg:grid-cols-[16rem_1fr] 2xl:grid-cols-[17rem_1fr_26rem]">
        <VideoList current={videoId} />
        {!videoId ? (all.data && !all.data.length ? <Empty title="No videos yet"><Link className="text-primary" to="/knowledge">Upload videos into a Knowledge</Link></Empty> : <Loading />)
          : video.isLoading ? <Loading rows={5} />
          : video.isError ? <ErrorState error={video.error} retry={video.refetch} />
          : <div key={videoId} className="grid items-start gap-4 2xl:col-span-2 2xl:grid-cols-[1fr_26rem]">
              <Workspace video={video.data!} startAt={Number.isFinite(at) && at > 0 ? at : undefined} />
            </div>}
      </div>
    </>
  );
}
