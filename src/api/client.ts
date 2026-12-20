import { useConnection } from "@/store/connection";

export class ApiError extends Error {
  constructor(
    public status: number, // 0 = the server could not be reached
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** FastAPI's `detail` is a string, or a list of validation problems. */
export function errorMessage(body: unknown, status: number): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((item: { loc?: unknown[]; msg?: string }) => {
        const field = item.loc?.filter((part) => part !== "body" && part !== "query").join(".");
        return field ? `${field}: ${item.msg}` : (item.msg ?? "invalid input");
      })
      .join("; ");
  }
  return `The server answered ${status}.`;
}

export function unreachableMessage(): string {
  return (
    "Cannot reach the server. It may be stopped, the address may be wrong, or it may not allow this page: " +
    `add ${location.origin} to CORS_ORIGINS in the backend's .env and restart it.`
  );
}

/** ngrok's free plan shows browsers a warning page instead of the answer unless this header is sent. */
export function tunnelHeaders(url: string): Record<string, string> {
  return /\.ngrok(-free)?\.(app|dev|io)$/.test(new URL(url).hostname) ? { "ngrok-skip-browser-warning": "1" } : {};
}

/** Headers every request to the connected server carries. */
export function serverHeaders(url: string, key = useConnection.getState().apiKey): Record<string, string> {
  return { ...tunnelHeaders(url), ...(key ? { "X-API-Key": key } : {}) };
}

export function baseUrl(): string {
  const url = useConnection.getState().baseUrl;
  if (!url) throw new ApiError(0, "Not connected to a server.");
  return url;
}

/** Media links from the server are paths, already signed. */
export function mediaUrl(path: string): string {
  return /^https?:/.test(path) ? path : baseUrl() + path;
}

export type Query = Record<string, string | number | boolean | null | undefined>;

export function withQuery(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

export async function send(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    const url = baseUrl();
    response = await fetch(url + path, { ...init, headers: { ...serverHeaders(url), ...init?.headers } });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError(0, unreachableMessage());
  }
  if (!response.ok) {
    const message = errorMessage(await response.json().catch(() => null), response.status);
    // The server refuses this page altogether: go back and say why.
    if (response.status === 401 || response.status === 403) useConnection.getState().disconnect(message);
    throw new ApiError(response.status, message);
  }
  return response;
}

type Options = { method?: string; query?: Query; body?: unknown; signal?: AbortSignal };

export async function request<T>(path: string, { method = "GET", query, body, signal }: Options = {}): Promise<T> {
  const response = await send(withQuery(path, query), {
    method,
    signal,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return (await response.json()) as T;
}
