import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type Connection = {
  baseUrl: string | null;
  /** Sent with every request when the server requires one; empty for a server without keys. */
  apiKey: string;
  /** Why the user was sent back to the connect screen. */
  notice: string | null;
  connect: (baseUrl: string, apiKey?: string) => void;
  disconnect: (notice?: string) => void;
};

// sessionStorage: the address and key are kept only until the tab is closed.
export const useConnection = create<Connection>()(
  persist(
    (set) => ({
      baseUrl: null,
      apiKey: "",
      notice: null,
      connect: (baseUrl, apiKey = "") => set({ baseUrl, apiKey, notice: null }),
      disconnect: (notice) => set({ baseUrl: null, apiKey: "", notice: notice ?? null }),
    }),
    {
      name: "vision-ai-server",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ baseUrl: state.baseUrl, apiKey: state.apiKey }),
    },
  ),
);
