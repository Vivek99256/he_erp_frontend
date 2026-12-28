import { liveDelete, liveGet, livePut } from '@/lib/api/live';
export interface AssistantMessage { role: 'user' | 'assistant'; content: string }

/** The institute, year and term chosen in the header, so figures are for what the user is looking at. */
export interface AssistantScope { institute_id: string; syear: string; term_id: string }

/**
 * Sends the conversation to the assistant and calls `onText` with the reply so far as it arrives.
 * Aborting `signal` (the Stop button) also stops the model. Failures throw an Error with a message to show.
 */
export async function askAssistant(messages: AssistantMessage[], signal: AbortSignal, onText: (reply: string) => void, scope?: AssistantScope): Promise<void> {
  const res = await fetch(scope ? `/api/assistant?${new URLSearchParams({ ...scope })}` : '/api/assistant', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: messages.slice(-8).map((m) => ({ role: m.role, content: m.content.slice(0, 8000) })) }),
  });
  if (!res.ok || !res.body) {
    const json = await res.json().catch(() => null);
    throw new Error(json?.error?.message ?? 'The assistant could not answer. Please try again.');
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let reply = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    // Laravel may print stray whitespace before the body.
    reply = (reply + decoder.decode(value, { stream: true })).trimStart();
    if (reply) onText(reply);
  }
  if (!reply) throw new Error('The assistant sent an empty reply. Please try again.');
}

/** Chat history kept on the server, so it outlives a refresh, a logout or a change of computer. */
export interface SavedChat { id: string; title: string; messages: AssistantMessage[]; updatedAt: number }

export const listChats = () => liveGet<{ data: SavedChat[] }>('assistant/chats').then((r) => r.data);
export const saveChat = ({ id, title, messages, updatedAt }: SavedChat) => livePut(`assistant/chats/${id}`, { title, messages, updatedAt });
export const deleteChat = (id: string) => liveDelete(`assistant/chats/${id}`);
