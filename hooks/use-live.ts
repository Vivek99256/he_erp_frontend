'use client';
import { useSession } from './use-session';
import { useUIStore } from '@/stores/ui-store';
import { toSyear } from '@/lib/years';

/**
 * Live data is only requested once the saved institute / year / group choice is valid for the signed-in user
 * (SessionSync fixes it right after login). Until then queries wait instead of sending a stale scope.
 */
export function useLive() {
  const { data } = useSession();
  const institutionId = useUIStore((s) => s.institutionId); const year = useUIStore((s) => s.academicYear); const termId = useUIStore((s) => s.termId); const groupView = useUIStore((s) => s.groupView);
  const live = !!data?.live;
  const ready = live && !!data && data.institutions.some((i) => i.id === institutionId) && data.academicYears.includes(year) && !(groupView && !data.group?.isGroupAdmin);
  return { live, ready, institute_id: groupView && data?.group?.isGroupAdmin ? 'all' : institutionId, syear: String(toSyear(year)), term_id: termId };
}
