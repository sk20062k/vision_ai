import { useEffect, useState, type FormEvent } from "react";
import { knowledge } from "@/api/endpoints";
import { Button, Confirm, ErrorState, Field, Input, Modal, Textarea } from "@/components/ui";
import { useAction } from "@/hooks/queries";
import type { Knowledge } from "@/types/api";

export function KnowledgeForm({ open, onClose, existing, onSaved }: {
  open: boolean; onClose: () => void; existing?: Knowledge; onSaved?: (saved: Knowledge) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const save = useAction(
    () => existing
      ? knowledge.update(existing.knowledge_id, { name, description: description.trim() || null })
      : knowledge.create({ name, description: description.trim() || null }),
    ["knowledge"],
  );
  useEffect(() => {
    if (open) { setName(existing?.name ?? ""); setDescription(existing?.description ?? ""); save.reset(); }
  }, [open, existing?.knowledge_id]); // eslint-disable-line

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    const saved = await save.mutateAsync(undefined).catch(() => null);
    if (saved) { onClose(); onSaved?.(saved); }
  };
  return (
    <Modal open={open} onClose={onClose} title={existing ? "Edit Knowledge" : "Create Knowledge"}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name">{(id) => <Input id={id} value={name} maxLength={100} required autoFocus onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Description (optional)">
          {(id) => <Textarea id={id} rows={3} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
        {save.isError && <ErrorState error={save.error} />}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={save.isPending} disabled={!name.trim()}>{existing ? "Save" : "Create"}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function DeleteKnowledge({ target, onClose, onDeleted }: {
  target: Knowledge | null; onClose: () => void; onDeleted: (summary: string) => void;
}) {
  const remove = useAction((id: string) => knowledge.remove(id), ["knowledge", "videos", "chats", "events", "accidents"]);
  return (
    <Confirm key={target?.knowledge_id} open={Boolean(target)} onClose={() => { remove.reset(); onClose(); }}
      title="Delete Knowledge" confirmLabel="Delete permanently" typeToConfirm={target?.name} busy={remove.isPending} error={remove.error}
      onConfirm={async () => {
        const result = await remove.mutateAsync(target!.knowledge_id).catch(() => null);
        if (result) {
          onClose();
          onDeleted(`Knowledge deleted. ${result.videos_deleted} video(s) permanently deleted, ${result.videos_kept} kept.`);
        }
      }}>
      <p>“{target?.name}” and its {target?.videos} video(s): videos that are only in this Knowledge are
        <strong className="text-danger"> permanently deleted</strong>, with their summaries and clips. This cannot be undone.</p>
    </Confirm>
  );
}
