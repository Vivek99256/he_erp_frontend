import { liveGet, livePost } from '@/lib/api/live';

/** LMS + PAL > Engagement > Activity stream. */

export type ActivityStatus = 'Overdue' | 'In Progress' | 'Pending' | 'Completed';
export type ActivityPriority = 'High' | 'Medium' | 'Low';
export type ActivityType = 'Assigned Task' | 'Daily Activity' | 'Recurring Activity';

export interface ActivityItem {
  key: string; module: string; type: ActivityType; recurrence: string; priority: ActivityPriority; status: ActivityStatus; title: string; description: string;
  assigned_by: string; assigned_to: string; due_date: string | null; due_time: string | null; action_label: string | null; action_menu: number | null; url: string | null; task_id: number | null;
}
export interface ActivityFeed { data: ActivityItem[]; meta: { today: string; from: string; to: string; user: string } }

export const fetchActivityFeed = () => liveGet<ActivityFeed>('lms/activity-stream');
export const setTaskCompleted = (id: number, completed: boolean, reply?: string) => livePost<{ message: string }>(`lms/activity-stream/tasks/${id}`, { completed, reply });
