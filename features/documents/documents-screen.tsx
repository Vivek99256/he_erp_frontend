'use client';

import { useSession } from '@/hooks/use-session';
import { useUIStore } from '@/stores/ui-store';
import { IdmsLibrary } from '@/features/documents/app/documents/_components/idms-library';
import { canAccessDocumentsRole } from '@/features/documents/app/documents/_lib/document-access';
import { setSessionContext } from '@/features/documents/lib/erp-client';

/** Document library (upload, curriculum and textbook extraction, review, approval), ported from LMS-K12. */
export function DocumentsScreen() {
  const { data, isLoading } = useSession();
  const institutionId = useUIStore((s) => s.institutionId);
  const academicYear = useUIStore((s) => s.academicYear);

  if (isLoading || !data) return <p className="p-6 text-sm text-text-muted">Loading…</p>;
  if (!canAccessDocumentsRole(data.user.role, data.user.roleLabel)) {
    return <p className="p-6 text-sm text-text-muted">The document library is available to administrators only.</p>;
  }

  const institute = data.institutions.find((i) => i.id === institutionId) ?? data.institutions[0];
  const year = (data.academicYears.includes(academicYear) ? academicYear : data.defaultYear ?? data.academicYears[0] ?? '').slice(0, 4);
  const key = `${data.user.id}:${institute?.id ?? ''}:${year}`;
  setSessionContext({ userId: data.user.id, subInstituteId: institute?.id ?? '', syear: year, termId: data.defaultTermId ?? '', isAdmin: '1' });

  // Remounts when the institute or academic year changes, so no list from the previous one stays on screen.
  return <IdmsLibrary key={key} />;
}
