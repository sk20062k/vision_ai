import { useState, type FormEvent } from "react";
import { checkKey, fetchHealth, normaliseUrl } from "@/api/health";
import { HealthList } from "@/components/layout/HealthList";
import { Banner, Button, Field, Input } from "@/components/ui";
import { queryClient } from "@/hooks/queryClient";
import { useConnection } from "@/store/connection";
import type { Health } from "@/types/api";

// Set VITE_BACKEND_URL when building to point a hosted copy at its usual backend.
const DEFAULT_URL: string = import.meta.env.VITE_BACKEND_URL || "http://127.0.0.1:8770";

export function ConnectForm({ initial, onConnected, submitLabel = "Connect to server" }: {
  initial?: string; onConnected: () => void; submitLabel?: string;
}) {
  const connect = useConnection((s) => s.connect);
  const [url, setUrl] = useState(initial ?? "");
  const [key, setKey] = useState(() => (initial ? useConnection.getState().apiKey : ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<Health | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setHealth(null);
    let address: string;
    try {
      address = normaliseUrl(url || DEFAULT_URL);
    } catch {
      setError("Enter a full address, for example http://127.0.0.1:8770");
      return;
    }
    setBusy(true);
    try {
      const found = await fetchHealth(address);
      setHealth(found);
      const needed = found.auth !== "open";
      if (needed && !key.trim()) {
        setError("This server needs its API key: enter it above.");
        return;
      }
      if (needed) await checkKey(address, key.trim());
      queryClient.clear();
      connect(address, needed ? key.trim() : "");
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
        {(id) => <Input id={id} value={url} placeholder={DEFAULT_URL} inputMode="url"
          onChange={(e) => setUrl(e.target.value)} autoFocus />}
      </Field>
      <Field label="API key" hint="Only if the server asks for one. Kept until you close this tab.">
        {(id) => <Input id={id} type="password" value={key} autoComplete="off" onChange={(e) => setKey(e.target.value)} />}
      </Field>
      {error && <Banner tone="danger">{error}</Banner>}
      <Button type="submit" variant="primary" busy={busy} className="w-full">{submitLabel}</Button>
      {health && <HealthList health={health} />}
    </form>
  );
}
