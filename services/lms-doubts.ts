import { liveGet, livePost } from '@/lib/api/live';

/** LMS + PAL > Engagement > Social and collaborative. */

export interface DoubtAuthor { name: string; class: string | null; staff: boolean }
export interface DoubtPost {
  id: number; title: string; description: string; public: boolean; subject: string | null; chapter: string | null; topic: string | null;
  file_name: string | null; file_url: string | null; created_at: string; author: DoubtAuthor; replies: number;
}
export interface DoubtReply { id: number; message: string; created_at: string; author: DoubtAuthor }
export interface DoubtPage { data: DoubtPost[]; meta: { page: number; per_page: number; total: number; last_page: number } }
export interface DoubtFilters { q?: string; visibility?: string; mine?: number; grade_id?: string; standard_id?: string; subject_id?: string; page?: number; per_page?: number }
export interface NewDoubt {
  standard_id: number; subject_id: number; chapter_id?: number; topic_id?: number; description: string; visibility: 'public' | 'private';
  attachment?: { name: string; content: string };
}

export const fetchDoubtFeed = (filters: DoubtFilters) => liveGet<DoubtPage>('lms/doubts', { ...filters });
export const fetchDoubtThread = (id: number) => liveGet<{ data: DoubtPost & { conversation: DoubtReply[] } }>(`lms/doubts/${id}`).then((r) => r.data);
export const createDoubt = (body: NewDoubt) => livePost<{ message: string }>('lms/doubts', body);
export const replyToDoubt = (id: number, message: string) => livePost<{ message: string }>(`lms/doubts/${id}/replies`, { message });
