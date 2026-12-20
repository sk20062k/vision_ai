import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type Connection = {
  baseUrl: string | null;
  /** Why the user was sent back to the connect screen. */
  notice: string | null;
  connect: (baseUrl: string) => void;
  disconnect: (notice?: string) => void;
};

// sessionStorage: only the server address is kept, and only for this tab's session.
export const useConnection = create<Connection>()(
  persist(
    (set) => ({
      baseUrl: null,
      notice: null,
      connect: (baseUrl) => set({ baseUrl, notice: null }),
      disconnect: (notice) => set({ baseUrl: null, notice: notice ?? null }),
    }),
    {
      name: "vision-ai-server",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ baseUrl: state.baseUrl }),
    },
  ),
);
