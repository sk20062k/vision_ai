import { useQuery } from "@tanstack/react-query";
import { Pencil, Printer } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { accidents as api, type AccidentCorrection } from "@/api/endpoints";
import { mediaUrl } from "@/api/client";
import { Badge, Banner, Button, Card, ErrorState, Field, Input, Loading, Modal, PageHeader, Select, Textarea } from "@/components/ui";
import { Player, ReviewBadge, Thumb, type PlayerHandle } from "@/components/video/media";
import { useAction, useVideo } from "@/hooks/queries";
import type { Accident, AccidentFields, Fact, Participant, ReviewStatus } from "@/types/api";
import { clock, words } from "@/utils/format";
import { ACCIDENT_WARNING, COLLISIONS, ROAD_USERS } from "./Accidents";

const CHOICES = {
  person_on_ground: ["yes", "no", "unknown"], vehicle_overturned: ["yes", "no", "unknown"], smoke_or_fire: ["yes", "no", "unknown"],
  weather: ["clear", "rain", "fog", "snow", "unknown"], light: ["day", "night", "dusk_or_dawn", "unknown"],
  road: ["junction", "highway", "city_street", "parking", "other", "unknown"],
} as const;
type Choice = keyof typeof CHOICES;
const SOURCE = { model: "AI model", tracker: "Tracker", person: "Reviewer" } as const;

const Source = ({ fact }: { fact: Fact<unknown> }) => <Badge tone={fact.source === "person" ? "success" : "info"}>{SOURCE[fact.source]}</Badge>;

function describe(name: keyof AccidentFields, fields: AccidentFields): string {
  if (name === "participants") {
    const list = fields.participants.value;
    if (!list.length) return "Unknown";
    const who = (p: Participant) => [p.colour !== "unknown" ? p.colour : "", p.type.replace(/_/g, " ")].filter(Boolean).join(" ");
    return list.map((p) => `${who(p).replace(/^./, (c) => c.toUpperCase())}${p.action ? ` — ${p.action}` : ""}`).join("; ");
  }
  if (name === "tracked_road_users") {
    const list = fields.tracked_road_users.value;
    return list.length ? list.map((t) => `${words(t.type)} (track ${t.track_id})`).join(", ") : "None identified";
  }
  return words(String(fields[name].value));
}

