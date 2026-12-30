'use client';

import { useEffect, useState } from 'react';
import { SyllabusDetails } from '@/features/lms/teach-learn/syllabus-details';
import type { OfficialSyllabus } from '@/services/lms-course';
import { IdmsApi } from '../_lib/idms-api';

/** The printed syllabus details of a college curriculum document; nothing for any other curriculum. */
export function SyllabusDetailsCard({ documentId }: { documentId: number }) {
  const [syllabus, setSyllabus] = useState<OfficialSyllabus | null>(null);

  useEffect(() => {
    let live = true;
    // Not extracted yet is an ordinary state here: the card simply stays away.
    IdmsApi.getCurriculumReview(documentId)
      .then((res) => live && setSyllabus(res.data.syllabus ?? null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [documentId]);

  if (!syllabus) return null;

  return (
    <div>
      <span className="font-semibold text-slate-500">Official syllabus details</span>
      <div className="mt-1">
        <SyllabusDetails syllabus={syllabus} />
      </div>
    </div>
  );
}
