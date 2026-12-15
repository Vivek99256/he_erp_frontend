import * as React from 'react';
import { Mail, Phone } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/badge';
import { CountUp } from '@/components/ui/count-up';
import { Skeleton } from '@/components/ui/skeleton';

/** Compact metric: label + value, for dense summary rows. */
export function MetricCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <Card className="px-4 py-3"><p className="text-support text-text-secondary">{label}</p><p className="tabular text-xl font-bold text-navy"><CountUp value={value} duration={0.7} /></p>{hint && <p className="text-support text-text-secondary">{hint}</p>}</Card>;
}

/** Analytics card: titled container for a chart or list, with optional header action. */
export function AnalyticsCard({ title, description, action, children, loading, className }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode; loading?: boolean; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader><div><CardTitle>{title}</CardTitle>{description && <CardDescription>{description}</CardDescription>}</div>{action}</CardHeader>
      <CardContent>{loading ? <Skeleton className="h-56 w-full" /> : children}</CardContent>
    </Card>
  );
}

export function ProfileCard({ name, subtitle, status, email, phone, meta }: { name: string; subtitle: string; status?: string; email?: string; phone?: string; meta?: { label: string; value: string }[] }) {
  return (
    <Card className="p-5">
      <div className="flex items-start gap-4">
        <Avatar name={name} size="lg" />
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-card-title text-navy">{name}</h3>{status && <StatusBadge status={status} />}</div><p className="text-sm text-text-secondary">{subtitle}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-support text-text-secondary">{email && <span className="flex items-center gap-1"><Mail className="size-3.5" aria-hidden />{email}</span>}{phone && <span className="flex items-center gap-1"><Phone className="size-3.5" aria-hidden />{phone}</span>}</div></div>
      </div>
      {meta && <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">{meta.map((m) => <div key={m.label}><dt className="text-support text-text-secondary">{m.label}</dt><dd className="text-sm font-semibold tabular">{m.value}</dd></div>)}</dl>}
    </Card>
  );
}
