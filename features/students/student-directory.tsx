'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, Mail, Pencil, Trash2, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { StatusBadge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ConfirmDialog } from '@/components/ui/dialog';
import { students, type StudentRow } from '@/lib/mock/data';
import { toast } from '@/stores/toast-store';
import { usePermission } from '@/hooks/use-session';

export const studentColumns: ColumnDef<StudentRow, any>[] = [
  { accessorKey: 'name', header: 'Student', cell: ({ row }) => <div className="flex items-center gap-2.5"><Avatar name={row.original.name} size="sm" /><div className="leading-tight"><p className="font-medium">{row.original.name}</p><p className="text-support text-subtle tabular">{row.original.enrollment}</p></div></div> },
  { accessorKey: 'department', header: 'Department', filterFn: 'equalsString' },
  { accessorKey: 'semester', header: 'Sem', cell: ({ getValue }) => <span className="tabular">{getValue<number>()}</span> },
  { accessorKey: 'attendance', header: 'Attendance', cell: ({ getValue }) => { const v = getValue<number>(); return <div className="flex w-32 items-center gap-2"><Progress value={v} tone={v < 75 ? 'danger' : 'primary'} label={`Attendance ${v}%`} /><span className={`tabular text-support ${v < 75 ? 'font-semibold text-danger-fg' : ''}`}>{v}%</span></div>; } },
  { accessorKey: 'feeStatus', header: 'Fees', cell: ({ getValue }) => <StatusBadge status={getValue<string>()} />, filterFn: 'equalsString' },
  { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={getValue<string>()} />, filterFn: 'equalsString' },
  { accessorKey: 'joined', header: 'Joined', cell: ({ getValue }) => <span className="tabular text-subtle">{getValue<string>()}</span> },
];

export function StudentDirectory({ statusFilter }: { statusFilter?: 'Active' | 'Inactive' }) {
  const { can } = usePermission();
  const [loading, setLoading] = React.useState(true);
  const [del, setDel] = React.useState<StudentRow | null>(null);
  React.useEffect(() => { const t = setTimeout(() => setLoading(false), 600); return () => clearTimeout(t); }, []);
  const data = React.useMemo(() => (statusFilter ? students.filter((s) => s.status === statusFilter) : students), [statusFilter]);
  const uniq = (k: keyof StudentRow) => Array.from(new Set(data.map((s) => String(s[k])))).map((v) => ({ value: v, label: v }));
  return (
    <>
      <EnterpriseDataTable<StudentRow> columns={studentColumns} data={data} getRowId={(r) => r.id} loading={loading} selectable exportName="students" searchPlaceholder="Search students..."
        filters={[{ id: 'department', label: 'Department', type: 'select', options: uniq('department') }, { id: 'feeStatus', label: 'Fees', type: 'select', options: uniq('feeStatus') }, { id: 'status', label: 'Status', type: 'select', options: uniq('status') }]}
        toolbarExtra={can('students:create') ? <Button asChild><Link href="/academics/students/add"><UserPlus />Add student</Link></Button> : null}
        bulkActions={[{ label: 'Send notice', icon: <Mail />, onClick: (r) => toast.success('Notice queued', `${r.length} recipients`) }, ...(can('students:create') ? [{ label: 'Deactivate', destructive: true, icon: <Trash2 />, onClick: (r: StudentRow[]) => toast.warning('Deactivation requested', `${r.length} students (mock)`) }] : [])]}
        rowActions={[{ label: 'View profile', icon: <Eye />, onClick: (r) => toast.info(r.name, 'Profile view (sample)') }, ...(can('students:create') ? [{ label: 'Edit', icon: <Pencil />, onClick: (r: StudentRow) => toast.info(`Edit ${r.name}`) }, { label: 'Remove', icon: <Trash2 />, destructive: true, onClick: (r: StudentRow) => setDel(r) }] : [])]} />
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} destructive title={`Remove ${del?.name}?`} description="The student record will be archived." confirmLabel="Remove" onConfirm={() => { toast.success('Student removed (mock)'); setDel(null); }} />
    </>
  );
}
