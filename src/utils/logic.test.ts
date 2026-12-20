import { describe, expect, it } from "vitest";
import { errorMessage, serverHeaders, tunnelHeaders, withQuery } from "@/api/client";
import { normaliseUrl } from "@/api/health";
import { createParser, type ServerEvent } from "@/api/sse";
import type { Stage } from "@/types/api";
import { splitCitations } from "./citations";
import { clock, withZone } from "./format";
import { isWorking, videoState } from "./status";

describe("streaming parser", () => {
  const stream = 'event: sources\ndata: [{"n":1}]\n\nevent: token\ndata: "a\\nb"\n\nevent: done\ndata: {"answer":"x"}\n\n';

  it("survives chunks that end anywhere", () => {
    for (const size of [1, 7, 23, stream.length]) {
      const events: ServerEvent[] = [];
      const feed = createParser((event) => events.push(event));
      for (let i = 0; i < stream.length; i += size) feed(stream.slice(i, i + size));
      expect(events.map((e) => e.event)).toEqual(["sources", "token", "done"]);
      expect(JSON.parse(events[1]!.data)).toBe("a\nb");
    }
  });

  it("waits for the blank line, and accepts CRLF", () => {
    const events: ServerEvent[] = [];
    const feed = createParser((event) => events.push(event));
    feed('event: token\r\ndata: "a"\r\n');
    expect(events).toHaveLength(0);
    feed("\r\n");
    expect(events).toEqual([{ event: "token", data: '"a"' }]);
  });
});

describe("video status", () => {
  const stage = (status: Stage["status"]): Stage => ({ status, attempts: 1, error: null, seconds: null });
  const video = (stages: Parameters<typeof videoState>[0]["stages"], ready = false, failed: never[] | ["index"] = []) =>
    ({ stages, ready_for_chat: ready, failed_stages: failed });

  it("is never ready unless the server says so", () => {
    expect(videoState(video({ scenes: stage("done"), describe: stage("queued") }))).toBe("queued");
    expect(videoState(video({ scenes: stage("running") }))).toBe("processing");
    expect(videoState(video({ text_clips: stage("done"), perceive: stage("running") }, true))).toBe("ready");
    expect(videoState(video({ index: stage("failed") }, true, ["index"]))).toBe("failed");
    expect(videoState(video({}))).toBe("queued");
    expect(isWorking(video({ perceive: stage("queued") }, true))).toBe(true);
  });
});

it("splits citations, including grouped ones", () => {
  expect(splitCitations("A bus [1, 3] left [2].")).toEqual([
    { text: "A bus " }, { cite: 1 }, { cite: 3 }, { text: " left " }, { cite: 2 }, { text: "." },
  ]);
  expect(splitCitations("no [x] here")).toEqual([{ text: "no [x] here" }]);
});

it("formats times and addresses", () => {
  expect(clock(75.9)).toBe("1:15");
  expect(clock(3723)).toBe("1:02:03");
  expect(withZone("2026-12-19T09:00")).toMatch(/^2026-12-19T09:00:00[+-]\d\d:\d\d$/);
  expect(normaliseUrl(" http://127.0.0.1:8770/ ")).toBe("http://127.0.0.1:8770");
  expect(() => normaliseUrl("ftp://x")).toThrow();
  expect(withQuery("/a", { x: 1, y: "", z: undefined, w: null })).toBe("/a?x=1");
  expect(errorMessage({ detail: [{ loc: ["body", "name"], msg: "too short" }] }, 422)).toBe("name: too short");
  expect(errorMessage(null, 500)).toContain("500");
});

it("skips the ngrok warning page only on ngrok addresses", () => {
  expect(tunnelHeaders("https://abc-def.ngrok-free.app")).toEqual({ "ngrok-skip-browser-warning": "1" });
  expect(tunnelHeaders("https://abc.ngrok-free.dev")).not.toEqual({});
  expect(tunnelHeaders("http://127.0.0.1:8770")).toEqual({});
  expect(tunnelHeaders("https://ngrok-free.app.example.com")).toEqual({});
});

it("sends the key only when there is one", () => {
  expect(serverHeaders("http://127.0.0.1:8770", "secret")).toEqual({ "X-API-Key": "secret" });
  expect(serverHeaders("http://127.0.0.1:8770", "")).toEqual({});
});
