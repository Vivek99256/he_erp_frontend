'use client';
import * as React from 'react';
import { useSession } from '@/hooks/use-session';
import { termsForScope } from '@/lib/years';
import { useUIStore } from '@/stores/ui-store';

/** With the live backend, make the persisted institute / year / term / group choice valid for the signed-in user. */
export function SessionSync() {
  const { data } = useSession();
  const { institutionId, setInstitution, academicYear, setAcademicYear, termId, setTermId, groupView, setGroupView } = useUIStore();
  React.useEffect(() => {
    if (!data?.live) return;
    const ids = data.institutions.map((i) => i.id);
    const nextInst = ids.includes(institutionId) ? institutionId : ids[0];
    if (nextInst !== institutionId) setInstitution(nextInst);
    const nextYear = data.academicYears.includes(academicYear) ? academicYear : (data.defaultYear ?? data.academicYears[0]);
    if (nextYear !== academicYear) setAcademicYear(nextYear);
    const validTerms = termsForScope(data.academicTerms, nextInst, nextYear);
    if (validTerms.length > 0 && !validTerms.some((t) => t.id === termId)) {
      const preferred = validTerms.find((t) => t.id === data.defaultTermId)?.id ?? validTerms[0].id;
      setTermId(preferred);
    }
    if (groupView && !data.group?.isGroupAdmin) setGroupView(false);
  }, [data, institutionId, academicYear, termId, groupView, setInstitution, setAcademicYear, setTermId, setGroupView]);
  return null;
}
