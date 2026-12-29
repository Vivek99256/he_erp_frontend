import { liveGet, livePut } from '@/lib/api/live';
import type { ProfileCompetency } from '@/services/employee-profiles';

/** People & Competency > My Growth > My Capability. */
export interface MyCapability { jobrole: string | null; competencies: ProfileCompetency[]; level_names: string[] }
export const fetchMyCapability = () => liveGet<{ data: MyCapability }>('my-capability').then((r) => r.data);
export const rateMyself = (kasba_item_id: number, rating: number) => livePut<{ message: string }>('my-capability/ratings', { kasba_item_id, rating });
