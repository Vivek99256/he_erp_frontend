'use client';
import * as React from 'react';
import { Bold, Code, Eye, Italic, List, ListOrdered, Underline } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { TEXTAREA } from './common';

/** The stored HTML is shown on white paper, as it prints. */
const page = (body: string) => `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>
html{background:#fff;color:#111}body{margin:0;padding:16px;font:14px/1.5 system-ui,Segoe UI,Arial,sans-serif;overflow-wrap:break-word;min-height:60px}
img{max-width:100%;height:auto}table{max-width:100%}
</style></head><body>${body}</body></html>`;

const fit = (frame: HTMLIFrameElement, min: number, max: number) => {
  const body = frame.contentDocument?.body;
  if (body) frame.style.height = `${Math.min(max, Math.max(min, body.scrollHeight + 4))}px`;
};

/** Read-only rendering of stored HTML. The frame cannot run scripts. */
export function HtmlPreview({ html, title, min = 80, max = 640 }: { html: string; title: string; min?: number; max?: number }) {
  return (
    <div className="theme-paper overflow-hidden rounded-control border border-border bg-white">
      <iframe title={title} sandbox="allow-same-origin allow-popups" srcDoc={page(html)} className="block w-full" style={{ height: min }} onLoad={(e) => fit(e.currentTarget, min, max)} />
    </div>
  );
}

/** Prints the given HTML from a hidden frame that cannot run scripts. */
export function printHtml(html: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  frame.onload = () => {
    const w = frame.contentWindow;
    if (!w) return;
    w.focus();
    w.print();
    setTimeout(() => frame.remove(), 60_000);
  };
  frame.srcdoc = page(html);
  document.body.appendChild(frame);
}

/**
 * Edits stored HTML either on the page itself or as source. The value changes only when the user types, so content that
 * is opened and saved untouched keeps its exact source.
 */
export function HtmlEditor({ value, onChange, label, tags }: { value: string; onChange: (html: string) => void; label: string; tags?: readonly string[] }) {
  // a complete document (with its own head) would lose parts in the visual editor, so it is edited as source
  const full = /<(html|head|body)\b/i.test(value);
  const [mode, setMode] = React.useState<'visual' | 'source'>(full ? 'source' : 'visual');
  const [initial, setInitial] = React.useState(value);
  const frame = React.useRef<HTMLIFrameElement>(null);
  const source = React.useRef<HTMLTextAreaElement>(null);
  const change = React.useRef(onChange);
  change.current = onChange;

  const ready = () => {
    const doc = frame.current?.contentDocument;
    if (!doc?.body) return;
    doc.designMode = 'on';
    doc.addEventListener('input', () => change.current(doc.body.innerHTML));
    // links in the content must not navigate away while editing
    doc.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest?.('a')) e.preventDefault(); });
  };

  const command = (name: string, arg?: string) => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    frame.current?.contentWindow?.focus();
    doc.execCommand(name, false, arg);
    change.current(doc.body.innerHTML);
  };

  const insert = (tag: string) => {
    if (mode === 'visual') { command('insertText', `<< ${tag} >>`); return; }
    const el = source.current;
    const text = `&lt;&lt; ${tag} &gt;&gt;`;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + text.length, start + text.length); });
  };

  const show = (next: 'visual' | 'source') => { if (next === 'visual') setInitial(value); setMode(next); };
  const tools = [
    { icon: Bold, name: 'bold', label: 'Bold' }, { icon: Italic, name: 'italic', label: 'Italic' }, { icon: Underline, name: 'underline', label: 'Underline' },
    { icon: List, name: 'insertUnorderedList', label: 'Bulleted list' }, { icon: ListOrdered, name: 'insertOrderedList', label: 'Numbered list' },
  ];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {mode === 'visual' && tools.map((t) => (
            <Button key={t.name} type="button" size="icon-sm" variant="outline" aria-label={t.label} title={t.label} onMouseDown={(e) => e.preventDefault()} onClick={() => command(t.name)}><t.icon /></Button>
          ))}
          {tags && <div className="w-60"><Select aria-label="Insert a field" placeholder="Insert a field" value="" onValueChange={(t) => t && insert(t)} options={tags.map((t) => ({ value: t, label: t }))} /></div>}
        </div>
        <Button type="button" size="sm" variant="ghost" disabled={full} onClick={() => show(mode === 'visual' ? 'source' : 'visual')}>
          {mode === 'visual' ? <><Code className="size-3.5" />Edit HTML</> : <><Eye className="size-3.5" />Edit on page</>}
        </Button>
      </div>
      {mode === 'visual' ? (
        <div className="theme-paper overflow-hidden rounded-control border border-border bg-white">
          <iframe ref={frame} title={label} sandbox="allow-same-origin" srcDoc={page(initial)} onLoad={ready} className="block h-80 w-full" />
        </div>
      ) : (
        <textarea ref={source} aria-label={`${label} (HTML)`} spellCheck={false} className={`${TEXTAREA} h-80 font-mono text-[0.8125rem]`} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