function EditForm({ accident, open, onClose, currentTime }: { accident: Accident; open: boolean; onClose: () => void; currentTime: () => number }) {
  const start = () => ({
    impact_time: String(accident.impact_time),
    collision_type: accident.fields.collision_type.value as string,
    participants: accident.fields.participants.value.map((p) => ({ ...p })) as Participant[],
    ...(Object.fromEntries(Object.keys(CHOICES).map((k) => [k, accident.fields[k as Choice].value])) as Record<Choice, string>),
  });
  const [form, setForm] = useState(start);
  const save = useAction((changes: AccidentCorrection) => api.update(accident.accident_id, changes), ["accidents"]);
  useEffect(() => { if (open) { setForm(start()); save.reset(); } }, [open]); // eslint-disable-line

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const before = start();
    // Send only what was changed, so untouched fields keep their source.
    const changes: Record<string, unknown> = {};
    if (form.impact_time !== before.impact_time) changes.impact_time = Number(form.impact_time);
    if (form.collision_type !== before.collision_type) changes.collision_type = form.collision_type;
    if (JSON.stringify(form.participants) !== JSON.stringify(before.participants)) changes.participants = form.participants;
    for (const key of Object.keys(CHOICES) as Choice[]) if (form[key] !== before[key]) changes[key] = form[key];
    if (!Object.keys(changes).length) return onClose();
    if (await save.mutateAsync(changes as AccidentCorrection).catch(() => null)) onClose();
  };
  const person = (i: number, values: Partial<Participant>) =>
    setForm((f) => ({ ...f, participants: f.participants.map((p, j) => (i === j ? { ...p, ...values } : p)) }));

  return (
    <Modal open={open} onClose={onClose} title="Edit details" description="What you save is marked as entered by a reviewer and is never overwritten by reprocessing." wide>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Impact time (seconds)">{(id) => <div className="flex gap-1"><Input id={id} type="number" step="0.1" min="0" required value={form.impact_time} onChange={(e) => setForm({ ...form, impact_time: e.target.value })} />
            <Button size="sm" title="Use current player time" onClick={() => setForm({ ...form, impact_time: currentTime().toFixed(1) })}>Use player</Button></div>}</Field>
          <Field label="Collision type">{(id) => <Select id={id} value={form.collision_type} onChange={(e) => setForm({ ...form, collision_type: e.target.value })}>{COLLISIONS.map((c) => <option key={c} value={c}>{words(c)}</option>)}</Select>}</Field>
          {(Object.keys(CHOICES) as Choice[]).map((key) => (
            <Field key={key} label={words(key)}>{(id) => <Select id={id} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}>{CHOICES[key].map((c) => <option key={c} value={c}>{words(c)}</option>)}</Select>}</Field>))}
        </div>
        <fieldset>
          <legend className="mb-1 text-xs font-medium text-muted">Participants (at most 8)</legend>
          <div className="space-y-1.5">{form.participants.map((p, i) => (
            <div key={i} className="grid gap-1.5 sm:grid-cols-[10rem_7rem_1fr_auto]">
              <Select aria-label="Type" value={p.type} onChange={(e) => person(i, { type: e.target.value as Participant["type"] })}>{ROAD_USERS.map((c) => <option key={c} value={c}>{words(c)}</option>)}</Select>
              <Input aria-label="Colour" maxLength={40} value={p.colour} onChange={(e) => person(i, { colour: e.target.value })} />
              <Input aria-label="Action" maxLength={300} value={p.action} onChange={(e) => person(i, { action: e.target.value })} />
              <Button size="sm" variant="ghost" onClick={() => setForm({ ...form, participants: form.participants.filter((_, j) => j !== i) })}>Remove</Button>
            </div>))}</div>
          <Button size="sm" className="mt-1.5" disabled={form.participants.length >= 8} onClick={() => setForm({ ...form, participants: [...form.participants, { type: "unknown", colour: "unknown", action: "" }] })}>Add participant</Button>
        </fieldset>
        {save.isError && <ErrorState error={save.error} />}
        <div className="flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" busy={save.isPending}>Save changes</Button></div>
      </form>
    </Modal>
  );
}

