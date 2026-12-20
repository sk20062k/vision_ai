import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { accidents, events } from "@/api/endpoints";
import { HealthList } from "@/components/layout/HealthList";
import { Card, Empty, ErrorState, Loading, PageHeader, Skeleton } from "@/components/ui";
import { ReviewBadge, Thumb, VideoStatus } from "@/components/video/media";
import { useAllVideos, useHealth, useKnowledgeList } from "@/hooks/queries";
import { date, dateTime, range, words } from "@/utils/format";
import { isWorking } from "@/utils/status";

function Tile({ label, to, query }: { label: string; to: string; query: { value?: number; loading: boolean; failed: boolean } }) {
  return (
    <Link to={to} className="rounded-lg border border-line bg-card p-3 hover:border-muted/50">
      <p className="text-xs text-muted">{label}</p>
      {query.loading ? <Skeleton className="mt-1 h-7 w-12" />
        : query.failed ? <p className="mt-1 text-sm text-warning">Unavailable</p>
        : <p className="mt-1 text-2xl font-semibold tabular-nums">{query.value}</p>}
    </Link>
  );
}

const Panel = ({ title, children, to }: { title: string; children: ReactNode; to?: string }) => (
  <Card className="p-3">
    <div className="mb-2 flex items-center justify-between">
      <h2>{title}</h2>
      {to && <Link to={to} className="text-xs text-primary hover:underline">View all</Link>}
    </div>
    {children}
  </Card>
);

export function Overview() {
  const knowledge = useKnowledgeList();
  const videos = useAllVideos();
  const health = useHealth();
  const incidents = useQuery({ queryKey: ["events", "overview"], queryFn: () => events.list({ status: "unreviewed", limit: 5 }) });
  const crashes = useQuery({ queryKey: ["accidents", "overview"], queryFn: () => accidents.list({ status: "unreviewed", limit: 1 }) });
  const all = videos.data ?? [];
  const tile = (value: number | undefined, q: { isLoading: boolean; isError: boolean }) =>
    ({ value, loading: q.isLoading, failed: q.isError });
  const working = all.filter(isWorking);

  return (
    <>
      <PageHeader title="Overview" description="What is in your footage, and what needs attention." />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile label="Videos" to="/videos" query={tile(all.length, videos)} />
        <Tile label="Knowledge collections" to="/knowledge" query={tile(knowledge.data?.total, knowledge)} />
        <Tile label="Ready for chat" to="/chat" query={tile(all.filter((v) => v.ready_for_chat).length, videos)} />
        <Tile label="Processing" to="/processing" query={tile(working.length, videos)} />
        <Tile label="Events to review" to="/events" query={tile(incidents.data?.total, incidents)} />
        <Tile label="Accident candidates" to="/accidents" query={tile(crashes.data?.total, crashes)} />
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        <Panel title="Recent videos" to="/videos">
          {videos.isLoading ? <Loading /> : videos.isError ? <ErrorState error={videos.error} retry={videos.refetch} />
            : !all.length ? <Empty title="No videos yet"><Link className="text-primary" to="/knowledge">Create a Knowledge and upload</Link></Empty>
            : <ul className="space-y-2">{all.slice(0, 5).map((video) => (
                <li key={video.video_id}>
                  <Link to={`/videos/${video.video_id}`} className="flex gap-3 rounded-md p-1 hover:bg-raised">
                    <Thumb path={video.thumbnail_url} />
                    <div className="min-w-0"><p className="truncate font-medium">{video.filename}</p><VideoStatus video={video} /></div>
                  </Link>
                </li>))}</ul>}
        </Panel>
        <Panel title="Recent Knowledge" to="/knowledge">
          {knowledge.isLoading ? <Loading /> : knowledge.isError ? <ErrorState error={knowledge.error} retry={knowledge.refetch} />
            : !knowledge.data?.knowledge.length ? <Empty title="No Knowledge yet" />
            : <ul>{[...knowledge.data.knowledge].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6).map((k) => (
                <li key={k.knowledge_id}>
                  <Link to={`/knowledge/${k.knowledge_id}`} className="flex justify-between gap-3 rounded-md px-1 py-1.5 hover:bg-raised">
                    <span className="truncate">{k.name}</span>
                    <span className="shrink-0 text-xs text-muted">{k.videos_ready_for_chat} of {k.videos} ready · {date(k.created_at)}</span>
                  </Link>
                </li>))}</ul>}
        </Panel>
        <Panel title="Processing activity" to="/processing">
          {videos.isLoading ? <Loading /> : !working.length ? <p className="text-muted">Nothing is being processed.</p>
            : <ul className="space-y-1.5">{working.slice(0, 6).map((v) => (
                <li key={v.video_id} className="flex flex-wrap justify-between gap-2"><span className="truncate">{v.filename}</span><VideoStatus video={v} /></li>))}</ul>}
        </Panel>
        <Panel title="Possible incidents" to="/events">
          {incidents.isLoading ? <Loading /> : incidents.isError ? <ErrorState error={incidents.error} />
            : !incidents.data?.events.length ? <p className="text-muted">
                Nothing awaiting review.{incidents.data?.videos_not_fully_reviewed ? ` ${incidents.data.videos_not_fully_reviewed} video(s) are not fully reviewed yet.` : ""}
              </p>
            : <ul className="space-y-1.5">{incidents.data.events.map((e) => (
                <li key={e.event_id}>
                  <Link to={`/events/${e.event_id}?video=${e.video_id}`} className="flex items-center gap-2 rounded-md p-1 hover:bg-raised">
                    <Thumb path={e.thumbnail_url} className="h-9 w-16" />
                    <span>{words(e.category)}</span>
                    <span className="text-xs text-muted">{e.at ? dateTime(e.at) : range(e.start, e.end)}</span>
                    <span className="ml-auto"><ReviewBadge status={e.status} /></span>
                  </Link>
                </li>))}</ul>}
        </Panel>
        <Panel title="Backend health" to="/settings">
          {health.isLoading ? <Loading /> : health.data ? <HealthList health={health.data} /> : <ErrorState error={health.error} retry={health.refetch} />}
        </Panel>
      </div>
    </>
  );
}
