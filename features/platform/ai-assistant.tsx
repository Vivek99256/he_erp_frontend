'use client';
import * as React from 'react';
import { Bot, FileText, Send, Sparkles } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import type { CustomProps } from '@/features/engine/types';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast-store';
import { Page } from './shared';

interface Msg { id: number; who: 'user' | 'bot'; text: string }
const CANNED: { match: RegExp; reply: string }[] = [
  { match: /fee|due|pay/i, reply: 'In a live version I would list students with pending fees and the amount due per head. This is a sample reply: no data was read.' },
  { match: /attend|absent/i, reply: 'In a live version I would summarise attendance below 75 percent by division. This is a sample reply: no data was read.' },
  { match: /exam|result|mark/i, reply: 'In a live version I would show the result status for the selected exam. This is a sample reply: no data was read.' },
];
const FALLBACK = 'This is a canned reply. No AI model is connected, so I cannot answer questions about your records yet.';
const SUGGESTED = ['Which students have fees due this month?', 'Show attendance shortage by division', 'When are semester 3 results published?', 'Summarise this week\'s admissions'];

export function AiAssistantScreen({ label }: CustomProps) {
  const [msgs, setMsgs] = React.useState<Msg[]>([
    { id: 1, who: 'user', text: 'Which students have fees due this month?' },
    { id: 2, who: 'bot', text: CANNED[0].reply },
  ]);
  const [draft, setDraft] = React.useState('');
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs]);
  const send = (text: string) => {
    const q = text.trim(); if (!q) return;
    const reply = CANNED.find((c) => c.match.test(q))?.reply ?? FALLBACK;
    setMsgs((m) => [...m, { id: m.length + 1, who: 'user', text: q }, { id: m.length + 2, who: 'bot', text: reply }]); setDraft('');
  };
  return (
    <Page title={label} description="A chat panel for asking about records in plain language.">
      <Alert variant="info" title="Sample conversation" className="mb-4">Replies are written in advance. No model is connected and no records are read.</Alert>
      <Card className="mx-auto flex h-[34rem] max-w-3xl flex-col">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3"><Bot className="size-5 text-primary" aria-hidden /><p className="text-sm font-semibold text-navy">ERP assistant</p><Badge variant="neutral">Sample conversation</Badge></div>
        <div ref={box} className="flex-1 space-y-4 overflow-y-auto p-4" role="log" aria-live="polite" aria-label="Conversation">
          {msgs.map((m) => (
            <div key={m.id} className={cn('flex gap-2.5', m.who === 'user' && 'flex-row-reverse')}>
              {m.who === 'user' ? <Avatar name="You" size="sm" /> : <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Sparkles className="size-4" aria-hidden /></span>}
              <p className={cn('max-w-[80%] rounded-card px-3.5 py-2.5 text-sm', m.who === 'user' ? 'bg-primary text-primary-foreground' : 'bg-background text-foreground')}>{m.text}</p>
            </div>
          ))}
        </div>
        <div className="border-t border-border p-3">
          <div className="mb-2 flex flex-wrap gap-2" aria-label="Suggested prompts">{SUGGESTED.map((s) => <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-border bg-surface px-3 py-1 text-support text-text-secondary transition-colors hover:border-primary hover:text-primary">{s}</button>)}</div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
            <div className="min-w-0 flex-1"><Input aria-label="Message" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask about fees, attendance, exams..." /></div>
            <Button type="submit" size="icon" aria-label="Send message" disabled={!draft.trim()}><Send /></Button>
          </form>
        </div>
      </Card>
    </Page>
  );
}

const SOURCES = [
  { id: 's1', name: 'Prospectus 2026-27', type: 'PDF', chunks: 214, updated: '10 Nov 2026', status: 'Ready to use' },
  { id: 's2', name: 'Academic regulations', type: 'PDF', chunks: 388, updated: '02 Sep 2026', status: 'Ready to use' },
  { id: 's3', name: 'Fee policy and refund rules', type: 'Word', chunks: 76, updated: '28 Nov 2026', status: 'Processing' },
  { id: 's4', name: 'Hostel rules', type: 'PDF', chunks: 0, updated: '14 Dec 2026', status: 'Failed' },
  { id: 's5', name: 'Admission FAQs', type: 'Web page', chunks: 52, updated: '01 Dec 2026', status: 'Ready to use' },
];

export function AiKnowledgeScreen({ label }: CustomProps) {
  const [inc, setInc] = React.useState<Record<string, boolean>>({ s1: true, s2: true, s3: true, s4: false, s5: true });
  const [q, setQ] = React.useState('');
  const [asked, setAsked] = React.useState<string | null>(null);
  return (
    <Page title={label} description="Documents the assistant may read when it answers. Sources are indexed into small passages.">
      <Alert variant="info" className="mb-4">Sample screen. No documents are indexed and the answer below is written in advance.</Alert>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_22rem]">
        <Card className="p-2 sm:p-4">
          <h2 className="mb-3 px-1 text-card-title text-navy">Sources</h2>
          <ul className="divide-y divide-border">{SOURCES.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
              <FileText className="size-5 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{s.name}</p><p className="text-support text-text-secondary">{s.type} - {s.chunks} passages - updated {s.updated}</p></div>
              <StatusBadge status={s.status} />
              <Switch checked={inc[s.id]} disabled={s.status !== 'Ready to use'} onCheckedChange={(v) => setInc((x) => ({ ...x, [s.id]: v }))} aria-label={`Include ${s.name}`} />
            </li>))}</ul>
          <div className="mt-3 flex justify-end"><Button variant="outline" size="sm" onClick={() => toast.info('Add source', 'Sample screen: no server is connected')}>Add source</Button></div>
        </Card>
        <Card className="p-5">
          <h2 className="text-card-title text-navy">Ask the knowledge base</h2>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim()) setAsked(q.trim()); }}>
            <div className="min-w-0 flex-1"><Input aria-label="Question" value={q} onChange={(e) => setQ(e.target.value)} placeholder="What is the refund policy?" /></div>
            <Button type="submit" disabled={!q.trim()}>Ask</Button>
          </form>
          {asked && (
            <div className="mt-4 space-y-2 rounded-control bg-background p-3 text-sm" aria-live="polite">
              <Badge variant="neutral">Sample answer</Badge>
              <p className="text-text-secondary">Question: {asked}</p>
              <p>A live answer would quote the passage that matches and name its source. This answer is written in advance.</p>
              <p className="text-support text-text-secondary">Source: Fee policy and refund rules, section 4</p>
            </div>)}
        </Card>
      </div>
    </Page>
  );
}
