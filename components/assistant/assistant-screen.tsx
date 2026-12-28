'use client';
import * as React from 'react';
import * as D from '@radix-ui/react-dialog';
import { ArrowUp, Check, Copy, Mic, PanelLeft, Plus, RefreshCw, Search, Sparkles, Square, SquarePen, Trash2, X } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { useLive } from '@/hooks/use-live';
import { useSession } from '@/hooks/use-session';
import { useAssistantStore, type Chat } from '@/stores/assistant-store';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';

const SUGGESTIONS = ['How do I mark attendance?', 'How do I admit a new student?', 'Where can I see fee reports?', 'How do I create a timetable?'];

const iconButton = 'flex size-9 shrink-0 items-center justify-center rounded-control text-text-secondary transition-colors duration-btn hover:bg-primary-soft hover:text-primary disabled:pointer-events-none disabled:opacity-40';
const sideRow = 'flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-sm transition-colors duration-btn hover:bg-primary-soft hover:text-primary';

/** Chats grouped by age, newest first. */
function groupChats(chats: Chat[]) {
  const today = new Date().setHours(0, 0, 0, 0);
  const day = 86_400_000;
  const groups: [string, number][] = [['Today', today], ['Yesterday', today - day], ['Previous 7 days', today - 7 * day], ['Older', 0]];
  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
  return groups.map(([label, from], i) => ({ label, chats: sorted.filter((c) => c.updatedAt >= from && (i === 0 || c.updatedAt < groups[i - 1]![1])) })).filter((g) => g.chats.length);
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { toast.error('Could not copy'); }
  };
  return <button type="button" onClick={copy} className={cn(iconButton, 'size-8')} aria-label="Copy" title="Copy">{copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}</button>;
}

