import type { Health } from "@/types/api";
import { ApiError, errorMessage, serverHeaders, tunnelHeaders, unreachableMessage } from "./client";

export function normaliseUrl(input: string): string {
  const url = new URL(input.trim()); // throws on nonsense
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Use an http or https address.");
  return (url.origin + url.pathname).replace(/\/+$/, "");
}

/** Healthy answers 200 and degraded 503, both with the same body. */
export async function fetchHealth(url: string, signal?: AbortSignal): Promise<Health> {
  let response: Response;
  try {
    response = await fetch(`${url}/health`, { signal, headers: tunnelHeaders(url) });
  } catch {
    throw new ApiError(0, unreachableMessage());
  }
  const body = (await response.json().catch(() => null)) as Health | null;
  if (!body || typeof body.status !== "string" || (response.status !== 200 && response.status !== 503)) {
    throw new ApiError(response.status, "That address answers, but it is not a VISION AI server.");
  }
  return body;
}

/** /health needs no key, so a key is tried on a real request before it is accepted. */
export async function checkKey(url: string, key: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${url}/knowledge?limit=1`, { headers: serverHeaders(url, key) });
  } catch {
    throw new ApiError(0, unreachableMessage());
  }
  if (!response.ok) {
    throw new ApiError(response.status, errorMessage(await response.json().catch(() => null), response.status));
  }
}
