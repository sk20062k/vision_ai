import { create } from "zustand";
import { uploadVideo, type UploadFields } from "@/api/upload";
import { queryClient } from "@/hooks/queryClient";

export type Upload = {
  id: string;
  knowledgeId: string;
  file: File;
  fields: UploadFields;
  state: "waiting" | "uploading" | "done" | "failed" | "cancelled";
  progress: number;
  message?: string;
};

const AT_ONCE = 2;
const controllers = new Map<string, AbortController>();

type Uploads = {
  items: Upload[];
  add: (knowledgeId: string, files: { file: File; fields: UploadFields }[]) => void;
  cancel: (id: string) => void;
  retry: (id: string) => void;
  clear: (knowledgeId: string) => void;
};

// Kept outside the pages, so that uploads carry on while the user moves around.
export const useUploads = create<Uploads>()((set, get) => {
  const change = (id: string, values: Partial<Upload>) =>
    set((state) => ({ items: state.items.map((item) => (item.id === id ? { ...item, ...values } : item)) }));

  const next = () => {
    const items = get().items;
    const free = AT_ONCE - items.filter((i) => i.state === "uploading").length;
    for (const item of items.filter((i) => i.state === "waiting").slice(0, Math.max(0, free))) void start(item);
  };

  const start = async (item: Upload) => {
    const controller = new AbortController();
    controllers.set(item.id, controller);
    change(item.id, { state: "uploading", progress: 0, message: undefined });
    try {
      const video = await uploadVideo(item.knowledgeId, item.file, item.fields,
        (progress) => change(item.id, { progress }), controller.signal);
      change(item.id, {
        state: "done",
        progress: 1,
        message: video.duplicate ? "Already on the server — added to this Knowledge" : "Uploaded; processing on the server",
      });
      void queryClient.invalidateQueries({ queryKey: ["knowledge"] });
      void queryClient.invalidateQueries({ queryKey: ["videos"] });
    } catch (error) {
      const cancelled = (error as Error).name === "AbortError";
      change(item.id, {
        state: cancelled ? "cancelled" : "failed",
        message: cancelled ? "Cancelled" : (error as Error).message,
      });
    } finally {
      controllers.delete(item.id);
      next();
    }
  };

  return {
    items: [],
    add: (knowledgeId, files) => {
      const added = files.map(({ file, fields }) => ({
        id: crypto.randomUUID(), knowledgeId, file, fields, state: "waiting" as const, progress: 0,
      }));
      set((state) => ({ items: [...state.items, ...added] }));
      next();
    },
    cancel: (id) => {
      controllers.get(id)?.abort();
      if (!controllers.has(id)) change(id, { state: "cancelled", message: "Cancelled" });
    },
    retry: (id) => {
      change(id, { state: "waiting", progress: 0, message: undefined });
      next();
    },
    clear: (knowledgeId) =>
      set((state) => ({
        items: state.items.filter((i) => i.knowledgeId !== knowledgeId || i.state === "uploading" || i.state === "waiting"),
      })),
  };
});

window.addEventListener("beforeunload", (event) => {
  if (useUploads.getState().items.some((i) => i.state === "uploading" || i.state === "waiting")) event.preventDefault();
});
