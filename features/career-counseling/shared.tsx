'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { Loading } from '@/features/hrms/shared';
import { useLive } from '@/hooks/use-live';
import { cn } from '@/lib/utils';

/** Live query for this module; waits until the institute / year choice is valid. */
export function useCareer<T>(key: unknown[], load: () => Promise<T>, enabled = true) {
  const { ready, institute_id, syear, term_id } = useLive();
  return useQuery({ queryKey: ['live', 'career', institute_id, syear, term_id, ...key], queryFn: load, enabled: ready && enabled });
}

export function Loaded<T>({ query, children }: { query: { data?: T; error: Error | null; isPending: boolean; refetch: () => unknown }; children: (data: T) => React.ReactNode }) {
  if (query.error) return <ErrorState description={query.error.message} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <Card><Loading /></Card>;
  return <>{children(query.data as T)}</>;
}

const TAGS = new Set(['P', 'BR', 'UL', 'OL', 'LI', 'B', 'STRONG', 'I', 'EM', 'U', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'DIV', 'SPAN', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'A', 'IMG', 'BLOCKQUOTE', 'HR']);

/** Keeps only plain formatting tags of stored HTML; drops scripts, styles, handlers and non-web links. */
function clean(html: string): string {
  if (typeof window === 'undefined') return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.body.querySelectorAll('script,style,iframe,object,embed,form,noscript,template,svg,math').forEach((el) => el.remove());
  // deepest first, so unwrapping a parent keeps its already cleaned children
  Array.from(doc.body.querySelectorAll('*')).reverse().forEach((el) => {
    if (!TAGS.has(el.tagName)) { el.replaceWith(...Array.from(el.childNodes)); return; }
    Array.from(el.attributes).forEach((a) => {
      const keep = (a.name === 'href' && el.tagName === 'A') || (a.name === 'src' && el.tagName === 'IMG') || ['alt', 'colspan', 'rowspan'].includes(a.name);
      if (!keep || ((a.name === 'href' || a.name === 'src') && !/^(https?:|mailto:|tel:)/i.test(a.value.trim()))) el.removeAttribute(a.name);
    });
    if (el.tagName === 'A') { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
  });
  return doc.body.innerHTML;
}

export function SafeHtml({ html, className }: { html: string; className?: string }) {
  const safe = React.useMemo(() => clean(html), [html]);
  return (
    <div className={cn('text-sm leading-6 [&_a]:text-primary [&_a]:underline [&_h2]:mt-3 [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:font-semibold [&_h4]:mt-2 [&_h4]:font-semibold [&_img]:max-w-full [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-2 [&_table]:w-full [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:p-2 [&_ul]:list-disc [&_ul]:pl-5', className)}
      dangerouslySetInnerHTML={{ __html: safe }} />
  );
}

/** Image from a stored web address, with a plain icon when it is empty or does not load. */
export function Picture({ src, alt, className }: { src?: string | null; alt: string; className: string }) {
  const [failed, setFailed] = React.useState<string | null>(null);
  const url = src?.trim() ?? '';
  if (!/^https?:\/\//i.test(url) || failed === url) {
    return <div className={cn('flex items-center justify-center bg-background text-text-secondary', className)} role="img" aria-label={`${alt}: no image`}><Building2 className="size-8" aria-hidden /></div>;
  }
  // eslint-disable-next-line @next/next/no-img-element -- address is stored in the ERP data
  return <img className={className} src={url} alt={alt} referrerPolicy="no-referrer" onError={() => setFailed(url)} />;
}