/** The model marks important words with **double stars**; show them bold. */
const withBold = (text: string) => text.split(/\*\*([^*\n]+)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

/** Full-screen chat: history sidebar, centred conversation and composer, in the design-system colours (which also cover dark mode). */
export function AssistantScreen() {
  const { open, setOpen, chats, activeId, pendingId, select, remove, send, regenerate, stop, sync } = useAssistantStore();
  const user = useSession().data?.user;
  const owner = user?.id ?? '';
  React.useEffect(() => { if (open && owner) void sync(owner); }, [open, owner, sync]);
  const live = useLive();
  const scope = live.ready ? { institute_id: String(live.institute_id), syear: String(live.syear), term_id: String(live.term_id) } : undefined;
  const [draft, setDraft] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [sidebar, setSidebar] = React.useState(true);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const endRef = React.useRef<HTMLDivElement>(null);

  const mine = chats.filter((c) => c.owner === owner);
  const chat = mine.find((c) => c.id === activeId);
  const groups = groupChats(mine.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase())));
  const busy = !!pendingId;

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); setOpen(!useAssistantStore.getState().open); } };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  // On a phone the sidebar covers the chat, so it starts closed there.
  React.useEffect(() => { if (open) setSidebar(window.innerWidth >= 768); }, [open]);
  React.useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [open, activeId, chat?.messages.length, chat?.messages.at(-1)?.content, pendingId]);
  React.useEffect(() => {
    const el = inputRef.current;
    if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 200)}px`; }
  }, [draft, open, chat?.id]);

  const closeOnPhone = () => { if (window.innerWidth < 768) setSidebar(false); };
  const openChat = (id: string | null) => { select(id); setDraft(''); closeOnPhone(); inputRef.current?.focus(); };
  const submit = (text: string) => { if (!owner || busy || !text.trim()) return; send(owner, text, scope); setDraft(''); };

  const composer = (
    <div className="mx-auto w-full max-w-3xl">
      <form onSubmit={(e) => { e.preventDefault(); submit(draft); }} className="rounded-card border border-border bg-surface p-2.5 shadow-raised transition-colors duration-btn focus-within:border-primary">
        <textarea
          ref={inputRef} autoFocus rows={1} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Message the assistant" placeholder="Ask anything"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(draft); } }}
          className="block max-h-[200px] w-full resize-none bg-transparent px-2.5 py-1.5 text-base leading-6 outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <div className="flex items-center justify-between pt-1">
          <button type="button" disabled className={iconButton} aria-label="Attach file (coming soon)" title="Attach file (coming soon)"><Plus className="size-5" aria-hidden /></button>
          <div className="flex items-center gap-1">
            <button type="button" disabled className={iconButton} aria-label="Voice input (coming soon)" title="Voice input (coming soon)"><Mic className="size-5" aria-hidden /></button>
            {busy ? (
              <button type="button" onClick={stop} className="flex size-9 items-center justify-center rounded-control bg-primary text-primary-foreground hover:bg-primary-hover" aria-label="Stop generating" title="Stop"><Square className="size-3.5 fill-current" aria-hidden /></button>
            ) : (
              <button type="submit" disabled={!draft.trim() || !owner} className="flex size-9 items-center justify-center rounded-control bg-primary text-primary-foreground transition-colors duration-btn hover:bg-primary-hover disabled:opacity-40" aria-label="Send message" title="Send"><ArrowUp className="size-5" aria-hidden /></button>
            )}
          </div>
        </div>
      </form>
    </div>
  );

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Portal>
        {/* Radix locks page scrolling from the overlay; the content covers it completely. */}
        <D.Overlay className="fixed inset-0 z-[89]" />
        <D.Content
          aria-describedby={undefined}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopPropagation(); setSidebar(true); setTimeout(() => searchRef.current?.focus()); } }}
          onOpenAutoFocus={(e) => { e.preventDefault(); inputRef.current?.focus(); }}
          className="no-print fixed inset-0 z-[90] flex bg-surface text-foreground outline-none animate-in fade-in-0"
        >
          <D.Title className="sr-only">ERP Assistant</D.Title>

          {sidebar && (
            <>
              <button type="button" className="absolute inset-0 z-10 bg-navy/40 md:hidden" aria-label="Close sidebar" onClick={() => setSidebar(false)} />
              <aside className="absolute inset-y-0 left-0 z-20 flex w-[16.25rem] shrink-0 flex-col border-r border-border bg-background md:static">
                <div className="flex items-center justify-between px-2 pt-2">
                  <span className="ml-1 flex size-8 items-center justify-center rounded-[9px] bg-navy text-primary-foreground"><Sparkles className="size-4" aria-hidden /></span>
                  <button type="button" onClick={() => setSidebar(false)} className={iconButton} aria-label="Close sidebar" title="Close sidebar"><PanelLeft className="size-5" aria-hidden /></button>
                </div>
                <div className="px-2 pt-2">
                  <button type="button" onClick={() => openChat(null)} className={sideRow}><SquarePen className="size-4" aria-hidden />New chat</button>
                  <label className={cn(sideRow, 'cursor-text')}>
                    <Search className="size-4 shrink-0" aria-hidden />
                    <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats" aria-label="Search chats" className="min-w-0 flex-1 bg-transparent outline-none focus-visible:ring-0 focus-visible:ring-offset-0" />
                  </label>
                </div>
                <nav aria-label="Chat history" className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 pt-3">
                  {groups.map((g) => (
                    <div key={g.label} className="mb-4">
                      <p className="px-2.5 pb-1 text-xs font-medium text-text-secondary">{g.label}</p>
                      {g.chats.map((c) => (
                        <div key={c.id} className={cn('group flex items-center rounded-control hover:bg-primary-soft', c.id === chat?.id && 'bg-primary-soft font-semibold text-primary')}>
                          <button type="button" onClick={() => openChat(c.id)} aria-current={c.id === chat?.id} className="min-w-0 flex-1 truncate px-2.5 py-2 text-left text-sm">{c.title}</button>
                          <button type="button" onClick={() => remove(c.id)} className={cn(iconButton, 'size-8 opacity-100 md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100')} aria-label={`Delete chat: ${c.title}`} title="Delete"><Trash2 className="size-4" aria-hidden /></button>
                        </div>
                      ))}
                    </div>
                  ))}
                  {!groups.length && <p className="px-2.5 text-sm text-text-secondary">{query ? 'No chats found' : 'No chats yet'}</p>}
                </nav>
                <div className="flex items-center gap-2.5 border-t border-border px-4 py-3">
                  <Avatar name={user?.name ?? 'User'} size="sm" />
                  <span className="min-w-0 leading-tight"><span className="block truncate text-sm font-medium">{user?.name}</span><span className="block truncate text-xs text-text-secondary">{user?.roleLabel}</span></span>
                </div>
              </aside>
            </>
          )}

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-14 shrink-0 items-center gap-1 border-b border-border px-2">
              {!sidebar && (
                <>
                  <button type="button" onClick={() => setSidebar(true)} className={iconButton} aria-label="Open sidebar" title="Open sidebar"><PanelLeft className="size-5" aria-hidden /></button>
                  <button type="button" onClick={() => openChat(null)} className={iconButton} aria-label="New chat" title="New chat"><SquarePen className="size-5" aria-hidden /></button>
                </>
              )}
              <span className="px-2 font-display text-card-title text-navy">ERP Assistant</span>
              <D.Close className={cn(iconButton, 'ml-auto')} aria-label="Close assistant" title="Close (Esc)"><X className="size-5" aria-hidden /></D.Close>
            </div>

            {chat ? (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto px-4">
                  <div className="mx-auto w-full max-w-3xl space-y-6 py-4 text-base leading-7" aria-live="polite">
                    {chat.messages.map((m, i) => m.role === 'user' ? (
                      <div key={i} className="group flex flex-col items-end">
                        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-card bg-primary-soft px-4 py-2.5 md:max-w-[70%]">{m.content}</div>
                        <div className="md:opacity-0 md:focus-within:opacity-100 md:group-hover:opacity-100"><CopyButton text={m.content} /></div>
                      </div>
                    ) : (
                      <div key={i}>
                        <div className="whitespace-pre-wrap break-words">{withBold(m.content)}</div>
                        <div className="-ml-2 mt-1 flex">
                          <CopyButton text={m.content} />
                          {i === chat.messages.length - 1 && !busy && <button type="button" onClick={() => regenerate(scope)} className={cn(iconButton, 'size-8')} aria-label="Regenerate reply" title="Regenerate"><RefreshCw className="size-4" aria-hidden /></button>}
                        </div>
                      </div>
                    ))}
                    {pendingId === chat.id && chat.messages.at(-1)?.role === 'user' && <div role="status" aria-label="Assistant is replying"><span className="block size-3 animate-pulse rounded-full bg-primary" /></div>}
                    <div ref={endRef} />
                  </div>
                </div>
                <div className="shrink-0 px-4">{composer}</div>
                <p className="shrink-0 px-4 py-2 text-center text-xs text-text-secondary">ERP Assistant can make mistakes. Check important information.</p>
              </>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 pb-20">
                <h2 className="mb-7 text-center text-page">What can I help with?</h2>
                {composer}
                <div className="mt-4 flex max-w-3xl flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => submit(s)} disabled={busy} className="rounded-control border border-border bg-surface px-3.5 py-2 text-sm text-text-secondary transition-colors duration-btn hover:border-sky hover:text-primary disabled:opacity-40">{s}</button>)}
                </div>
              </div>
            )}
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
