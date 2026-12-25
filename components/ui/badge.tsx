import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { CheckCircle2, Clock, Info, MinusCircle, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-support font-medium', {
  variants: {
    variant: {
      default: 'bg-primary-soft text-primary',
      neutral: 'bg-background text-subtle border border-border',
      success: 'bg-success/10 text-success-fg',
      warning: 'bg-warning/10 text-warning-fg',
      danger: 'bg-danger/10 text-danger-fg',
      info: 'bg-info/10 text-info-fg',
    },
  },
  defaultVariants: { variant: 'default' },
});
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}
export const Badge = ({ className, variant, ...props }: BadgeProps) => <span className={cn(badgeVariants({ variant }), className)} {...props} />;

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';
type StatusIcon = typeof CheckCircle2;
const tone = (v: Tone, Icon: StatusIcon, words: string[]) => Object.fromEntries(words.map((w) => [w, { v, Icon }])) as Record<string, { v: Tone; Icon: StatusIcon }>;
/** Status vocabulary. Colour is always paired with an icon and the word itself. Unknown words render neutral. */
const statusMap: Record<string, { v: Tone; Icon: StatusIcon }> = {
  ...tone('success', CheckCircle2, ['Active', 'Paid', 'Approved', 'Completed', 'Published', 'Present', 'Issued', 'Verified', 'Yes', 'Selected', 'Success', 'Live', 'Returned', 'Cleared', 'Delivered', 'Accepted', 'Admitted', 'Confirmed', 'Enrolled', 'Allotted', 'Ready', 'Passed', 'Connected', 'Healthy', 'Resolved', 'Solved', 'Followed up', 'Joined', 'Ready to use']),
  ...tone('warning', Clock, ['Pending', 'Partial', 'In progress', 'Draft', 'Late', 'Under review', 'On hold', 'Waitlisted', 'Expiring', 'Processing', 'Review', 'Half day', 'Not followed up', 'Awaiting approval', 'Needs attention', 'Partially paid', 'Due soon']),
  ...tone('danger', XCircle, ['Due', 'Rejected', 'Overdue', 'Absent', 'Cancelled', 'Failed', 'Blocked', 'Defaulter', 'Expired', 'Withdrawn', 'Lost', 'Shortage', 'Declined', 'Error', 'Bounced', 'Unpaid', 'Failed']),
  ...tone('info', Info, ['Scheduled', 'New', 'Upcoming', 'Open', 'Shortlisted', 'Registered', 'Applied', 'Ongoing', 'Planned', 'Issued out', 'Deposited', 'Prospect', 'Invited', 'In review', 'Queued', 'Partial preview', 'Coming soon']),
  ...tone('neutral', MinusCircle, ['Inactive', 'No', 'Closed', 'Archived', 'On leave', 'Not started', 'Disabled', 'Not connected', 'Retired']),
};

/** Status badge: colour is always paired with an icon and text label (never colour alone). */
export function StatusBadge({ status }: { status: string }) {
  const m = statusMap[status] ?? { v: 'neutral' as const, Icon: Info };
  return <Badge variant={m.v}><m.Icon className="size-3" aria-hidden />{status}</Badge>;
}
