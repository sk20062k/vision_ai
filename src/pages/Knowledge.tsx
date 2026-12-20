import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { knowledge as api } from "@/api/endpoints";
import { DeleteKnowledge, KnowledgeForm } from "@/components/knowledge/KnowledgeDialogs";
import { Badge, Banner, Button, Card, Empty, ErrorState, Loading, PageHeader } from "@/components/ui";
import { Thumb } from "@/components/video/media";
import { useKnowledgeList } from "@/hooks/queries";
import type { Knowledge as Item } from "@/types/api";
import { date } from "@/utils/format";

function Mosaic({ knowledgeId, count }: { knowledgeId: string; count: number }) {
  const first = useQuery({
    queryKey: ["knowledge", knowledgeId, "videos", 0, 4],
    queryFn: () => api.videos(knowledgeId, { limit: 4 }),
    enabled: count > 0,
  });
  const found = first.data?.videos ?? [];
  return (
    <div className="grid h-24 grid-cols-4 gap-px overflow-hidden rounded-t-lg bg-raised">
      {Array.from({ length: 4 }, (_, i) => <Thumb key={i} path={found[i]?.thumbnail_url} className="h-24 w-full rounded-none" />)}
    </div>
  );
}

export function Knowledge() {
  const navigate = useNavigate();
  const list = useKnowledgeList();
  const [form, setForm] = useState<{ open: boolean; existing?: Item }>({ open: false });
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const create = <Button variant="primary" onClick={() => setForm({ open: true })}><Plus className="size-3.5" aria-hidden />Create Knowledge</Button>;

  return (
    <>
      <PageHeader title="Knowledge" description="Collections of videos you can read about and chat with." actions={create} />
      {notice && <div className="mb-3"><Banner tone="info">{notice}</Banner></div>}
      {list.isLoading ? <Loading /> : list.isError ? <ErrorState error={list.error} retry={list.refetch} />
        : !list.data?.knowledge.length ? <Empty title="No Knowledge yet"><p>Create a collection, then upload videos into it.</p>{create}</Empty>
        : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {list.data.knowledge.map((item) => (
              <Card key={item.knowledge_id} className="flex flex-col">
                <Link to={`/knowledge/${item.knowledge_id}`} aria-label={`Open ${item.name}`}>
                  <Mosaic knowledgeId={item.knowledge_id} count={item.videos} />
                </Link>
                <div className="flex flex-1 flex-col gap-1.5 p-3">
                  <Link to={`/knowledge/${item.knowledge_id}`} className="truncate font-semibold hover:underline">{item.name}</Link>
                  <p className="line-clamp-2 min-h-10 text-muted">{item.description || "No description"}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span>{item.videos} video(s)</span>
                    <Badge tone={item.videos && item.videos_ready_for_chat === item.videos ? "success" : "neutral"}>
                      {item.videos_ready_for_chat} of {item.videos} ready for chat
                    </Badge>
                    <span>Created {date(item.created_at)}</span>
                  </div>
                  {item.warning && <p className="text-xs text-warning">{item.warning}</p>}
                  <div className="mt-auto flex justify-end gap-1 pt-1">
                    <Button size="sm" variant="ghost" onClick={() => setForm({ open: true, existing: item })}><Pencil className="size-3" aria-hidden />Edit</Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleting(item)}><Trash2 className="size-3" aria-hidden />Delete</Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      <KnowledgeForm open={form.open} existing={form.existing} onClose={() => setForm({ open: false })}
        onSaved={(saved) => !form.existing && navigate(`/knowledge/${saved.knowledge_id}`)} />
      <DeleteKnowledge target={deleting} onClose={() => setDeleting(null)} onDeleted={setNotice} />
    </>
  );
}
