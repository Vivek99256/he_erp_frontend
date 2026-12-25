'use client';
import * as React from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-control bg-navy p-4 pr-12 text-[0.7812rem] leading-6 text-[#DCE7FB]"><code>{code}</code></pre>
      <Button variant="ghost" size="icon-sm" aria-label="Copy code" className="absolute right-2 top-2 text-sky hover:bg-white/10 hover:text-white" onClick={() => { navigator.clipboard?.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check /> : <Copy />}</Button>
    </div>
  );
}

/** Documentation unit: live preview + variants + usage + TypeScript example. */
export function DocBlock({ title, usage, preview, code, children }: { title: string; usage: string; preview: React.ReactNode; code: string; children?: React.ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border p-5"><h3 className="text-card-title text-navy">{title}</h3><p className="mt-0.5 text-sm text-subtle">{usage}</p></div>
      <div className="bg-background/50 p-5">{preview}</div>
      {children && <div className="border-t border-border p-5 text-sm text-subtle">{children}</div>}
      <div className="border-t border-border p-4"><CodeBlock code={code} /></div>
    </Card>
  );
}

export function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: React.ReactNode }) {
  return <section id={id} className="scroll-mt-28 space-y-4"><div><h2 className="text-section text-navy">{title}</h2>{description && <p className="text-sm text-subtle">{description}</p>}</div><div className="space-y-4">{children}</div></section>;
}
