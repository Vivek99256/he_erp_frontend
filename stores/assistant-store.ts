'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { askAssistant, type AssistantMessage, type AssistantScope } from '@/services/assistant';

/** `owner` is the signed-in user's id, so a shared computer does not show one user's chats to another. */
export interface Chat { id: string; owner: string; title: string; messages: AssistantMessage[]; updatedAt: number }

interface AssistantState {
  open: boolean;
  activeId: string | null;
  chats: Chat[];
  /** Chat waiting for a reply (not persisted). */
  pendingId: string | null;
  setOpen: (o: boolean) => void;
  select: (id: string | null) => void;
  remove: (id: string) => void;
  send: (owner: string, text: string, scope?: AssistantScope) => void;
  regenerate: (scope?: AssistantScope) => void;
  stop: () => void;
}

const MAX_CHATS = 50;
let controller: AbortController | null = null;

export const useAssistantStore = create<AssistantState>()(
  persist(
    (set, get) => {
      const append = (id: string, message: AssistantMessage) => set((s) => ({ chats: s.chats.map((c) => (c.id === id ? { ...c, messages: [...c.messages, message], updatedAt: Date.now() } : c)) }));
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
      };
      return {
        open: false, activeId: null, chats: [], pendingId: null,
        setOpen: (open) => set({ open }),
        select: (activeId) => set({ activeId }),
        remove: (id) => {
          if (get().pendingId === id) get().stop();
          set((s) => ({ chats: s.chats.filter((c) => c.id !== id), activeId: s.activeId === id ? null : s.activeId }));
        },
        send: (owner, text, scope) => {
          const content = text.trim();
          if (!content || get().pendingId) return;
          const message: AssistantMessage = { role: 'user', content };
          const existing = get().chats.find((c) => c.id === get().activeId && c.owner === owner);
          const id = existing?.id ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
          if (existing) append(id, message);
          else set((s) => ({ activeId: id, chats: [{ id, owner, title: content.slice(0, 60), messages: [message], updatedAt: Date.now() }, ...s.chats].slice(0, MAX_CHATS) }));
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
    { name: 'erp-assistant', partialize: (s) => ({ chats: s.chats }) },
  ),
);
