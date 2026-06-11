import { create } from "zustand";

export interface SessionStore {
  gameToken: string | null;
  gameData: Record<string, unknown> | null;
  currencySign: string;
  error: string | null;
  loading: boolean;

  setGameToken: (v: string | null) => void;
  setGameData: (v: Record<string, unknown> | null) => void;
  setCurrencySign: (v: string) => void;
  setError: (v: string | null) => void;
  setLoading: (v: boolean) => void;
}

export const useSessionStore = create<SessionStore>()((set) => ({
  gameToken: null,
  gameData: null,
  currencySign: "$",
  error: null,
  loading: false,

  setGameToken: (v) => set({ gameToken: v }),
  setGameData: (v) => set({ gameData: v }),
  setCurrencySign: (v) => set({ currencySign: v }),
  setError: (v) => set({ error: v }),
  setLoading: (v) => set({ loading: v }),
}));
