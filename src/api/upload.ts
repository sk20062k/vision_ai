/** XMLHttpRequest, because fetch cannot report how much of an upload has been sent. */
import type { Video } from "@/types/api";
import { ApiError, baseUrl, errorMessage, serverHeaders, unreachableMessage } from "./client";

export type UploadFields = { camera_id?: string; recorded_at?: string };

export function uploadVideo(
  knowledgeId: string,
  file: File,
  fields: UploadFields,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<Video & { duplicate: boolean }> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("video", file);
    if (fields.camera_id) form.append("camera_id", fields.camera_id);
    if (fields.recorded_at) form.append("recorded_at", fields.recorded_at);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${baseUrl()}/knowledge/${encodeURIComponent(knowledgeId)}/videos`);
    for (const [name, value] of Object.entries(serverHeaders(baseUrl()))) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* handled below */
      }
      if (xhr.status === 201 && body) resolve(body as Video & { duplicate: boolean });
      else reject(new ApiError(xhr.status, errorMessage(body, xhr.status)));
    };
    xhr.onerror = () => reject(new ApiError(0, unreachableMessage()));
    xhr.onabort = () => reject(new DOMException("cancelled", "AbortError"));
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}
