import { CheckCircle2, CircleSlash, XCircle } from "lucide-react";
import type { Health } from "@/types/api";

const SERVICES: { key: "mongo" | "qdrant" | "embedder"; label: string }[] = [
  { key: "mongo", label: "Database" }, { key: "qdrant", label: "Search index" }, { key: "embedder", label: "Video model" },
];
const CAPABILITIES: { key: "text_embeddings" | "rerank" | "answer_model"; label: string; missing: string }[] = [
  { key: "text_embeddings", label: "Text embeddings",
    missing: "Videos cannot become ready for chat until the embedding service is configured." },
  { key: "rerank", label: "Reranking", missing: "Answers use search order." },
  { key: "answer_model", label: "Answer model", missing: "Chat is unavailable." },
];

/** Connectivity (can the server reach it) is shown apart from capabilities (is it configured). */
export function HealthList({ health }: { health: Health }) {
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1 text-xs font-medium text-muted">Services</p>
        <ul className="space-y-1">
          {SERVICES.map(({ key, label }) => (
            <li key={key} className="flex items-center gap-2">
              {health[key] === "ok" ? <CheckCircle2 className="size-4 text-success" aria-hidden />
                : <XCircle className="size-4 text-danger" aria-hidden />}
              <span>{label}</span>
              <span className="ml-auto text-xs text-muted">{health[key] === "ok" ? "Reachable" : "Unreachable"}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-muted">AI capabilities</p>
        <ul className="space-y-1.5">
          {CAPABILITIES.map(({ key, label, missing }) => (
            <li key={key}>
              <div className="flex items-center gap-2">
                {health[key] === "set" ? <CheckCircle2 className="size-4 text-primary" aria-hidden />
                  : <CircleSlash className="size-4 text-warning" aria-hidden />}
                <span>{label}</span>
                <span className="ml-auto text-xs text-muted">{health[key] === "set" ? "Configured" : "Not set"}</span>
              </div>
              {health[key] !== "set" && <p className="ml-6 text-xs text-warning">{missing}</p>}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-muted">“Configured” does not test that the service answers.</p>
      </div>
    </div>
  );
}
