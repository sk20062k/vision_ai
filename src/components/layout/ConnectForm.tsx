import { useState, type FormEvent } from "react";
import { fetchHealth, normaliseUrl } from "@/api/health";
import { HealthList } from "@/components/layout/HealthList";
import { Banner, Button, Field, Input } from "@/components/ui";
import { queryClient } from "@/hooks/queryClient";
import { useConnection } from "@/store/connection";
import type { Health } from "@/types/api";

const NEEDS_KEY =
  "This server asks for an API key. Set DEFAULT_TENANT in the backend's .env and restart it.";

export function ConnectForm({ initial, onConnected, submitLabel = "Connect to server" }: {
  initial?: string; onConnected: () => void; submitLabel?: string;
}) {
  const connect = useConnection((s) => s.connect);
  const [url, setUrl] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<Health | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setHealth(null);
    let address: string;
    try {
      address = normaliseUrl(url || "http://127.0.0.1:8770");
    } catch {
      setError("Enter a full address, for example http://127.0.0.1:8770");
      return;
    }
    setBusy(true);
    try {
      const found = await fetchHealth(address);
      setHealth(found);
      if (found.auth !== "open") {
        setError(NEEDS_KEY);
        return;
      }
      queryClient.clear();
      connect(address);
      onConnected();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <Field label="Backend API URL">
        {(id) => <Input id={id} value={url} placeholder="http://127.0.0.1:8770" inputMode="url"
          onChange={(e) => setUrl(e.target.value)} autoFocus />}
      </Field>
      {error && <Banner tone="danger">{error}</Banner>}
      <Button type="submit" variant="primary" busy={busy} className="w-full">{submitLabel}</Button>
      {health && <HealthList health={health} />}
    </form>
  );
}
