import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { videos as api } from "@/api/endpoints";
import { Button, Card, Confirm, Empty, ErrorState, Loading, PageHeader, Select } from "@/components/ui";
import { VideoStatus } from "@/components/video/media";
import { useAction, useAllVideos } from "@/hooks/queries";
import type { StageName, Video } from "@/types/api";
import { words } from "@/utils/format";
import { isWorking, RERUN_ALSO, STAGE_GROUPS, STAGES, videoState } from "@/utils/status";

const MARK = { done: ["✓", "text-success"], running: ["●", "text-primary"], failed: ["✕", "text-danger"], queued: ["○", "text-muted"], none: ["·", "text-muted"] } as const;

export function ProcessingJobs() {
  const videos = useAllVideos();
  const [only, setOnly] = useState("");
  const [rerun, setRerun] = useState<{ video: Video; stage: StageName } | null>(null);
  const [shown, setShown] = useState(50);
  const retry = useAction((id: string) => api.retry(id), ["videos", "knowledge"]);
  const again = useAction(({ id, stage }: { id: string; stage: StageName }) => api.rerun(id, stage), ["videos", "knowledge"]);
  const list = (videos.data ?? []).filter((v) => !only || (only === "working" ? isWorking(v) : videoState(v) === "failed"));

  return (
    <>
      <PageHeader title="Processing Jobs" description="One worker processes one step at a time. “Ready for chat” comes before every stage has finished." />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Select className="w-48" aria-label="Filter" value={only} onChange={(e) => setOnly(e.target.value)}>
          <option value="">All videos</option><option value="working">In progress</option><option value="failed">With failed stages</option>
        </Select>
        <ol className="flex flex-wrap gap-3 text-xs text-muted">{STAGE_GROUPS.map((g, i) => <li key={g.label}>{i + 1}. {g.label}</li>)}</ol>
      </div>
      {retry.isError && <div className="mb-2"><ErrorState error={retry.error} /></div>}
      {videos.isLoading ? <Loading /> : videos.isError ? <ErrorState error={videos.error} retry={videos.refetch} />
        : !list.length ? <Empty title="Nothing to show" />
        : <div className="space-y-2">
            {list.slice(0, shown).map((v) => (
              <Card key={v.video_id} className="p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2"><Link to={`/videos/${v.video_id}`} className="truncate font-medium hover:underline">{v.filename}</Link><VideoStatus video={v} /></div>
                  <div className="flex gap-2">
                    {v.failed_stages.length > 0 && <Button size="sm" onClick={() => retry.mutate(v.video_id)} busy={retry.isPending && retry.variables === v.video_id}><RotateCcw className="size-3" aria-hidden />Retry failed</Button>}
                    <Select className="h-7 w-44 text-xs" aria-label={`Rerun a stage of ${v.filename}`} value="" onChange={(e) => e.target.value && setRerun({ video: v, stage: e.target.value as StageName })}>
                      <option value="">Rerun stage…</option>{STAGES.map((s) => <option key={s} value={s}>{words(s)}</option>)}
                    </Select>
                  </div>
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  {STAGES.map((name) => {
                    const stage = v.stages[name];
                    const [mark, color] = MARK[stage?.status ?? "none"];
                    return <li key={name} title={stage?.status ?? "not queued yet"}><span className={color} aria-hidden>{mark}</span> {words(name)}
                      <span className="sr-only"> {stage?.status ?? "not queued"}</span>{stage?.seconds != null && <span className="text-muted"> {stage.seconds.toFixed(0)}s</span>}</li>;
                  })}
                </ul>
                {v.failed_stages.map((name) => <p key={name} className="mt-1 text-xs text-danger">{words(name)}: {v.stages[name]?.error}</p>)}
              </Card>))}
            {list.length > shown && <Button onClick={() => setShown(shown + 50)}>Show more ({list.length - shown} left)</Button>}
          </div>}
      <Confirm open={Boolean(rerun)} onClose={() => { again.reset(); setRerun(null); }} title="Rerun a stage" confirmLabel="Rerun" danger={false}
        busy={again.isPending} error={again.error}
        onConfirm={async () => { if (await again.mutateAsync({ id: rerun!.video.video_id, stage: rerun!.stage }).catch(() => null)) setRerun(null); }}>
        {rerun && <><p>Run “{words(rerun.stage)}” again for {rerun.video.filename}? This can take a long time.</p>
          {RERUN_ALSO[rerun.stage] && <p className="mt-1">It also reruns: {RERUN_ALSO[rerun.stage]!.map(words).join(", ")}.</p>}</>}
      </Confirm>
    </>
  );
}
