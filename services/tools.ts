import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency: files, simulations, messages, ingestion, run history and the knowledge graph. */
type Saved = { message: string };
type Data<T> = { data: T };
export type Area = 'org-files' | 'sales-kit';
export interface FileRow { id: number; title: string; folder: string | null; department_id: number | null; product_id: number | null; url: string | null; file_name: string | null; visibility: string; document_date: string | null; owner: string; mine: boolean }
export interface Files { rows: FileRow[]; departments: { id: number; name: string }[]; products: { id: number; name: string }[]; my_department_id: number | null }
export interface Simulation { id: number; title: string; category: string | null; tags: string | null; difficulty: string; status: string; url: string | null; credit: string | null; has_file: boolean; progress: string | null }
export type Channel = 'email' | 'sms';
export interface Message { id: number; to_name: string | null; to_address: string; subject: string | null; body: string; status: string; error: string | null; outcome: string | null; sent_at: string | null; created_at: string; by: string }
export interface Messages { rows: Message[]; people: { name: string; email: string | null; mobile: string | null }[]; suppressions: { id: number; address: string; reason: string | null }[]; sms_ready: boolean }
export interface Ingestion { id: number; title: string; source: string | null; created_at: string; findings: { title?: string; detail?: string; action?: string; priority?: string }[] }
export interface AiRun { id: number; agent: string; input: string; output: string | null; status: string; error: string | null; duration_ms: number; created_at: string; user: string }
export interface Graph {
  roles: { id: number; name: string }[]; competencies: { id: number; name: string; items: number }[];
  links: { jobrole_id: number; competency_id: number; required_proficiency: number | null }[]; health: Record<string, number>;
}

export const fetchFiles = (area: Area) => liveGet<Data<Files>>(area).then((r) => r.data);
export const addFile = (area: Area, body: unknown) => livePost<Saved>(area, body);
export const removeFile = (area: Area, id: number) => liveDelete<Saved>(`${area}/${id}`);
export const downloadFile = (area: Area, id: number) => liveGet<Data<{ name: string; data: string }>>(`${area}/${id}`).then((r) => r.data);

export const fetchSimulations = () => liveGet<Data<Simulation[]>>('simulations').then((r) => r.data);
export const saveSimulation = (id: number | null, body: unknown) => (id ? livePut<Saved>(`simulations/${id}`, body) : livePost<Saved>('simulations', body));
export const removeSimulation = (id: number) => liveDelete<Saved>(`simulations/${id}`);
export const playSimulation = (id: number) => liveGet<Data<{ url: string | null; html: string | null }>>(`simulations/${id}/play`).then((r) => r.data);
export const finishSimulation = (id: number) => livePost<Saved>(`simulations/${id}/finish`, {});

export const fetchMessages = (channel: Channel) => liveGet<Data<Messages>>(`messages/${channel}`).then((r) => r.data);
export const saveMessage = (channel: Channel, body: unknown) => livePost<Saved>(`messages/${channel}`, body);
export const sendMessage = (channel: Channel, id: number) => livePost<Saved>(`messages/${channel}/${id}/send`, {});
export const setOutcome = (channel: Channel, id: number, outcome: string) => livePost<Saved>(`messages/${channel}/${id}/outcome`, { outcome });
export const suppress = (channel: Channel, body: unknown) => livePost<Saved>(`messages/${channel}/suppressions`, body);
export const draftMessage = (channel: Channel, body: unknown) => livePost<Data<{ text: string }>>(`messages/${channel}/draft`, body).then((r) => r.data.text);

export const fetchIngestions = () => liveGet<Data<Ingestion[]>>('ingestions').then((r) => r.data);
export const ingest = (body: unknown) => livePost<Saved>('ingestions', body);
export const fetchAiRuns = () => liveGet<Data<AiRun[]>>('ai-runs').then((r) => r.data);
export const fetchGraph = () => liveGet<Data<Graph>>('knowledge-graph').then((r) => r.data);
