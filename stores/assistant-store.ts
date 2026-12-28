'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { askAssistant, deleteChat, listChats, saveChat, type AssistantMessage, type AssistantScope } from '@/services/assistant';

/** `owner` is the signed-in user's id, so a shared computer does not show one user's chats to another. */
export interface Chat { id: string; owner: string; title: string; messages: AssistantMessage[]; updatedAt: number; saved?: boolean }

interface AssistantState {
  open: boolean;
  activeId: string | null;
  chats: Chat[];
  /** Chat waiting for a reply (not persisted). */
  pendingId: string | null;
  setOpen: (o: boolean) => void;
  select: (id: string | null) => void;
  /** Brings in the history kept on the server, and sends up chats it does not have yet. */
  sync: (owner: string) => Promise<void>;
  remove: (id: string) => void;
  send: (owner: string, text: string, scope?: AssistantScope) => void;
  regenerate: (scope?: AssistantScope) => void;
  stop: () => void;
}

const MAX_CHATS = 50;
let controller: AbortController | null = null;
/** One write at a time per chat, so an older copy never lands on top of a newer one. */
const writes = new Map<string, Promise<unknown>>();
const queue = (id: string, write: () => Promise<unknown>) => {
  // a failed save is not shown: the chat is still in this browser and goes up with the next sync
  const next = (writes.get(id) ?? Promise.resolve()).then(write).catch(() => undefined);
  writes.set(id, next);
  return next;
};

export const useAssistantStore = create<AssistantState>()(
  persist(
    (set, get) => {
      const append = (id: string, message: AssistantMessage) => set((s) => ({ chats: s.chats.map((c) => (c.id === id ? { ...c, messages: [...c.messages, message], updatedAt: Date.now() } : c)) }));
      const push = (id: string) => queue(id, async () => {
        const chat = get().chats.find((c) => c.id === id);
        if (!chat) return;
        // the server takes up to 200 messages of one chat
        await saveChat({ ...chat, messages: chat.messages.slice(-200) });
        set((s) => ({ chats: s.chats.map((c) => (c.id === id ? { ...c, saved: true } : c)) }));
      });
      const reply = async (id: string, scope?: AssistantScope) => {
        const chat = get().chats.find((c) => c.id === id);
        if (!chat) return;
        const current = (controller = new AbortController());
        set({ pendingId: id });
        let started = false;
        // The reply grows in place: added on the first words, replaced after that.
        const show = (content: string) => {
          if (current.signal.aborted) return;
          if (started) set((s) => ({ chats: s.chats.map((c) => (c.id === id ? { ...c, messages: [...c.messages.slice(0, -1), { role: 'assistant', content }] } : c)) }));
          else append(id, { role: 'assistant', content });
          started = true;
        };
        try {
          await askAssistant(chat.messages, current.signal, show, scope);
        } catch (e) {
          if (!started) show(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
        }
        if (controller === current) set({ pendingId: null });
        void push(id);
      };
      return {
        open: false, activeId: null, chats: [], pendingId: null,
        setOpen: (open) => set({ open }),
        select: (activeId) => set({ activeId }),
        sync: async (owner) => {
          let remote;
          try {
            remote = await listChats();
          } catch {
            return; // no server (sample data), or the table is not there yet: the browser's copy is all there is
          }
          const onServer = new Map(remote.map((c) => [c.id, c]));
          const local = get().chats;
          const others = local.filter((c) => c.owner !== owner);
          // saved before and gone from the server means it was deleted on another computer
          const kept = local.filter((c) => c.owner === owner && (onServer.has(c.id) || !c.saved));
          const merged = new Map<string, Chat>(remote.map((c) => [c.id, { ...c, owner, saved: true }]));
          const unsent: string[] = [];
          for (const c of kept) {
            const theirs = onServer.get(c.id);
            if (!theirs || c.updatedAt > theirs.updatedAt || c.id === get().pendingId) {
              merged.set(c.id, c);
              unsent.push(c.id);
            }
          }
          set({ chats: [...others, ...[...merged.values()].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CHATS)] });
          unsent.filter((id) => id !== get().pendingId).forEach((id) => void push(id));
        },
        remove: (id) => {
          if (get().pendingId === id) get().stop();
          set((s) => ({ chats: s.chats.filter((c) => c.id !== id), activeId: s.activeId === id ? null : s.activeId }));
          void queue(id, () => deleteChat(id));
        },
        send: (owner, text, scope) => {
          const content = text.trim();
          if (!content || get().pendingId) return;
          const message: AssistantMessage = { role: 'user', content };
          const existing = get().chats.find((c) => c.id === get().activeId && c.owner === owner);
          const id = existing?.id ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
          if (existing) append(id, message);
          else set((s) => ({ activeId: id, chats: [{ id, owner, title: content.slice(0, 60), messages: [message], updatedAt: Date.now() }, ...s.chats].slice(0, MAX_CHATS) }));
          void push(id);
          void reply(id, scope);
        },
        regenerate: (scope) => {
          const { activeId, pendingId, chats } = get();
          const chat = chats.find((c) => c.id === activeId);
          if (!chat || pendingId || chat.messages.at(-1)?.role !== 'assistant') return;
          set({ chats: chats.map((c) => (c.id === chat.id ? { ...c, messages: c.messages.slice(0, -1) } : c)) });
          void reply(chat.id, scope);
        },
        stop: () => { controller?.abort(); controller = null; set({ pendingId: null }); },
      };
    },
    { name: 'erp-assistant', partialize: (s) => ({ chats: s.chats, activeId: s.activeId }) },
  ),
);
