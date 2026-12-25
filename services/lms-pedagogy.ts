import { liveGet } from '@/lib/api/live';

export interface PedagogyRule {
  id: string;
  group: string | null;
  condition: string;
  action: string | null;
  pedagogy: string | null;
  h5p_type: string | null;
  scaffolding: string | null;
  trigger: string | null;
  reason: string | null;
  do_not: string[];
  avoid: string[];
  h5p_priority: string[];
}
export interface PedagogySection {
  key: string;
  name: string;
  subtitle: string | null;
  summary: string | null;
  type: 'rules' | 'signals' | 'triggers';
  badges: string[];
  rules: PedagogyRule[];
  signals: { id: string; name: string; description: string | null; weight_percent: number | null }[];
  bands: { id: string; range: string; label: string; tone: string; action: string | null }[];
  triggers: { id: string; trigger: string; outcome: string | null; pedagogy: string | null; h5p_type: string | null; duration: string | null; source_tier: string | null }[];
}
export interface PedagogyEngine { version: string; sections: PedagogySection[] }

export const fetchPedagogyEngine = () => liveGet<{ data: PedagogyEngine }>('lms/pedagogy-engine').then((r) => r.data);
