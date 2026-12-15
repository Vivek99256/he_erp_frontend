'use client';
import * as React from 'react';
import { useSession } from '@/hooks/use-session';
import { useUIStore } from '@/stores/ui-store';

/** With the live backend, make the persisted institute / year / group choice valid for the signed-in user. */
export function SessionSync() {
  const { data } = useSession();
  const { institutionId, setInstitution, academicYear, setAcademicYear, groupView, setGroupView } = useUIStore();
  React.useEffect(() => {
    if (!data?.live) return;
    const ids = data.institutions.map((i) => i.id);
    if (!ids.includes(institutionId)) setInstitution(ids[0]);
    if (!data.academicYears.includes(academicYear)) setAcademicYear(data.defaultYear ?? data.academicYears[0]);
    if (groupView && !data.group?.isGroupAdmin) setGroupView(false);
  }, [data, institutionId, academicYear, groupView, setInstitution, setAcademicYear, setGroupView]);
  return null;
}
