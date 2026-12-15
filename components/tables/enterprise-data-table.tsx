'use client';
import * as React from 'react';
import { flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef, type ColumnFiltersState, type SortingState, type VisibilityState, type RowSelectionState, type Row } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3, Download, FileSpreadsheet, FileText, ListFilter, MoreHorizontal, Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input, SearchInput } from '@/components/ui/input';
import { Select, type Option } from '@/components/ui/select';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Badge } from '@/components/ui/badge';
import { useUIStore } from '@/stores/ui-store';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';

export interface FilterDef { id: string; label: string; type: 'select' | 'text'; options?: Option[] }
export interface RowAction<T> { label: string; icon?: React.ReactNode; destructive?: boolean; onClick: (row: T) => void }
export interface BulkAction<T> { label: string; icon?: React.ReactNode; destructive?: boolean; onClick: (rows: T[]) => void }
export interface ServerQuery { pageIndex: number; pageSize: number; sorting: SortingState; globalFilter: string; columnFilters: ColumnFiltersState }
export interface EnterpriseDataTableProps<T> {
  columns: ColumnDef<T, any>[]; data: T[]; getRowId?: (row: T) => string;
  loading?: boolean; error?: string | null; onRetry?: () => void;
  filters?: FilterDef[]; searchPlaceholder?: string; exportName?: string;
  selectable?: boolean; bulkActions?: BulkAction<T>[]; rowActions?: RowAction<T>[];
  /** Server-side mode: parent owns the data page; table reports query changes. */
  server?: { pageCount: number; total: number; onQueryChange: (q: ServerQuery) => void };
  pageSizes?: number[]; emptyTitle?: string; emptyDescription?: string; toolbarExtra?: React.ReactNode;
}