export function AccidentDetail() {
  const id = useParams().accidentId!;
  const accident = useQuery({ queryKey: ["accidents", id], queryFn: () => api.get(id) });
  const report = useQuery({ queryKey: ["accidents", id, "report"], queryFn: () => api.report(id) });
  const video = useVideo(accident.data?.video_id);
  const player = useRef<PlayerHandle>(null);
  const [source, setSource] = useState<{ kind: "original" | "annotated" | "clip"; path?: string; label?: string }>({ kind: "original" });
  const [jump, setJump] = useState<number>();
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => setNote(accident.data?.note ?? ""), [accident.data?.note]);
  const review = useAction((body: { status: ReviewStatus; note: string }) => api.update(id, body), ["accidents"]);

  if (accident.isLoading || report.isLoading) return <Loading rows={6} />;
  if (accident.isError) return <ErrorState error={accident.error} retry={accident.refetch} />;
  if (report.isError) return <ErrorState error={report.error} retry={report.refetch} />;
  const a = accident.data!;
  const r = report.data!;

  const seek = (seconds: number) => {
    if (source.kind === "original" && player.current) return player.current.seek(seconds, true);
    setJump(seconds);
    setSource({ kind: "original" });
  };
  // A link lives an hour: fetch a fresh one right before opening the printable page.
  const print = async () => {
    const tab = window.open("", "_blank");
    const fresh = await accident.refetch();
    if (tab && fresh.data) { tab.opener = null; tab.location.href = mediaUrl(fresh.data.report_url); }
  };
  const path = source.kind === "annotated" ? r.annotated_url : source.kind === "clip" ? source.path! : video.data?.stream_url;

  return (
    <>
      <PageHeader title={a.title} description={`${a.filename} · impact at ${clock(a.impact_time)}`}
        actions={<><Link className="self-center text-primary hover:underline" to="/accidents">All accidents</Link><Button onClick={print}><Printer className="size-3.5" aria-hidden />Print report</Button></>} />
      <div className="mb-3"><Banner>{ACCIDENT_WARNING}</Banner></div>
      <div className="grid items-start gap-3 lg:grid-cols-2 2xl:grid-cols-[18rem_1fr_24rem]">
        <Card className="order-2 space-y-2 p-3 2xl:order-1">
          <div className="flex items-center justify-between"><h2>Facts</h2><ReviewBadge status={a.status} /></div>
          <ul className="space-y-2">{(Object.keys(a.fields) as (keyof AccidentFields)[]).map((name) => {
            const fact = a.fields[name];
            return (
              <li key={name} className="border-b border-line pb-1.5 last:border-0">
                <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted">{words(name)}</span><Source fact={fact} /></div>
                <p>{describe(name, a.fields)}</p>
                {fact.evidence && <button type="button" className="cursor-pointer text-xs text-primary" onClick={() => seek(fact.evidence!.start)}>Evidence at {clock(fact.evidence.start)}</button>}
              </li>);
          })}</ul>
          <Button onClick={() => setEditing(true)}><Pencil className="size-3.5" aria-hidden />Edit details</Button>
        </Card>

        <div className="order-1 min-w-0 space-y-3 lg:col-span-2 2xl:order-2 2xl:col-span-1">
          <div className="flex flex-wrap gap-1">
            <Button size="sm" variant={source.kind === "original" ? "primary" : "secondary"} onClick={() => { setJump(undefined); setSource({ kind: "original" }); }}>Original</Button>
            <Button size="sm" variant={source.kind === "annotated" ? "primary" : "secondary"} onClick={() => setSource({ kind: "annotated" })}>Tracked road users</Button>
            {r.timeline.map((t) => <Button key={t.phase} size="sm" variant={source.label === t.phase && source.kind === "clip" ? "primary" : "secondary"} onClick={() => setSource({ kind: "clip", path: t.clip_url, label: t.phase })}>{words(t.phase)} clip</Button>)}
          </div>
          {path ? <Player ref={source.kind === "original" ? player : undefined} key={source.kind + (source.label ?? "")} path={path}
              startAt={source.kind === "original" ? jump ?? Math.max(0, a.impact_time - 3) : undefined} autoPlay={source.kind !== "original"}
              onExpired={() => { void video.refetch(); void report.refetch(); }} /> : <Loading rows={4} />}
          {source.kind === "annotated" && <p className="text-xs text-muted">The first load takes a moment while the server draws it. Red boxes touched another road user near the impact.</p>}
          <div className="grid grid-cols-3 gap-2">{r.keyframes.map((k) => (
            <button key={k.label} type="button" className="cursor-pointer text-left" onClick={() => seek(k.time)}>
              <Thumb path={k.url} className="h-24 w-full" alt={k.label} /><span className="text-xs text-muted">{words(k.label)} · {clock(k.time)}</span>
            </button>))}</div>
          <Card className="space-y-2 p-3">
            <Field label="Reviewer note">{(fieldId) => <Textarea id={fieldId} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
            {review.isError && <ErrorState error={review.error} />}
            <div className="flex flex-wrap gap-2">
              <Button variant="success" busy={review.isPending} onClick={() => review.mutate({ status: "confirmed", note })}>Confirm accident</Button>
              <Button variant="danger" busy={review.isPending} onClick={() => review.mutate({ status: "rejected", note })}>Reject</Button>
              <Button busy={review.isPending} onClick={() => review.mutate({ status: a.status, note })}>Save note</Button>
            </div>
          </Card>
        </div>

        <Card className="order-3 space-y-3 p-3">
          <div><h2>What the AI model saw</h2><p className="mt-1">{r.what_the_model_saw}</p></div>
          {r.timeline.map((t) => <div key={t.phase}><h2>{words(t.phase)}</h2><p className="mt-0.5 text-muted">{t.text ?? "No description."}</p></div>)}
          <div><h2>What is uncertain</h2><ul className="mt-1 list-disc pl-4 text-warning">{r.uncertain.map((u) => <li key={u}>{u}</li>)}{!r.uncertain.length && <li>Nothing noted.</li>}</ul></div>
          <p className="text-xs text-muted">{r.not_claimed}</p>
        </Card>
      </div>
      <EditForm accident={a} open={editing} onClose={() => setEditing(false)} currentTime={() => player.current?.time() ?? a.impact_time} />
    </>
  );
}
