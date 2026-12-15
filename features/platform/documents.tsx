'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, File, FileImage, FileSpreadsheet, FileText, Folder, Trash2, Upload } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { dateBetween, facultyName, fmtDate, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';
import { BASE_DATE, Page, sampleToast } from './shared';

const FOLDERS = ['Admissions', 'Student records', 'HR', 'Finance', 'Policies', 'Certificates'] as const;
const TYPES = ['PDF', 'Spreadsheet', 'Image', 'Word'] as const;
const NAMES: Record<string, string[]> = {
  Admissions: ['Prospectus 2026-27', 'Merit list round 2', 'Application form template', 'Entrance result sheet'],
  'Student records': ['Transfer certificate format', 'Bonafide template', 'Caste certificate checklist', 'Migration form'],
  HR: ['Faculty appointment letter', 'Leave policy 2026', 'Payroll input sheet', 'Experience letter format'],
  Finance: ['Fee structure 2026-27', 'Audit report Q2', 'Scholarship disbursement', 'Vendor agreement'],
  Policies: ['Anti-ragging policy', 'Attendance regulations', 'Hostel rules', 'Library code of conduct'],
  Certificates: ['Course completion template', 'Sports certificate', 'Merit certificate', 'NCC certificate'],
};
const ext = { PDF: 'pdf', Spreadsheet: 'xlsx', Image: 'png', Word: 'docx' } as const;
const TypeIcon = ({ t }: { t: string }) => { const I = t === 'PDF' ? FileText : t === 'Spreadsheet' ? FileSpreadsheet : t === 'Image' ? FileImage : File; return <I className="size-4 text-primary" aria-hidden />; };

interface Doc { id: string; name: string; folder: string; type: string; size: string; by: string; date: string; status: string }

export function DocumentsScreen({ label }: CustomProps) {
  const [docs, setDocs] = React.useState<Doc[]>(() => {
    const r = rngFor('platform|documents');
    return FOLDERS.flatMap((f) => NAMES[f].map((n) => { const type = r.pick(TYPES); return { id: '', name: `${n}.${ext[type]}`, folder: f, type, size: `${r.int(40, 4800)} KB`, by: facultyName(r), date: dateBetween(r, '2026-03-01', '2026-12-12'), status: r.weighted(['Verified', 'Pending', 'Expired'], [8, 2, 1]) }; })).map((d, i) => ({ ...d, id: `DOC-${i + 1}` }));
  });
  const [folder, setFolder] = React.useState<string>('__all');
  const [type, setType] = React.useState('__all');
  const [open, setOpen] = React.useState(false);
  const [files, setFiles] = React.useState<File[]>([]);
  const [up, setUp] = React.useState({ folder: '', type: '', title: '' });
  const shown = docs.filter((d) => (folder === '__all' || d.folder === folder) && (type === '__all' || d.type === type));
  const cols = React.useMemo<ColumnDef<Doc, any>[]>(() => [
    { accessorKey: 'name', header: 'Document', cell: ({ row }) => <span className="flex items-center gap-2 font-medium"><TypeIcon t={row.original.type} />{row.original.name}</span> },
    { accessorKey: 'folder', header: 'Folder' },
    { accessorKey: 'type', header: 'Type' },
    { accessorKey: 'size', header: 'Size', cell: ({ getValue }) => <span className="tabular text-subtle">{getValue<string>()}</span> },
    { accessorKey: 'by', header: 'Uploaded by' },
    { accessorKey: 'date', header: 'Date', cell: ({ getValue }) => <span className="tabular text-subtle">{fmtDate(getValue<string>())}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue<string>()} /> },
  ], []);
  const save = () => {
    if (!files.length || !up.folder) { toast.error('Choose a file and a folder', 'Both are needed to upload'); return; }
    const f = files[0]; const t = up.type || 'PDF';
    setDocs((d) => [{ id: `DOC-${d.length + 1}`, name: up.title || f.name, folder: up.folder, type: t, size: `${Math.max(1, Math.round(f.size / 1024))} KB`, by: 'You', date: BASE_DATE, status: 'Pending' }, ...d]);
    toast.success('Document added to the list', 'Sample screen: the file was not sent anywhere');
    setOpen(false); setFiles([]); setUp({ folder: '', type: '', title: '' });
  };
  return (
    <Page title={label} description="Institute documents grouped by folder. Uploads wait for verification."
      actions={<Button onClick={() => setOpen(true)}><Upload />Upload document</Button>}>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Folders">
        {['__all', ...FOLDERS].map((f) => {
          const n = f === '__all' ? docs.length : docs.filter((d) => d.folder === f).length; const on = folder === f;
          return <button key={f} type="button" aria-pressed={on} onClick={() => setFolder(f)} className={cn('flex items-center gap-2 rounded-control border px-3 py-2 text-sm font-medium transition-colors', on ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface text-text-secondary hover:border-sky')}><Folder className="size-4" aria-hidden />{f === '__all' ? 'All documents' : f}<span className="tabular text-support text-subtle">{n}</span></button>;
        })}
        <div className="ml-auto w-44"><Select aria-label="File type" value={type} onValueChange={setType} options={[{ value: '__all', label: 'All file types' }, ...TYPES.map((t) => ({ value: t, label: t }))]} /></div>
      </div>
      <EnterpriseDataTable<Doc> columns={cols} data={shown} getRowId={(d) => d.id} exportName="documents" searchPlaceholder="Search documents..." key={`${folder}-${type}-${docs.length}`}
        rowActions={[{ label: 'Download', icon: <Download />, onClick: (d) => sampleToast(`Download ${d.name}`) }, { label: 'Delete', icon: <Trash2 />, destructive: true, onClick: (d) => { setDocs((x) => x.filter((y) => y.id !== d.id)); toast.success('Document removed', d.name); } }]} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent kind="drawer" size="md" title="Upload document" description="PDF, image, spreadsheet or Word file up to 10 MB."
          footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}>Upload</Button></>}>
          <div className="space-y-4">
            <Field label="File" required>{(a) => <FileUpload id={a.id} files={files} onFilesChange={setFiles} maxSizeMB={10} onError={(m) => toast.error('File rejected', m)} />}</Field>
            <Field label="Display name" helper="Leave empty to use the file name.">{(a) => <Input {...a} value={up.title} onChange={(e) => setUp((s) => ({ ...s, title: e.target.value }))} />}</Field>
            <Field label="Folder" required>{(a) => <Select {...a} value={up.folder} onValueChange={(v) => setUp((s) => ({ ...s, folder: v }))} options={FOLDERS.map((f) => ({ value: f, label: f }))} />}</Field>
            <Field label="Type">{(a) => <Select {...a} value={up.type} onValueChange={(v) => setUp((s) => ({ ...s, type: v }))} options={TYPES.map((t) => ({ value: t, label: t }))} />}</Field>
          </div>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
