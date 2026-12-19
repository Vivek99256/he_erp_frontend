'use client';
import * as React from 'react';
import { CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { LogbookEntry } from '@/services/internships';

export interface LogbookTimelineProps {
  entries: LogbookEntry[];
  canReview?: boolean;
  onReview?: (entryId: number, status: 'approved' | 'returned', remark?: string) => Promise<void> | void;
  busy?: boolean;
}

/** Policy-driven daily/weekly logbook timeline with mentor approve/return controls. */
export function LogbookTimeline({ entries, canReview = true, onReview, busy }: LogbookTimelineProps) {
  const [remarks, setRemarks] = React.useState<Record<number, string>>({});

  if (entries.length === 0) {
    return (
      <Card className="px-5 py-10 text-center">
        <p className="text-sm font-medium text-navy">No logbook entries yet</p>
        <p className="mt-1 text-support text-text-secondary">Add the first progress log entry above.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) => {
        const variant = entry.mentor_status === 'approved' ? 'success' : entry.mentor_status === 'returned' ? 'danger' : 'warning';
        return (
          <Card key={entry.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-navy">
                    {entry.week_number ? `Week ${entry.week_number}` : 'Daily Log'} · {entry.entry_date}
                  </span>
                  <Badge variant="neutral" className="tabular">{entry.hours_spent} hrs</Badge>
                  <Badge variant={variant} className="gap-1 capitalize">
                    {entry.mentor_status === 'approved' ? <CheckCircle2 className="size-3" /> : entry.mentor_status === 'returned' ? <RotateCcw className="size-3" /> : <Clock className="size-3" />}
                    {entry.mentor_status}
                  </Badge>
                </div>
                <p className="text-sm text-foreground">{entry.summary}</p>
                {entry.skills_applied && (
                  <p className="text-support text-text-secondary">Skills: {entry.skills_applied}</p>
                )}
                {entry.mentor_remark && (
                  <p className="rounded-control bg-background px-2.5 py-1 text-support text-text-secondary">
                    Mentor remark: {entry.mentor_remark}
                  </p>
                )}
              </div>

              {canReview && onReview && entry.mentor_status !== 'approved' && (
                <div className="flex w-full flex-wrap items-center gap-2 pt-2 sm:w-auto sm:pt-0">
                  <Input
                    className="h-8 w-full sm:w-44"
                    placeholder="Mentor remark..."
                    value={remarks[entry.id] ?? ''}
                    onChange={(e) => setRemarks((r) => ({ ...r, [entry.id]: e.target.value }))}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => onReview(entry.id, 'returned', remarks[entry.id])}
                  >
                    Return
                  </Button>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => onReview(entry.id, 'approved', remarks[entry.id])}
                  >
                    Approve
                  </Button>
                </div>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
