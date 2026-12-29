'use client';
import * as React from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fetchRecords, lmsPost } from '@/services/staff-lms';
import { downloadCsv } from '@/features/competency/csv';
import { Table, Td } from '@/features/competency/shared';
import { nice } from '@/features/talent/journey-dialog';
import { day, downloadCertificate, Loaded, Tiles, useLmsRun } from './shared';

type Records = Awaited<ReturnType<typeof fetchRecords>>;

/** People & Competency > LMS > Certificates & Records. */
export function RecordsScreen() {
  return <Loaded name="records" load={fetchRecords}>{(d) => <View data={d} />}</Loaded>;
}

const state = (expires: string | null) => {
  if (!expires) return 'Active';
  const days = (new Date(expires).getTime() - Date.now()) / 86400000;
  return days < 0 ? 'Expired' : days <= 60 ? 'Expiring soon' : 'Active';
};

function View({ data }: { data: Records }) {
  const run = useLmsRun();
  const [again, setAgain] = React.useState<{ id: number; who: string } | null>(null);
  const due = data.certificates.filter((c) => state(c.expires_at) !== 'Active');
  const certificates = (rows: Records['certificates']) => (
    <Card className="overflow-hidden">
      <div className="flex justify-end border-b border-border p-3">
        <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv('certificates.csv', ['Certificate', 'Learner', 'Credential ID', 'Verify code', 'Issued', 'Valid until', 'Status'],
          rows.map((c) => [c.course, c.learner, c.number, c.code, c.issued_at, c.expires_at, state(c.expires_at)]))}><Download />Export</Button>
      </div>
      {!rows.length ? <EmptyState title="Nothing here" description="Certificates are issued when a course is completed." /> : (
        <Table head={['Certificate', 'Learner', 'Credential ID', 'Issued', 'Valid until', 'Status', 'Actions']}>
          {rows.map((c) => (
            <tr key={c.id}>
              <Td><span className="font-medium text-navy">{c.course}</span></Td><Td>{c.learner}</Td>
              <Td>{c.number}<span className="block text-support text-text-secondary">Verify code {c.code}</span></Td>
              <Td>{day(c.issued_at)}</Td><Td>{c.expires_at ? day(c.expires_at) : 'No expiry'}</Td>
              <Td><Badge variant={state(c.expires_at) === 'Active' ? 'success' : state(c.expires_at) === 'Expired' ? 'danger' : 'warning'}>{state(c.expires_at)}</Badge></Td>
              <Td className="whitespace-nowrap">
                <Button variant="ghost" size="icon-sm" aria-label={`Download the certificate of ${c.learner}`} onClick={() => downloadCertificate('records', c.id)}><Download /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Re-issue the certificate of ${c.learner}`} onClick={() => setAgain({ id: c.id, who: c.learner })}><RefreshCw /></Button>
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );

  return (
    <div className="space-y-4">
      <Tiles items={[['Active certificates', data.certificates.filter((c) => state(c.expires_at) === 'Active').length], ['Expiring soon', data.certificates.filter((c) => state(c.expires_at) === 'Expiring soon').length],
        ['Expired', data.certificates.filter((c) => state(c.expires_at) === 'Expired').length], ['Total earned', data.certificates.length]]} />
      <Tabs defaultValue="certificates">
        <TabsList><TabsTrigger value="certificates">Certificates</TabsTrigger><TabsTrigger value="transcript">Learning transcript</TabsTrigger><TabsTrigger value="renewals">Renewals due</TabsTrigger></TabsList>
        <TabsContent value="certificates">{certificates(data.certificates)}</TabsContent>
        <TabsContent value="renewals">{certificates(due)}</TabsContent>
        <TabsContent value="transcript">
          <Card className="overflow-hidden">
            <div className="flex justify-end border-b border-border p-3">
              <Button variant="outline" disabled={!data.transcript.length} onClick={() => downloadCsv('transcript.csv', ['Learner', 'Course', 'Category', 'Status', 'Started', 'Completed', 'Progress', 'Due'],
                data.transcript.map((r) => [r.learner, r.course, r.category, nice(r.status), r.started_at as string, r.completed_at as string, `${r.percent}%`, r.due_date]))}><Download />Download transcript</Button>
            </div>
            {!data.transcript.length ? <EmptyState title="No learning yet" description="" /> : (
              <Table head={['Learner', 'Course', 'Category', 'Started', 'Completed', 'Progress', 'Due']}>
                {data.transcript.map((r) => (
                  <tr key={r.id}>
                    <Td><span className="font-medium text-navy">{r.learner}</span></Td><Td>{r.course}</Td><Td>{r.category ?? '-'}</Td>
                    <Td>{day(r.started_at)}</Td><Td>{day(r.completed_at)}</Td><Td className="tabular">{r.percent}%</Td><Td>{day(r.due_date)}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </TabsContent>
      </Tabs>
      <ConfirmDialog open={!!again} onOpenChange={(o) => !o && setAgain(null)} title="Re-issue this certificate?" description={`${again?.who ?? ''}: the issue and expiry dates start again from today.`} confirmLabel="Re-issue"
        onConfirm={async () => { if (again && await run(() => lmsPost(`records/${again.id}/reissue`))) setAgain(null); }} />
    </div>
  );
}
