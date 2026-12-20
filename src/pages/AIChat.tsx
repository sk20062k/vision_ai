import { useQueryClient } from "@tanstack/react-query";
import { MessageSquarePlus, Send, Square, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { chats } from "@/api/endpoints";
import { streamMessage, type StreamDone } from "@/api/sse";
import { Answer, clipOf, SourceCard } from "@/components/chat/Sources";
import { Banner, Button, Card, Confirm, Empty, ErrorState, Loading, Modal, PageHeader, Textarea } from "@/components/ui";
import { ClipDialog, type Clip } from "@/components/video/media";
import { useAction, useChat, useChats, useHealth, useKnowledgeList } from "@/hooks/queries";
import type { ChatMessage, Source } from "@/types/api";
import { dateTime } from "@/utils/format";

const EXAMPLES = ["When did the bus arrive?", "Show me people entering the warehouse", "What happened near the entrance?", "Find clips showing a red vehicle"];
type Pending = { question: string; text: string; sources: Source[]; state: "streaming" | "stopped" | "failed"; error?: string };

function Picker({ open, initial, title, submit, onClose, busy, error }: {
  open: boolean; initial: string[]; title: string; submit: (ids: string[]) => void; onClose: () => void; busy: boolean; error: Error | null;
}) {
  const knowledge = useKnowledgeList();
  const [chosen, setChosen] = useState<string[]>(initial);
  useEffect(() => { if (open) setChosen(initial); }, [open]); // eslint-disable-line
  return (
    <Modal open={open} onClose={onClose} title={title} description="The chat answers only from the Knowledge attached to it.">
      <div className="space-y-3">
        {knowledge.isLoading ? <Loading /> : !knowledge.data?.knowledge.length
          ? <Empty title="No Knowledge yet"><Link className="text-primary" to="/knowledge">Create one first</Link></Empty>
          : <ul className="max-h-64 space-y-1 overflow-auto">{knowledge.data.knowledge.map((k) => (
              <li key={k.knowledge_id}><label className="flex cursor-pointer items-center gap-2 rounded-md p-1.5 hover:bg-raised">
                <input type="checkbox" className="size-4 accent-primary" checked={chosen.includes(k.knowledge_id)}
                  onChange={(e) => setChosen((c) => e.target.checked ? [...c, k.knowledge_id] : c.filter((x) => x !== k.knowledge_id))} />
                <span className="truncate">{k.name}</span>
                <span className="ml-auto text-xs text-muted">{k.videos_ready_for_chat}/{k.videos} ready</span>
              </label></li>))}</ul>}
        {error && <ErrorState error={error} />}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" busy={busy} disabled={!chosen.length || chosen.length > 20} onClick={() => submit(chosen)}>Attach</Button>
        </div>
      </div>
    </Modal>
  );
}

export function AIChat() {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const health = useHealth();
  const list = useChats();
  const chat = useChat(chatId);
  const knowledge = useKnowledgeList();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [last, setLast] = useState<StreamDone | null>(null);
  const [selected, setSelected] = useState<number | null>(null); // message index whose sources are shown
  const [active, setActive] = useState<number | null>(null);
  const [clip, setClip] = useState<Clip | null>(null);
  const [picker, setPicker] = useState<"new" | "edit" | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const create = useAction((ids: string[]) => chats.create({ knowledge_ids: ids }), ["chats"]);
  const update = useAction((ids: string[]) => chats.update(chatId!, { knowledge_ids: ids }), ["chats"]);
  const remove = useAction((id: string) => chats.remove(id), ["chats"]);

  useEffect(() => { abort.current?.abort(); setPending(null); setLast(null); setSelected(null); setActive(null); }, [chatId]);
  useEffect(() => () => abort.current?.abort(), []);
  const messages: ChatMessage[] = chat.data?.messages ?? [];
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [messages.length, pending?.text, pending?.state]);

  const names = new Map(knowledge.data?.knowledge.map((k) => [k.knowledge_id, k.name]));
  const lastAssistant = messages.map((m) => m.role).lastIndexOf("assistant");
  const panelIndex = selected ?? lastAssistant;
  const panelMessage = messages[panelIndex];
  const panel: Source[] = pending ? pending.sources : panelMessage?.role === "assistant" ? panelMessage.sources : [];

  const ask = async (question: string) => {
    if (!chatId || !question.trim() || pending?.state === "streaming") return;
    const controller = new AbortController();
    abort.current = controller;
    setDraft(""); setLast(null); setSelected(null); setActive(null);
    setPending({ question, text: "", sources: [], state: "streaming" });
    const change = (values: Partial<Pending> | ((p: Pending) => Partial<Pending>)) =>
      !controller.signal.aborted && setPending((p) => p && { ...p, ...(typeof values === "function" ? values(p) : values) });
    try {
      const done = await streamMessage(chatId, question,
        { onSources: (sources) => change({ sources }), onToken: (token) => change((p) => ({ text: p.text + token })) }, controller.signal);
      await client.invalidateQueries({ queryKey: ["chats"] });
      if (!controller.signal.aborted) { setLast(done); setPending(null); }
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
      change({ state: "failed", error: (error as Error).message });
    }
  };
  const stop = () => { setPending((p) => p && { ...p, state: "stopped" }); abort.current?.abort(); };
  const submit = (event: FormEvent) => { event.preventDefault(); void ask(draft); };
  const enter = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void ask(draft); }
  };
  const cite = (source: Source, index: number | null) => {
    setSelected(index);
    setActive(source.n);
    setClip(clipOf(source));
  };

  return (
    <>
      <PageHeader title="Knowledge Chat" description="Ask questions; answers cite the clips they rest on. For a plain list of matching moments use Video Search."
        actions={<Button variant="primary" onClick={() => setPicker("new")}><MessageSquarePlus className="size-3.5" aria-hidden />New chat</Button>} />
      {health.data?.answer_model === "not set" && <div className="mb-3"><Banner>Chat is unavailable: no answer model is configured on the server.</Banner></div>}
      <div className="grid items-start gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)_21rem]">
        <Card className="max-h-[75vh] overflow-auto p-2 max-lg:max-h-48">
          {list.isLoading ? <Loading /> : list.isError ? <ErrorState error={list.error} retry={list.refetch} />
            : !list.data!.chats.length ? <p className="p-2 text-muted">No chats yet.</p>
            : <ul className="space-y-0.5">{list.data!.chats.map((c) => (
                <li key={c.chat_id} className="group flex items-center">
                  <Link to={`/chat/${c.chat_id}`} className={`min-w-0 flex-1 rounded-md px-2 py-1.5 hover:bg-raised ${c.chat_id === chatId ? "bg-raised" : ""}`}>
                    <span className="block truncate text-xs">{c.title || c.knowledge_ids.map((id) => names.get(id)).filter(Boolean).join(", ") || "Chat"}</span>
                    <span className="text-[11px] text-muted">{dateTime(c.updated_at)}</span>
                  </Link>
                  <Button size="sm" variant="ghost" aria-label="Delete chat" className="opacity-60 group-hover:opacity-100" onClick={() => setDeleting(c.chat_id)}><Trash2 className="size-3" /></Button>
                </li>))}</ul>}
        </Card>

        <Card className="flex h-[calc(100vh-11rem)] min-w-0 flex-col">
          {/* The conversation column is centred and capped for reading comfort. */}
          {!chatId ? <div className="m-auto p-4"><Empty title="Start a chat">
              <p>Attach one or more Knowledge collections and ask about the footage.</p>
              <Button variant="primary" onClick={() => setPicker("new")}>New chat</Button></Empty></div>
            : chat.isLoading ? <div className="p-3"><Loading rows={4} /></div>
            : chat.isError ? <div className="p-3"><ErrorState error={chat.error} retry={chat.refetch} /></div>
            : <>
              <div className="flex flex-wrap items-center gap-1.5 border-b border-line p-2">
                <span className="text-xs text-muted">Attached:</span>
                {chat.data!.knowledge_ids.map((id) => <Link key={id} to={`/knowledge/${id}`} className="rounded border border-line px-1.5 text-xs">{names.get(id) ?? "Knowledge"}</Link>)}
                {!chat.data!.knowledge_ids.length && <span className="text-xs text-warning">nothing</span>}
                <Button size="sm" variant="ghost" onClick={() => setPicker("edit")}>Change</Button>
              </div>
              <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-4" aria-live="polite">
                <div className="mx-auto w-full max-w-3xl space-y-5">
                {!messages.length && !pending && <div className="space-y-3 py-10 text-center">
                  <p className="text-2xl">🎥</p>
                  <p className="text-lg font-medium">Ask about your footage</p>
                  <p className="text-sm text-muted">Answers cite the clips they rest on.</p>
                  <div className="flex flex-wrap justify-center gap-2">{EXAMPLES.map((q) => <Button key={q} size="sm" onClick={() => void ask(q)}>{q}</Button>)}</div>
                </div>}
                {messages.map((m, i) => m.role === "user"
                  ? <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary/20 px-3.5 py-2">{m.content}</div>
                  : <div key={i} className="max-w-[95%]">
                      <Answer text={m.content} sources={m.sources} invalid={i === lastAssistant ? last?.invalid_citations : undefined} onCite={(s) => cite(s, i)} />
                      {m.sources.length > 0 && !m.cited.length && <p className="mt-1 text-xs text-warning">This answer does not cite its sources — check them.</p>}
                      {i === lastAssistant && last && <div className="mt-1 space-y-0.5 text-xs text-muted">
                        {last.warnings.map((w) => <p key={w} className="text-warning">{w}</p>)}
                        {!last.reranked && m.sources.length > 0 && <p>Results are in search order.</p>}
                        {last.query_used !== messages[i - 1]?.content && <p>Searched for: {last.query_used}</p>}
                        {last.invalid_citations.length > 0 && <p className="text-danger">The answer cites sources that do not exist: {last.invalid_citations.join(", ")}</p>}
                      </div>}
                      {m.sources.length > 0 && <Button size="sm" variant="ghost" className="mt-1" onClick={() => { setSelected(i); setActive(null); }}>{m.sources.length} sources</Button>}
                    </div>)}}
                {pending && <>
                  <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary/20 px-3.5 py-2">{pending.question}</div>
                  <div className="max-w-[95%]">
                    {pending.text ? <Answer text={pending.text} sources={pending.sources} onCite={(s) => { setActive(s.n); setClip(clipOf(s)); }} />
                      : pending.state === "streaming" && <p className="animate-pulse text-muted" role="status">{pending.sources.length ? "Writing the answer…" : "Looking through the footage…"}</p>}
                    {pending.state !== "streaming" && <div className="mt-2 space-y-1">
                      <p className={pending.state === "failed" ? "text-danger" : "text-warning"}>{pending.state === "failed" ? pending.error : "Stopped."} This answer was not saved.</p>
                      <Button size="sm" onClick={() => void ask(pending.question)}>Ask again</Button>
                    </div>}
                  </div>
                </>}
                <div ref={bottom} />
                </div>
              </div>
              <form onSubmit={submit} className="border-t border-line p-3">
                <div className="mx-auto flex max-w-3xl gap-2">
                  <Textarea aria-label="Your question" rows={2} maxLength={4000} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={enter} placeholder="Ask about your footage…" />
                  {pending?.state === "streaming"
                    ? <Button onClick={stop} aria-label="Stop"><Square className="size-3.5" />Stop</Button>
                    : <Button type="submit" variant="primary" disabled={!draft.trim()} aria-label="Send"><Send className="size-3.5" /></Button>}
                </div>
                <p className="mx-auto mt-1.5 max-w-3xl text-xs text-muted">Answers use the best matching passages, not all footage. They cannot count how often something happened. Verify with the clips.</p>
              </form>
            </>}
        </Card>

        <Card className="max-h-[75vh] overflow-auto p-2 lg:col-span-2 xl:sticky xl:top-6 xl:col-span-1 xl:max-h-[calc(100vh-8rem)]">
          <h2 className="mb-2 px-1">Sources</h2>
          {!panel.length ? <p className="px-1 text-muted">The clips behind an answer appear here.</p>
            : <div className="space-y-2">{panel.map((s) => <SourceCard key={s.n} source={s} active={active === s.n} onPlay={() => { setActive(s.n); setClip(clipOf(s)); }} />)}</div>}
        </Card>
      </div>

      <ClipDialog clip={clip} onClose={() => setClip(null)} />
      <Picker open={picker !== null} title={picker === "edit" ? "Change attached Knowledge" : "New chat"}
        initial={picker === "edit" ? chat.data?.knowledge_ids ?? [] : []} onClose={() => { setPicker(null); create.reset(); update.reset(); }}
        busy={create.isPending || update.isPending} error={create.error ?? update.error}
        submit={async (ids) => {
          if (picker === "edit") { if (await update.mutateAsync(ids).catch(() => null)) setPicker(null); return; }
          const made = await create.mutateAsync(ids).catch(() => null);
          if (made) { setPicker(null); navigate(`/chat/${made.chat_id}`); }
        }} />
      <Confirm open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete chat" confirmLabel="Delete" busy={remove.isPending} error={remove.error}
        onConfirm={async () => {
          const id = deleting!;
          if (await remove.mutateAsync(id).catch(() => null)) { setDeleting(null); if (id === chatId) navigate("/chat"); }
        }}>
        The conversation will be deleted. Your videos are not affected.
      </Confirm>
    </>
  );
}