const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
function download(name: string, mime: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

/**
 * EnterpriseDataTable - the standard ERP grid: search, per-column filters, sort, paginate (client or server),
 * select + bulk actions, column visibility, sticky header, row menu, CSV / Excel export and print.
 */
export function EnterpriseDataTable<T>({ columns, data, getRowId, loading, error, onRetry, filters = [], searchPlaceholder = 'Search...', exportName = 'export', selectable, bulkActions = [], rowActions = [], server, pageSizes = [10, 25, 50], emptyTitle = 'No records found', emptyDescription = 'Try adjusting your search or filters.', toolbarExtra }: EnterpriseDataTableProps<T>) {
  const density = useUIStore((s) => s.density);
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = React.useState('');
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize: pageSizes[0] });
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});

  const allColumns = React.useMemo<ColumnDef<T, any>[]>(() => {
    const cols = [...columns];
    if (selectable) cols.unshift({ id: 'select', enableSorting: false, enableHiding: false, size: 40,
      header: ({ table }) => <Checkbox aria-label="Select all rows on this page" checked={table.getIsAllPageRowsSelected() ? true : table.getIsSomePageRowsSelected() ? 'indeterminate' : false} onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)} />,
      cell: ({ row }) => <Checkbox aria-label="Select row" checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(!!v)} /> });
    if (rowActions.length) cols.push({ id: 'actions', enableSorting: false, enableHiding: false, size: 48, header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Row actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent>{rowActions.map((a) => <DropdownMenuItem key={a.label} destructive={a.destructive} onSelect={() => a.onClick(row.original)}>{a.icon}{a.label}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>) });
    return cols;
  }, [columns, selectable, rowActions]);

  const table = useReactTable({
    data, columns: allColumns, getRowId,
    state: { sorting, columnFilters, globalFilter, pagination, rowSelection, columnVisibility },
    onSortingChange: setSorting, onColumnFiltersChange: (u) => { setColumnFilters(u); setPagination((p) => ({ ...p, pageIndex: 0 })); },
    onGlobalFilterChange: (v) => { setGlobalFilter(v); setPagination((p) => ({ ...p, pageIndex: 0 })); },
    onPaginationChange: setPagination, onRowSelectionChange: setRowSelection, onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getFilteredRowModel: getFilteredRowModel(), getPaginationRowModel: getPaginationRowModel(),
    manualPagination: !!server, manualSorting: !!server, manualFiltering: !!server, pageCount: server?.pageCount,
  });

  React.useEffect(() => { server?.onQueryChange({ ...pagination, sorting, globalFilter, columnFilters }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pagination, sorting, globalFilter, columnFilters]);

  const exportable = table.getAllLeafColumns().filter((c) => c.getIsVisible() && c.id !== 'select' && c.id !== 'actions');
  const exportRows = (server ? table.getRowModel().rows : table.getFilteredRowModel().rows) as Row<T>[];
  const headerOf = (c: (typeof exportable)[number]) => (typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id);
  const matrix = () => [exportable.map(headerOf), ...exportRows.map((r) => exportable.map((c) => r.getValue(c.id)))];
  const exportCsv = () => { download(`${exportName}.csv`, 'text/csv;charset=utf-8', '﻿' + matrix().map((r) => r.map(csvCell).join(',')).join('\n')); toast.success('CSV exported', `${exportRows.length} rows`); };
  const tableHtml = () => `<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-family:Arial;font-size:12px">${matrix().map((r, i) => `<tr>${r.map((c) => (i === 0 ? `<th style="background:#E8F0FF">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('')}</table>`;
  const exportXls = () => { download(`${exportName}.xls`, 'application/vnd.ms-excel', `<html><head><meta charset="utf-8"></head><body>${tableHtml()}</body></html>`); toast.success('Excel file exported', `${exportRows.length} rows`); };
  const print = () => { const w = window.open('', '_blank', 'width=900,height=700'); if (!w) { toast.error('Pop-up blocked', 'Allow pop-ups to print'); return; } w.document.write(`<html><head><title>${esc(exportName)}</title></head><body><h3>${esc(exportName)}</h3>${tableHtml()}</body></html>`); w.document.close(); w.focus(); w.print(); };

  const selected = table.getSelectedRowModel().rows.map((r) => r.original);
  const activeFilters = columnFilters.length;
  const total = server ? server.total : table.getFilteredRowModel().rows.length;
  const pad = density === 'compact' ? 'py-1.5' : 'py-2.5';
  const isEmpty = !loading && !error && table.getRowModel().rows.length === 0;

  return (
    <Card className="overflow-hidden">
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-border p-3">
        <div className="w-full sm:w-64"><SearchInput aria-label="Search table" placeholder={searchPlaceholder} value={globalFilter} onChange={(e) => table.setGlobalFilter(e.target.value)} onClear={() => table.setGlobalFilter('')} /></div>
        {filters.length > 0 && (
          <Popover>
            <PopoverTrigger asChild><Button variant="outline" size="md"><ListFilter />Filters{activeFilters > 0 && <Badge className="ml-0.5 px-1.5">{activeFilters}</Badge>}</Button></PopoverTrigger>
            <PopoverContent className="w-80 space-y-3">
              <div className="flex items-center justify-between"><p className="text-sm font-semibold text-navy">Advanced filters</p>{activeFilters > 0 && <button className="text-support font-medium text-primary hover:underline" onClick={() => table.resetColumnFilters()}>Clear all</button>}</div>
              {filters.map((f) => { const v = (table.getColumn(f.id)?.getFilterValue() as string | undefined) ?? ''; const lid = `flt-${f.id}`; return (
                <div key={f.id} className="space-y-1"><label htmlFor={lid} className="text-support font-medium">{f.label}</label>
                  {f.type === 'select' ? <Select id={lid} value={v || '__all'} onValueChange={(x) => table.getColumn(f.id)?.setFilterValue(x === '__all' ? undefined : x)} options={[{ value: '__all', label: `All ${f.label.toLowerCase()}` }, ...(f.options ?? [])]} />
                    : <Input id={lid} value={v} placeholder={`Filter by ${f.label.toLowerCase()}`} onChange={(e) => table.getColumn(f.id)?.setFilterValue(e.target.value || undefined)} />}</div>); })}
            </PopoverContent>
          </Popover>
        )}
        {columnFilters.map((f) => <Badge key={f.id} variant="default" className="gap-1 pr-1">{filters.find((x) => x.id === f.id)?.label}: {String(f.value)}<button aria-label={`Remove ${f.id} filter`} onClick={() => table.getColumn(f.id)?.setFilterValue(undefined)} className="-my-1 flex size-6 items-center justify-center rounded-full hover:bg-primary/20"><X className="size-3" /></button></Badge>)}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {toolbarExtra}
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline"><Columns3 />Columns</Button></DropdownMenuTrigger>
            <DropdownMenuContent><DropdownMenuLabel>Toggle columns</DropdownMenuLabel>{table.getAllLeafColumns().filter((c) => c.getCanHide()).map((c) => <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(!!v)} onSelect={(e) => e.preventDefault()}>{headerOf(c)}</DropdownMenuCheckboxItem>)}</DropdownMenuContent></DropdownMenu>
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline"><Download />Export</Button></DropdownMenuTrigger>
            <DropdownMenuContent><DropdownMenuItem onSelect={exportCsv}><FileText />Export as CSV</DropdownMenuItem><DropdownMenuItem onSelect={exportXls}><FileSpreadsheet />Export as Excel</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onSelect={print}><Printer />Print</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="no-print flex flex-wrap items-center gap-2 border-b border-primary/20 bg-primary-soft px-4 py-2" role="status">
          <p className="text-sm font-medium text-primary tabular">{selected.length} selected</p>
          {bulkActions.map((a) => <Button key={a.label} size="sm" variant={a.destructive ? 'destructive' : 'outline'} onClick={() => a.onClick(selected)}>{a.icon}{a.label}</Button>)}
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => table.resetRowSelection()}>Clear selection</Button>
        </div>
      )}

      <div className="max-h-[min(68vh,640px)] overflow-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-10 bg-surface">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>{hg.headers.map((h) => {
                const sorted = h.column.getIsSorted();
                return (
                  <th key={h.id} scope="col" aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : h.column.getCanSort() ? 'none' : undefined} style={{ width: h.column.id === 'select' || h.column.id === 'actions' ? h.getSize() : undefined }}
                    className="whitespace-nowrap border-b border-border bg-background/80 px-4 py-2.5 text-left text-support font-semibold uppercase tracking-wide text-text-secondary">
                    {h.isPlaceholder ? null : h.column.getCanSort() ? (
                      <button className="-mx-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 uppercase hover:bg-primary-soft hover:text-primary" onClick={h.column.getToggleSortingHandler()}>
                        {flexRender(h.column.columnDef.header, h.getContext())}{sorted === 'asc' ? <ArrowUp className="size-3.5 text-primary" aria-hidden /> : sorted === 'desc' ? <ArrowDown className="size-3.5 text-primary" aria-hidden /> : <ArrowUpDown className="size-3.5 opacity-50" aria-hidden />}
                      </button>) : flexRender(h.column.columnDef.header, h.getContext())}
                  </th>);
              })}</tr>
            ))}
          </thead>
          <tbody>
            {loading && Array.from({ length: 6 }).map((_, i) => <tr key={i}>{table.getVisibleLeafColumns().map((c) => <td key={c.id} className={cn('border-b border-border px-4', pad)}><Skeleton className="h-4 w-full max-w-[160px]" /></td>)}</tr>)}
            {!loading && !error && table.getRowModel().rows.map((row, ri) => (
              <tr key={row.id} data-selected={row.getIsSelected()} style={{ animationDelay: `${Math.min(ri, 12) * 25}ms` }} className="animate-row-in transition-colors duration-btn hover:bg-primary-soft/40 data-[selected=true]:bg-primary-soft/60">
                {row.getVisibleCells().map((cell) => <td key={cell.id} className={cn('border-b border-border px-4 text-foreground', pad)}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {error && <ErrorState description={error} onRetry={onRetry} />}
        {isEmpty && <EmptyState title={emptyTitle} description={emptyDescription} action={(activeFilters > 0 || globalFilter) ? <Button variant="outline" size="sm" onClick={() => { table.resetColumnFilters(); table.setGlobalFilter(''); }}>Reset filters</Button> : undefined} />}
      </div>
      {!error && <div className="no-print border-t border-border"><Pagination page={pagination.pageIndex} pageCount={Math.max(table.getPageCount(), total === 0 ? 0 : 1)} pageSize={pagination.pageSize} total={total} sizes={pageSizes} onPageChange={(p) => table.setPageIndex(p)} onPageSizeChange={(s) => table.setPagination({ pageIndex: 0, pageSize: s })} /></div>}
    </Card>
  );
}
