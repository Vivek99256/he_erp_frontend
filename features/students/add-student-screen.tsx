'use client';
import { PageHeader } from '@/components/layout/page-header';
import { MOCK_NOTICE } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { AddStudentWizard } from './add-student-wizard';

/** Add student: the three-step wizard, wrapped with a page header. */
export function AddStudentScreen({ label }: CustomProps) {
  return (
    <>
      <PageHeader title={label} description="Three steps: personal details, academic placement, then address and documents." />
      <AddStudentWizard />
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
