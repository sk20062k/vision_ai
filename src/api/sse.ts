/** Server-sent events over a POST response, which EventSource cannot do. */
import type { ChatReply, Source } from "@/types/api";
import { send } from "./client";

export type ServerEvent = { event: string; data: string };

/** Feed it text as it arrives; a chunk may end anywhere, so the rest is kept. */
export function createParser(onEvent: (event: ServerEvent) => void) {
  let buffer = "";
  return (chunk: string) => {
    buffer = (buffer + chunk).replace(/\r\n/g, "\n");
    let end: number;
    while ((end = buffer.indexOf("\n\n")) >= 0) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      let event = "message";
      const data: string[] = [];
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
      }
      if (data.length) onEvent({ event, data: data.join("\n") });
    }
  };
}

export type StreamHandlers = {
  onSources: (sources: Source[]) => void;
  onToken: (text: string) => void;
};
export type StreamDone = Omit<ChatReply, "sources">;

/** Resolves with the final checks. Rejects if the answer failed or stopped early (and so was not saved). */
export async function streamMessage(
  chatId: string,
  message: string,
  handlers: StreamHandlers,
  signal: AbortSignal,
): Promise<StreamDone> {
  const response = await send(`/chats/${encodeURIComponent(chatId)}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, stream: true }),
    signal,
  });
  let done: StreamDone | null = null;
  let failure: string | null = null;
  const parse = createParser(({ event, data }) => {
    const value = JSON.parse(data);
    if (event === "sources") handlers.onSources(value as Source[]);
    else if (event === "token") handlers.onToken(value as string);
    else if (event === "done") done = value as StreamDone;
    else if (event === "error") failure = (value as { detail: string }).detail;
  });
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { value, done: finished } = await reader.read();
    if (finished) break;
    parse(decoder.decode(value, { stream: true }));
  }
  if (failure) throw new Error(failure);
  if (!done) throw new Error("The answer stopped early and was not saved.");
  return done;
}
