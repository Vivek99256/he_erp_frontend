'use client';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Button } from './button';
import { Select } from './select';

export function Pagination({ page, pageCount, pageSize, total, onPageChange, onPageSizeChange, sizes = [10, 25, 50] }: { page: number; pageCount: number; pageSize: number; total: number; onPageChange: (p: number) => void; onPageSizeChange?: (s: number) => void; sizes?: number[] }) {
  const from = total === 0 ? 0 : page * pageSize + 1; const to = Math.min(total, (page + 1) * pageSize);
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-text-secondary">
      <p className="tabular" aria-live="polite">Showing <span className="font-medium text-foreground">{from}-{to}</span> of <span className="font-medium text-foreground">{total}</span></p>
      <div className="flex items-center gap-3">
        {onPageSizeChange && <div className="flex items-center gap-2"><span className="hidden sm:inline">Rows</span><Select aria-label="Rows per page" className="w-[5.25rem]" triggerClassName="h-8 w-[5.25rem]" value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))} options={sizes.map((s) => ({ value: String(s), label: String(s) }))} /></div>}
        <span className="tabular">Page {pageCount === 0 ? 0 : page + 1} / {pageCount}</span>
        <div className="flex gap-1">
          <Button variant="outline" size="icon-sm" aria-label="First page" disabled={page <= 0} onClick={() => onPageChange(0)}><ChevronsLeft /></Button>
          <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={page <= 0} onClick={() => onPageChange(page - 1)}><ChevronLeft /></Button>
          <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={page >= pageCount - 1} onClick={() => onPageChange(page + 1)}><ChevronRight /></Button>
          <Button variant="outline" size="icon-sm" aria-label="Last page" disabled={page >= pageCount - 1} onClick={() => onPageChange(pageCount - 1)}><ChevronsRight /></Button>
        </div>
      </div>
    </nav>
  );
}
