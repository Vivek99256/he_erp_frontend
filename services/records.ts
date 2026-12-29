import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** The list-and-form screens of Organizational Management and Support. */
type Saved = { message: string };
export type Row = Record<string, string | number | boolean | null> & { id: number };
export type Field = { key: string; label: string; type: 'text' | 'area' | 'number' | 'date' | 'time' | 'email' | 'url' | 'select' | 'bool'; required: boolean; options: { value: string; label: string }[] | null };
export type Records = { one: string; columns: number; computed: Record<string, string>; fields: Field[]; rows: Row[] };

export const fetchRecordsOf = (type: string) => liveGet<{ data: Records }>(`records/${type}`).then((r) => r.data);
export const saveRecord = (type: string, id: number | null, body: unknown) => (id ? livePut<Saved>(`records/${type}/${id}`, body) : livePost<Saved>(`records/${type}`, body));
export const deleteRecord = (type: string, id: number) => liveDelete<Saved>(`records/${type}/${id}`);
export const fetchComments = (id: number) => liveGet<{ data: { id: number; name: string; comment: string; visibility: string }[] }>(`records/tickets/${id}/comments`).then((r) => r.data);
export const addComment = (id: number, body: unknown) => livePost<Saved>(`records/tickets/${id}/comments`, body);
