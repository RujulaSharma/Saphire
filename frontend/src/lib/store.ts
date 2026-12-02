import { create } from "zustand";
type UI = {
  bagOpen: boolean;
  searchOpen: boolean;
  quickView: string | null;
  toast: string | null;
  openBag: () => void;
  closeBag: () => void;
  setSearch: (value: boolean) => void;
  setQuickView: (value: string | null) => void;
  notify: (message: string) => void;
};
let timeout: ReturnType<typeof setTimeout>;
export const useUI = create<UI>((set) => ({
  bagOpen: false,
  searchOpen: false,
  quickView: null,
  toast: null,
  openBag: () => set({ bagOpen: true }),
  closeBag: () => set({ bagOpen: false }),
  setSearch: (searchOpen) => set({ searchOpen }),
  setQuickView: (quickView) => set({ quickView }),
  notify: (toast) => {
    clearTimeout(timeout);
    set({ toast });
    timeout = setTimeout(() => set({ toast: null }), 4500);
  },
}));
