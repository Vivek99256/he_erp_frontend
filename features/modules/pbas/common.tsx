'use client';
import * as React from 'react';
import { Alert } from '@/components/ui/alert';
import { LiveError } from '@/lib/api/live';

export const fieldErrors = (err: unknown): Record<string, string> =>
  (err instanceof LiveError && err.fields ? Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])) : {});

export const LockedNote = () => <Alert variant="warning" title="Data locked">The HOD has locked this data, so records cannot be added, changed or deleted.</Alert>;

export const readBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(new Error('The file could not be read.'));
  r.readAsDataURL(file);
});

const PAGE_CSS = '@page{size:A4;margin:12mm}html,body{background:#fff;margin:0}.print-root>article{border:0!important;box-shadow:none!important;padding:0!important}.print-root .overflow-x-auto{overflow:visible!important}.print-root table{min-width:0!important}tr{break-inside:avoid}';

/**
 * Prints one document only: it is copied into a hidden frame with the app's styles. The frame has no theme attribute,
 * so it always prints on white, and a long document runs over as many pages as it needs.
 */
export function printNode(node: HTMLElement | null, title: string) {
  if (!node) return;
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map((s) => s.outerHTML).join('');
  doc.open();
  doc.write(`<!doctype html><html class="${document.documentElement.className}"><head><meta charset="utf-8"><title></title>${styles}<style>${PAGE_CSS}</style></head><body class="${document.body.className}"><div class="print-root">${node.innerHTML}</div></body></html>`);
  doc.close();
  doc.title = title;
  const print = () => setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60_000);
  }, 150);
  if (doc.readyState === 'complete') print(); else frame.onload = print;
}
