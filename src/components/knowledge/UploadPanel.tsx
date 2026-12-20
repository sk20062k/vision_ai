import { RotateCcw, UploadCloud, X } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { Banner, Button, Field, Input, Modal } from "@/components/ui";
import { useUploads } from "@/store/uploads";
import { cn } from "@/utils/cn";
import { bytes, withZone } from "@/utils/format";

const ACCEPTED = [".mp4", ".m4v", ".mov", ".mkv", ".webm", ".avi"];
const LARGE = 2 * 1024 ** 3;
type Picked = { key: string; file: File; camera: string; recorded: string };

export function UploadPanel({ knowledgeId, open, onClose }: { knowledgeId: string; open: boolean; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [camera, setCamera] = useState("");
  const [recorded, setRecorded] = useState("");
  const [over, setOver] = useState(false);
  const add = useUploads((s) => s.add);

  const pick = (files: FileList | null) => {
    const bad: string[] = [];
    const good: Picked[] = [];
    for (const file of Array.from(files ?? [])) {
      if (!ACCEPTED.some((ext) => file.name.toLowerCase().endsWith(ext))) bad.push(`${file.name}: not a supported video type`);
      else if (!file.size) bad.push(`${file.name}: the file is empty`);
      else good.push({ key: crypto.randomUUID(), file, camera, recorded });
    }
    setRejected(bad);
    setPicked((current) => [...current, ...good]);
  };
  const change = (key: string, values: Partial<Picked>) =>
    setPicked((current) => current.map((p) => (p.key === key ? { ...p, ...values } : p)));
  const drop = (event: DragEvent) => { event.preventDefault(); setOver(false); pick(event.dataTransfer.files); };
  const start = () => {
    add(knowledgeId, picked.map((p) => ({
      file: p.file,
      fields: { camera_id: p.camera.trim() || undefined, recorded_at: withZone(p.recorded) || undefined },
    })));
    setPicked([]);
    setRejected([]);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Upload videos" wide
      description="Uploading is only the first step: the server then processes each video.">
      <div className="space-y-3">
        <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
          className={cn("rounded-lg border border-dashed p-6 text-center", over ? "border-primary bg-primary/10" : "border-line")}>
          <UploadCloud className="mx-auto mb-2 size-6 text-muted" aria-hidden />
          <p>Drop videos here, or <button type="button" className="cursor-pointer text-primary underline" onClick={() => input.current?.click()}>choose files</button></p>
          <p className="text-xs text-muted">{ACCEPTED.join(" ")}</p>
          <input ref={input} type="file" multiple hidden accept={ACCEPTED.join(",")}
            onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Camera ID (optional, for new files)">
            {(id) => <Input id={id} value={camera} maxLength={100} placeholder="gate-1" onChange={(e) => setCamera(e.target.value)} />}
          </Field>
          <Field label="Recorded at (optional)" hint="Sent with your time zone.">
            {(id) => <Input id={id} type="datetime-local" step={1} value={recorded} onChange={(e) => setRecorded(e.target.value)} />}
          </Field>
        </div>
        {rejected.length > 0 && <Banner tone="danger">{rejected.map((r) => <p key={r}>{r}</p>)}</Banner>}
        {picked.length > 0 && (
          <ul className="max-h-60 space-y-2 overflow-auto">
            {picked.map((p) => (
              <li key={p.key} className="grid items-center gap-2 rounded-md border border-line p-2 sm:grid-cols-[1fr_8rem_13rem_auto]">
                <div className="min-w-0">
                  <p className="truncate">{p.file.name}</p>
                  <p className={cn("text-xs", p.file.size > LARGE ? "text-warning" : "text-muted")}>
                    {bytes(p.file.size)}{p.file.size > LARGE && " — larger than the server's usual 2 GB limit"}
                  </p>
                </div>
                <Input aria-label={`Camera ID for ${p.file.name}`} value={p.camera} placeholder="camera" onChange={(e) => change(p.key, { camera: e.target.value })} />
                <Input aria-label={`Recorded time for ${p.file.name}`} type="datetime-local" step={1} value={p.recorded} onChange={(e) => change(p.key, { recorded: e.target.value })} />
                <Button size="sm" variant="ghost" aria-label={`Remove ${p.file.name}`} onClick={() => setPicked((c) => c.filter((x) => x.key !== p.key))}><X className="size-3.5" /></Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Close</Button>
          <Button variant="primary" disabled={!picked.length} onClick={start}>Upload {picked.length || ""} video(s)</Button>
        </div>
      </div>
    </Modal>
  );
}

export function UploadProgress({ knowledgeId }: { knowledgeId: string }) {
  const items = useUploads((s) => s.items).filter((i) => i.knowledgeId === knowledgeId);
  const { cancel, retry, clear } = useUploads.getState();
  if (!items.length) return null;
  return (
    <div className="mb-3 rounded-lg border border-line bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <h2>Uploads</h2>
        <Button size="sm" variant="ghost" onClick={() => clear(knowledgeId)}>Clear finished</Button>
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id}>
            <div className="flex items-center gap-2">
              <span className="truncate">{item.file.name}</span>
              <span className={cn("ml-auto text-xs", item.state === "failed" ? "text-danger" : "text-muted")}>
                {item.state === "uploading" ? `${Math.round(item.progress * 100)}% uploaded` : item.message ?? item.state}
              </span>
              {(item.state === "uploading" || item.state === "waiting") && <Button size="sm" variant="ghost" onClick={() => cancel(item.id)}>Cancel</Button>}
              {(item.state === "failed" || item.state === "cancelled") && <Button size="sm" onClick={() => retry(item.id)}><RotateCcw className="size-3" aria-hidden />Retry</Button>}
            </div>
            {item.state === "uploading" && (
              <div className="mt-1 h-1 rounded bg-raised" role="progressbar" aria-label={`Uploading ${item.file.name}`} aria-valuenow={Math.round(item.progress * 100)}>
                <div className="h-1 rounded bg-primary" style={{ width: `${item.progress * 100}%` }} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
