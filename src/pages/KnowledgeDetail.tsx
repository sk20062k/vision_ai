import { LayoutGrid, List, MessageSquare, Pencil, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { chats, knowledge as api } from "@/api/endpoints";
import { DeleteKnowledge, KnowledgeForm } from "@/components/knowledge/KnowledgeDialogs";
import { UploadPanel, UploadProgress } from "@/components/knowledge/UploadPanel";
import { Banner, Button, Card, Confirm, Empty, ErrorState, Input, Loading, PageHeader, Pager, Select } from "@/components/ui";
import { Thumb, VideoStatus } from "@/components/video/media";
import { useAction, useKnowledge, useKnowledgeVideos } from "@/hooks/queries";
import type { Video } from "@/types/api";
import { clock, dateTime, words } from "@/utils/format";
import { isWorking, videoState } from "@/utils/status";

const PAGE = 20;

const deletes = (video: Video, knowledgeId: string) =>
  Boolean(video.knowledge_only) && (video.knowledge_ids ?? []).every((id) => id === knowledgeId);

function Errors({ video }: { video: Video }) {
  if (!video.failed_stages.length) return null;
  return (
    <ul className="text-xs text-danger">
      {video.failed_stages.map((name) => <li key={name}>{words(name)}: {video.stages[name]?.error}</li>)}
    </ul>
  );
}

export function KnowledgeDetail() {
  const knowledgeId = useParams().knowledgeId!;
  const navigate = useNavigate();
  const [skip, setSkip] = useState(0);
  const videos = useKnowledgeVideos(knowledgeId, skip, PAGE);
  const item = useKnowledge(knowledgeId, Boolean(videos.data?.videos.some(isWorking)));
  const [view, setView] = useState<"grid" | "list">("list");
  const [filter, setFilter] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [upload, setUpload] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removing, setRemoving] = useState<Video[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // The header's counts come from another request: refresh it whenever a video here becomes ready or goes.
  const readiness = `${videos.data?.total}:${videos.data?.videos.filter((v) => v.ready_for_chat).length}`;
  useEffect(() => { if (videos.data) void item.refetch(); }, [readiness]); // eslint-disable-line

  const chat = useAction(() => chats.create({ knowledge_ids: [knowledgeId] }), ["chats"]);
  const remove = useAction(async (targets: Video[]) => {
    let deleted = 0;
    for (const video of targets) deleted += (await api.removeVideo(knowledgeId, video.video_id)).video_deleted ? 1 : 0;
    return { removed: targets.length, deleted };
  }, ["knowledge", "videos", "events", "accidents"]);

  if (item.isLoading) return <Loading rows={5} />;
  if (item.isError) return <ErrorState error={item.error} retry={item.refetch} />;
  const k = item.data!;
  const shown = (videos.data?.videos ?? []).filter((v) =>
    `${v.filename} ${v.camera_id ?? ""}`.toLowerCase().includes(filter.toLowerCase()) && (!status || videoState(v) === status));
  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  const chosen = (videos.data?.videos ?? []).filter((v) => selected.has(v.video_id));
  const goChat = async () => {
    const made = await chat.mutateAsync(undefined).catch(() => null);
    if (made) navigate(`/chat/${made.chat_id}`);
  };
  const permanent = removing?.filter((v) => deletes(v, knowledgeId)).length ?? 0;

  return (
    <>
      <PageHeader
        title={k.name}
        description={<>{k.description || "No description"} · {k.videos} video(s), {k.videos_ready_for_chat} ready for chat</>}
        actions={<>
          <Button variant="primary" onClick={() => setUpload(true)}><Upload className="size-3.5" aria-hidden />Upload videos</Button>
          <Button onClick={goChat} busy={chat.isPending} disabled={!k.videos_ready_for_chat}
            title={k.videos_ready_for_chat ? undefined : "Available once a video is ready for chat"}>
            <MessageSquare className="size-3.5" aria-hidden />Chat with this Knowledge
          </Button>
          <Button variant="ghost" onClick={() => setEditing(true)}><Pencil className="size-3.5" aria-hidden />Edit</Button>
          <Button variant="ghost" onClick={() => setDeleting(true)}><Trash2 className="size-3.5" aria-hidden />Delete</Button>
        </>}
      />
      {!k.videos_ready_for_chat && k.videos > 0 && <p className="mb-3 text-xs text-muted">Chat becomes available once a video is ready.</p>}
      {k.warning && <div className="mb-3"><Banner>{k.warning}</Banner></div>}
      {notice && <div className="mb-3"><Banner tone="info">{notice}</Banner></div>}
      {chat.isError && <div className="mb-3"><ErrorState error={chat.error} /></div>}
      <UploadProgress knowledgeId={knowledgeId} />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Input className="max-w-xs" aria-label="Filter this page by name or camera" placeholder="Filter this page by name or camera" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <Select className="w-44" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option><option value="ready">Ready for chat</option><option value="processing">Processing</option>
          <option value="queued">Queued</option><option value="failed">Failed</option>
        </Select>
        {selected.size > 0 && <Button variant="danger" onClick={() => setRemoving(chosen)}>Remove {chosen.length} selected</Button>}
        <div className="ml-auto flex gap-1">
          <Button size="sm" variant={view === "list" ? "secondary" : "ghost"} aria-label="List view" aria-pressed={view === "list"} onClick={() => setView("list")}><List className="size-3.5" /></Button>
          <Button size="sm" variant={view === "grid" ? "secondary" : "ghost"} aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid className="size-3.5" /></Button>
        </div>
      </div>

      {videos.isLoading ? <Loading rows={4} /> : videos.isError ? <ErrorState error={videos.error} retry={videos.refetch} />
        : !videos.data!.total ? <Empty title="No videos in this Knowledge"><p>Upload videos to get summaries and ask questions.</p>
            <Button variant="primary" onClick={() => setUpload(true)}>Upload videos</Button></Empty>
        : !shown.length ? <Empty title="Nothing on this page matches the filter" />
        : (
          <div className={view === "grid" ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-4" : "space-y-2"}>
            {shown.map((v) => (
              <Card key={v.video_id} className={view === "grid" ? "p-2" : "flex items-center gap-3 p-2"}>
                <input type="checkbox" className="size-4 accent-primary" aria-label={`Select ${v.filename}`} checked={selected.has(v.video_id)} onChange={() => toggle(v.video_id)} />
                <Link to={`/videos/${v.video_id}`} aria-label={`Open ${v.filename}`}>
                  <Thumb path={v.thumbnail_url} className={view === "grid" ? "my-1 h-32 w-full" : "h-16 w-28"} />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link to={`/videos/${v.video_id}`} className="block truncate font-medium hover:underline">{v.filename}</Link>
                  <p className="text-xs text-muted">{clock(v.media.duration)} · camera {v.camera_id ?? "—"} · recorded {dateTime(v.recorded_at)}</p>
                  <VideoStatus video={v} />
                  <Errors video={v} />
                </div>
                <Button size="sm" variant="ghost" onClick={() => setRemoving([v])}><Trash2 className="size-3" aria-hidden />Remove</Button>
              </Card>
            ))}
          </div>
        )}
      <Pager offset={skip} limit={PAGE} total={videos.data?.total ?? 0} onChange={(o) => { setSkip(o); setSelected(new Set()); }} />

      <UploadPanel knowledgeId={knowledgeId} open={upload} onClose={() => setUpload(false)} />
      <KnowledgeForm open={editing} existing={k} onClose={() => setEditing(false)} />
      <DeleteKnowledge target={deleting ? k : null} onClose={() => setDeleting(false)} onDeleted={() => navigate("/knowledge")} />
      <Confirm open={Boolean(removing)} onClose={() => { remove.reset(); setRemoving(null); }} title="Remove video(s)"
        confirmLabel={permanent ? "Delete permanently" : "Remove"} busy={remove.isPending} error={remove.error}
        onConfirm={async () => {
          const result = await remove.mutateAsync(removing!).catch(() => null);
          if (result) {
            setRemoving(null);
            setSelected(new Set());
            setNotice(`${result.removed} removed from this Knowledge; ${result.deleted} permanently deleted.`);
          }
        }}>
        <p className="mb-1">{removing?.length === 1 ? `“${removing[0]!.filename}”` : `${removing?.length} videos`} will be removed from this Knowledge.</p>
        {permanent > 0
          ? <p className="text-danger">{permanent} of them {permanent === 1 ? "is" : "are"} in no other Knowledge: the video and everything made from it will be permanently deleted. This cannot be undone.</p>
          : <p>The videos themselves are kept.</p>}
      </Confirm>
    </>
  );
}
