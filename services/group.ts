import { liveGet } from '@/lib/api/live';

/**
 * Live figures from Laravel GET /api/v1/group/overview: one row per institute in the signed-in group
 * admin's client, plus group totals. Laravel refuses this to anyone who is not a group admin.
 */
export interface GroupInstituteOverview {
  id: number;
  name: string;
  short: string;
  term_closed: boolean;
  students: number;
  staff: number;
  fees_collected: number;
  fee_receipts: number;
  attendance: number | null;
}
export interface GroupOverviewTotals {
  students: number;
  staff: number;
  fees_collected: number;
  fee_receipts: number;
  attendance: number | null;
}
export interface GroupOverviewData {
  institutes: GroupInstituteOverview[];
  totals: GroupOverviewTotals;
}
export const fetchGroupOverview = () => liveGet<{ data: GroupOverviewData }>('group/overview').then((r) => r.data);
